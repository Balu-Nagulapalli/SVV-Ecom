/// <reference lib="deno.ns" />
/// <reference lib="dom" />

import { createClient } from "npm:@supabase/supabase-js@2"

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders },
  })
}

function normalizePincode(raw: string) {
  return String(raw ?? "").replace(/[^0-9]/g, "").slice(0, 6)
}

function normalizePhone(raw: string) {
  return String(raw ?? "").replace(/[^0-9]/g, "").slice(-10)
}

function safeNumber(raw: unknown, fallback = 0) {
  const value = Number(raw)
  return Number.isFinite(value) ? value : fallback
}

function resolveTrackingId(payload: any) {
  return (
    payload?.packages?.[0]?.waybill ??
    payload?.packages?.[0]?.waybill_no ??
    payload?.packages?.[0]?.waybill_number ??
    payload?.packages?.[0]?.awb ??
    payload?.data?.packages?.[0]?.waybill_no ??
    payload?.data?.packages?.[0]?.waybill_number ??
    payload?.data?.packages?.[0]?.waybill ??
    payload?.data?.awb ??
    payload?.shipment?.waybill ??
    payload?.shipment?.awb ??
    payload?.awb ??
    payload?.waybill ??
    null
  )
}

function hasInsufficientBalance(payload: any) {
  const text = JSON.stringify(payload ?? {}).toLowerCase()
  return (
    (text.includes("insufficient") && text.includes("balance")) ||
    (text.includes("insufficient") && text.includes("wallet")) ||
    text.includes("low balance")
  )
}

function isShipmentFailurePayload(payload: any) {
  const text = JSON.stringify(payload ?? {}).toLowerCase()
  return (
    payload?.success === false ||
    payload?.status === false ||
    text.includes("format key missing") ||
    text.includes("shipment failed") ||
    text.includes("unable to create") ||
    text.includes("error")
  )
}

function getRoundedShipmentWeightKg(totalWeightKg: number) {
  const buffered = Number(totalWeightKg || 0) + 0.1
  const rounded = Math.ceil(buffered * 2) / 2
  return Math.max(0.5, rounded)
}

async function markShipmentFailed(service: ReturnType<typeof createClient>, orderId: string, details: unknown) {
  const now = new Date().toISOString()
  const errorPayload = {
    order_id: orderId,
    error: details,
    timestamp: now,
  }

  console.error("create-shipment failed", errorPayload)

  await service
    .from("orders")
    .update({
      shipping_status: "shipment_failed",
      shipment_response: errorPayload,
      updated_at: now,
    })
    .eq("order_id", orderId)

  await service
    .from("shipment_requests")
    .update({
      status: "shipment_failed",
      response: errorPayload,
      updated_at: now,
    })
    .eq("order_id", orderId)
}

function successResponse(trackingId: string | null, shippingStatus: "created" | "processing") {
  return {
    success: true,
    tracking_id: trackingId,
    shipping_status: shippingStatus,
  }
}

function failureResponse() {
  return {
    success: false,
    error_code: "SHIPPING_FAILED",
    message: "Delivery temporarily unavailable",
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders })
  }

  if (req.method !== "POST") {
    return json({ error: "Method not allowed" }, 405)
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? ""
    const serviceKey = Deno.env.get("SERVICE_ROLE_KEY") ?? ""
    const delhiveryToken = Deno.env.get("DELHIVERY_API_TOKEN") ?? ""

    if (!supabaseUrl || !serviceKey) {
      return json(failureResponse())
    }
    if (!delhiveryToken) {
      return json(failureResponse())
    }

    const body = await req.json().catch(() => ({} as any))
    const orderId = String(body?.order_id ?? "").trim()
    const name = String(body?.name ?? "").trim()
    const phone = normalizePhone(String(body?.phone ?? ""))
    const address = String(body?.address ?? "").trim()
    const city = String(body?.city ?? "").trim()
    const state = String(body?.state ?? "").trim()
    const pincode = normalizePincode(String(body?.pincode ?? ""))
    const paymentMethod = String(body?.payment_method ?? "Prepaid").trim()
    const pickupLocation = "SVV Fancy Store"
    const cartTotal = safeNumber(body?.cart_total, 0)
    const deliveryFee = safeNumber(body?.delivery_fee, 0)
    const finalTotal = safeNumber(body?.final_total, cartTotal + deliveryFee)

    if (!orderId) return json(failureResponse())
    if (!name || !phone || !address || !city || !state || !/^[0-9]{6}$/.test(pincode)) {
      return json(failureResponse())
    }

    const service = createClient(supabaseUrl, serviceKey)

    const { data: order, error: orderErr } = await service
      .from("orders")
      .select("id,order_id,order_code,customer_name,customer_phone,customer_email,status,payment_method,payment_id,payment_status,shipping_status,courier_name,tracking_id,total,cart_total,delivery_fee,final_total")
      .eq("order_id", orderId)
      .maybeSingle()

    if (orderErr) {
      await markShipmentFailed(service, orderId, { source: "order_lookup", error: orderErr.message })
      return json(failureResponse())
    }
    if (!order) {
      return json(failureResponse())
    }

    if (String(order.tracking_id ?? "").trim()) {
      return json(successResponse(String(order.tracking_id), "created"))
    }

    const { data: existingRequest } = await service
      .from("shipment_requests")
      .select("order_id,status,tracking_id,response,created_at,updated_at")
      .eq("order_id", orderId)
      .maybeSingle()

    if (existingRequest) {
      const existingTracking = String(existingRequest.tracking_id ?? "").trim()
      if (existingTracking) {
        return json(successResponse(existingTracking, "created"))
      }
      if (String(existingRequest.status ?? "") === "processing") {
        return json(successResponse(null, "processing"))
      }
      return json(failureResponse())
    }

    const { error: requestInsertError } = await service
      .from("shipment_requests")
      .insert({
        order_id: orderId,
        status: "processing",
        payment_method: paymentMethod,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .select("order_id,status,tracking_id,response,created_at,updated_at")
      .single()

    if (requestInsertError) {
      const { data: conflictRow } = await service
        .from("shipment_requests")
        .select("order_id,status,tracking_id,response,created_at,updated_at")
        .eq("order_id", orderId)
        .maybeSingle()

      if (conflictRow) {
        const conflictTracking = String(conflictRow.tracking_id ?? "").trim()
        if (conflictTracking) {
          return json(successResponse(conflictTracking, "created"))
        }
        if (String(conflictRow.status ?? "") === "processing") {
          return json(successResponse(null, "processing"))
        }
        return json(failureResponse())
      }

      await markShipmentFailed(service, orderId, { source: "shipment_request_insert", error: requestInsertError.message })
      return json(failureResponse())
    }

    const { data: items, error: itemsErr } = await service
      .from("order_items")
      .select("product_id,product_name,quantity,selected_size")
      .eq("order_id", order.id)
      .order("id", { ascending: true })

    if (itemsErr) {
      await markShipmentFailed(service, orderId, { source: "order_items_lookup", error: itemsErr.message })
      return json(failureResponse())
    }

    const paymentMode = paymentMethod.toUpperCase() === "COD" ? "COD" : "Prepaid"
    const codAmount = paymentMode === "COD" ? finalTotal : 0
    const productDescription = (items ?? [])
      .map((item: any) => `${String(item.product_name ?? "Product")} x ${Number(item.quantity ?? 1)}${item.selected_size ? ` (${item.selected_size})` : ""}`)
      .join(", ") || "Order items"

    const productIds = Array.from(
      new Set(
        (items ?? [])
          .map((item: any) => String(item.product_id ?? "").trim())
          .filter((id: string) => id.length > 0),
      ),
    )

    const productWeightMap = new Map<string, number>()
    if (productIds.length > 0) {
      const { data: products, error: productsErr } = await service
        .from("products")
        .select("id,weight")
        .in("id", productIds)

      if (productsErr) {
        await markShipmentFailed(service, orderId, { source: "product_weight_lookup", error: productsErr.message })
        return json(failureResponse())
      }

      for (const p of products ?? []) {
        productWeightMap.set(String((p as any).id), safeNumber((p as any).weight, 0))
      }
    }

    const totalWeightKg = (items ?? []).reduce((sum: number, item: any) => {
      const id = String(item.product_id ?? "")
      const qty = Math.max(1, Number(item.quantity ?? 1))
      const unitWeight = Math.max(0, safeNumber(productWeightMap.get(id), 0))
      return sum + unitWeight * qty
    }, 0)

    const finalWeightKg = getRoundedShipmentWeightKg(totalWeightKg)

    const shipmentPayload = {
      shipments: [
        {
          pickup_location: pickupLocation,
          order: String(order.order_code ?? order.order_id ?? order.id),
          payment_mode: paymentMode,
          cod_amount: Number(codAmount.toFixed(2)),
          total_amount: Number(finalTotal.toFixed(2)),
          name,
          add: address,
          city,
          state,
          country: "India",
          pin: pincode,
          phone,
          order_date: new Date().toISOString().slice(0, 10),
          products_desc: productDescription,
          weight: finalWeightKg,
          quantity: 1,
          shipment_height: 10,
          shipment_width: 10,
          shipment_length: 10,
        },
      ],
    }

    const requestBody = new URLSearchParams({
      data: JSON.stringify(shipmentPayload),
    }).toString()

    let responseBody: any = {}
    try {
      const response = await fetch("https://track.delhivery.com/api/cmu/create.json?format=json", {
        method: "POST",
        headers: {
          Authorization: `Token ${delhiveryToken}`,
          Accept: "application/json",
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: requestBody,
      })

      responseBody = await response.json().catch(() => ({}))

      if (!response.ok || hasInsufficientBalance(responseBody) || isShipmentFailurePayload(responseBody)) {
        await markShipmentFailed(service, orderId, {
          source: "delhivery_api",
          http_status: response.status,
          response: responseBody,
        })
        return json(failureResponse())
      }
    } catch (error) {
      await markShipmentFailed(service, orderId, {
        source: "delhivery_api_exception",
        error: error instanceof Error ? error.message : String(error ?? "unknown"),
      })
      return json(failureResponse())
    }

    const now = new Date().toISOString()
    const trackingId = resolveTrackingId(responseBody)

    // Delhivery can accept shipment creation but allocate AWB asynchronously.
    // Do not fail checkout in this case; keep shipment in processing state.
    if (!trackingId) {
      await service
        .from("orders")
        .update({
          courier_name: "Delhivery",
          shipping_status: "processing",
          payment_status: paymentMode === "COD" ? "pending" : String(order.payment_status ?? "paid"),
          cart_total: cartTotal,
          delivery_fee: deliveryFee,
          final_total: finalTotal,
          updated_at: now,
        })
        .eq("order_id", orderId)

      await service
        .from("shipment_requests")
        .update({
          status: "processing",
          response: responseBody,
          updated_at: now,
        })
        .eq("order_id", orderId)

      return json(successResponse(null, "processing"))
    }

    await service
      .from("orders")
      .update({
        tracking_id: trackingId,
        courier_name: "Delhivery",
        shipping_status: "created",
        payment_status: paymentMode === "COD" ? "pending" : String(order.payment_status ?? "paid"),
        status: "shipped",
        cart_total: cartTotal,
        delivery_fee: deliveryFee,
        final_total: finalTotal,
        updated_at: now,
      })
      .eq("order_id", orderId)

    await service
      .from("shipment_requests")
      .update({
        status: "created",
        tracking_id: trackingId,
        response: responseBody,
        updated_at: now,
      })
      .eq("order_id", orderId)

    return json(successResponse(trackingId, "created"))
  } catch (error) {
    console.error("create-shipment unhandled", {
      error: error instanceof Error ? error.message : String(error ?? "Server error"),
      timestamp: new Date().toISOString(),
    })
    return json(failureResponse())
  }
})
