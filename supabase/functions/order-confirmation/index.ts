/// <reference lib="deno.ns" />
/// <reference lib="dom" />

import { createClient } from "npm:@supabase/supabase-js@2"

function corsHeaders(origin: string | null) {
  return {
    "Access-Control-Allow-Origin": origin ?? "*",
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type, x-hook-secret",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  }
}

function json(data: unknown, status = 200, origin: string | null = null) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders(origin) },
  })
}

function escapeHtml(s: string) {
  return s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;")
}

function money(n: number) {
  const v = Number.isFinite(n) ? n : 0
  return `₹${v.toFixed(2)}`
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin")

  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders(origin) })
  }

  try {
    const hookSecret = Deno.env.get("ORDER_HOOK_SECRET") ?? ""
    const got = req.headers.get("x-hook-secret") ?? ""
    if (!hookSecret || got !== hookSecret) {
      return json({ error: "Unauthorized" }, 401, origin)
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!
    const serviceKey = Deno.env.get("SERVICE_ROLE_KEY")!
    const adminEmail = Deno.env.get("ADMIN_EMAIL") ?? ""

    const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY") ?? ""
    const FROM_EMAIL = Deno.env.get("FROM_EMAIL") ?? ""

    if (!RESEND_API_KEY || !FROM_EMAIL) {
      return json({ error: "Missing RESEND_API_KEY or FROM_EMAIL" }, 500, origin)
    }

    const body = await req.json().catch(() => ({} as any))
    const orderId = String((body as any)?.order_id ?? "")
    const eventRaw = String((body as any)?.event ?? "").toLowerCase()

    if (!orderId) return json({ error: "Missing order_id" }, 400, origin)

    const sb = createClient(supabaseUrl, serviceKey)

    const { data: order, error: oErr } = await sb
      .from("orders")
      .select("*")
      .eq("id", orderId)
      .single()

    if (oErr || !order) return json({ error: oErr?.message ?? "Order not found" }, 400, origin)

    const { data: items, error: iErr } = await sb
      .from("order_items")
      .select("id, quantity, price, product_name, selected_size")
      .eq("order_id", orderId)

    if (iErr) return json({ error: iErr.message }, 400, origin)

    const customerName = String((order as any).customer_name ?? "Customer")
    const orderEmail = String((order as any).customer_email ?? "")
    const customerPhone = String((order as any).customer_phone ?? "-")
    const paymentId = String((order as any).payment_id ?? "-")
    const paymentMethod = String((order as any).payment_method ?? "").toUpperCase()
    const dbStatus = String((order as any).status ?? "").toLowerCase()
    const orderCode = String((order as any).order_code ?? (order as any).id)

    // ✅ Fetch profile to resolve correct email safely
    let customerEmail = orderEmail
    const userId = String((order as any).user_id ?? "")

    if (userId) {
      const { data: profile } = await sb
        .from("profiles")
        .select("email, auth_method, notification_email")
        .eq("id", userId)
        .maybeSingle()

      const profileEmail =
        profile?.auth_method === "phone"
          ? profile?.notification_email ?? ""
          : profile?.email ?? ""

      // If order email is missing or hidden internal email, use profile-based email
      if (!customerEmail || customerEmail.endsWith("@phone.svv")) {
        customerEmail = profileEmail
      }
    }

    const effectiveEvent =
      eventRaw === "shipped" || eventRaw === "delivered" || eventRaw === "cancelled"
        ? eventRaw
        : dbStatus === "shipped" || dbStatus === "delivered" || dbStatus === "cancelled"
          ? dbStatus
          : "confirmed"

    const itemRows = (items ?? []).map((it: any) => {
      const title = String(it.product_name ?? "Product")
      const qty = Number(it.quantity ?? 0)
      const price = Number(it.price ?? 0)
      const size = it.selected_size ? String(it.selected_size) : ""
      return { title, qty, price, size }
    })

    const cartTotal = Number((order as any).cart_total ?? (order as any).total ?? 0)
    const deliveryFee = Number((order as any).delivery_fee ?? 0)
    const discountAmount = Number((order as any).discount_amount ?? 0)
    const platformFee = Number((order as any).platform_fee ?? 0)
    const finalTotalRaw = Number((order as any).final_total ?? (order as any).total_amount ?? NaN)
    const finalTotal = Number.isFinite(finalTotalRaw)
      ? finalTotalRaw
      : Math.max(0, cartTotal - discountAmount + deliveryFee + platformFee)

    const subject =
      effectiveEvent === "shipped"
        ? `Shipped: ${orderCode}`
        : effectiveEvent === "delivered"
          ? `Delivered: ${orderCode}`
          : effectiveEvent === "cancelled"
            ? `Cancellation Confirmed: ${orderCode}`
            : `Order Confirmed: ${orderCode}`

    const heading =
      effectiveEvent === "shipped"
        ? "Your order is shipped 📦"
        : effectiveEvent === "delivered"
          ? "Your order is delivered ✅"
          : effectiveEvent === "cancelled"
            ? "Cancellation confirmed"
            : "Your order is confirmed ✅"

    const cancellationNote =
      paymentMethod === "PREPAID"
        ? "If you have already completed the payment, your refund will be processed within 4-5 business days to your original payment method. If the refund is not reflected within this period, please email us at svvfancystores@gmail.com."
        : "No payment was charged for this order."

    const statusLabel =
      effectiveEvent === "cancelled"
        ? "Cancelled"
        : effectiveEvent === "shipped"
          ? "Shipped"
          : effectiveEvent === "delivered"
            ? "Delivered"
            : "Confirmed"

    const eventMessageHtml =
      effectiveEvent === "cancelled"
        ? `<div style="background:#fff3f3;border:1px solid #f5c2c2;border-radius:10px;padding:12px;margin:0 0 16px 0;color:#6f1d1d">
            This email confirms that your order has been cancelled.<br/>
            ${escapeHtml(cancellationNote)}
          </div>`
        : ""

    const eventMessageText =
      effectiveEvent === "cancelled"
        ? [
            "This email confirms that your order has been cancelled.",
            cancellationNote,
            "If you did not request this cancellation, please reply to this email or contact our support team.",
            "",
          ].join("\n")
        : ""

    const htmlItems =
      itemRows.length > 0
        ? itemRows
            .map((r) => {
              const sizeLine = r.size ? `<div style="color:#666;font-size:12px">Size: ${escapeHtml(r.size)}</div>` : ""
              return `
                <tr>
                  <td style="padding:10px;border-bottom:1px solid #eee">
                    <div style="font-weight:600">${escapeHtml(r.title)}</div>
                    ${sizeLine}
                  </td>
                  <td style="padding:10px;border-bottom:1px solid #eee;text-align:center">${r.qty}</td>
                  <td style="padding:10px;border-bottom:1px solid #eee;text-align:right">${money(r.price * r.qty)}</td>
                </tr>
              `
            })
            .join("")
        : `<tr><td colspan="3" style="padding:10px">—</td></tr>`

    const html = `
      <div style="font-family:Arial,Helvetica,sans-serif;max-width:650px;margin:0 auto;padding:18px">
        <h2 style="margin:0 0 6px 0">SVV Fancy & General Stores 🛍️</h2>
        <p style="margin:0 0 14px 0;color:#333">Hi ${escapeHtml(customerName)},</p>
        <p style="margin:0 0 16px 0;color:#111;font-weight:600">${heading}</p>
        ${eventMessageHtml}

        <div style="background:#f7f7f7;border:1px solid #eee;border-radius:10px;padding:12px;margin:14px 0">
          <div><b>Order Code:</b> ${escapeHtml(orderCode)}</div>
          <div><b>Status:</b> ${escapeHtml(statusLabel)}</div>
          <div><b>Phone:</b> ${escapeHtml(customerPhone)}</div>
          <div><b>Payment ID:</b> ${escapeHtml(paymentId)}</div>
        </div>

        <h3 style="margin:18px 0 10px 0">Items</h3>
        <table style="width:100%;border-collapse:collapse">
          <thead>
            <tr>
              <th style="text-align:left;padding:10px;border-bottom:2px solid #111">Product</th>
              <th style="text-align:center;padding:10px;border-bottom:2px solid #111">Qty</th>
              <th style="text-align:right;padding:10px;border-bottom:2px solid #111">Amount</th>
            </tr>
          </thead>
          <tbody>${htmlItems}</tbody>
        </table>

        <div style="margin-top:12px;display:flex;justify-content:flex-end">
          <table style="min-width:260px;border-collapse:collapse;font-size:14px">
            <tr>
              <td style="padding:4px 0;color:#444">Subtotal</td>
              <td style="padding:4px 0;text-align:right">${money(cartTotal)}</td>
            </tr>
            <tr>
              <td style="padding:4px 0;color:#444">Delivery</td>
              <td style="padding:4px 0;text-align:right">${money(deliveryFee)}</td>
            </tr>
            ${discountAmount > 0 ? `
            <tr>
              <td style="padding:4px 0;color:#0f7a35">Discount</td>
              <td style="padding:4px 0;text-align:right;color:#0f7a35">-${money(discountAmount)}</td>
            </tr>
            ` : ""}
            ${platformFee > 0 ? `
            <tr>
              <td style="padding:4px 0;color:#444">Platform Fee</td>
              <td style="padding:4px 0;text-align:right">${money(platformFee)}</td>
            </tr>
            ` : ""}
            <tr>
              <td style="padding-top:8px;border-top:1px solid #eee;font-weight:700">Final Total</td>
              <td style="padding-top:8px;border-top:1px solid #eee;text-align:right;font-weight:700">${money(finalTotal)}</td>
            </tr>
          </table>
        </div>

        <hr style="border:none;border-top:1px solid #eee;margin:18px 0" />

        <p style="margin:0;color:#555">Regards,<br/>SVV Fancy & General Stores Team<br/>
          <a href="https://svvfancystores.app" target="_blank">svvfancystores.app</a>
        </p>
      </div>
    `

    const textLines =
      itemRows.length > 0
        ? itemRows
            .map((r) => `• ${r.title}${r.size ? ` (Size: ${r.size})` : ""} × ${r.qty} = ${money(r.price * r.qty)}`)
            .join("\n")
        : "—"

    const text = [
      `Hi ${customerName},`,
      ``,
      heading,
      ``,
      `Order Code: ${orderCode}`,
      `Status: ${statusLabel}`,
      `Phone: ${customerPhone}`,
      `Payment ID: ${paymentId}`,
      ``,
      ...(eventMessageText ? [eventMessageText] : []),
      `Items:`,
      textLines,
      ``,
      `Subtotal: ${money(cartTotal)}`,
      `Delivery: ${money(deliveryFee)}`,
      ...(discountAmount > 0 ? [`Discount: -${money(discountAmount)}`] : []),
      ...(platformFee > 0 ? [`Platform Fee: ${money(platformFee)}`] : []),
      `Final Total: ${money(finalTotal)}`,
      ``,
      `Thanks,`,
      `SVV Fancy & General Stores`,
      `https://svvfancystores.app`,
    ].join("\n")

    const send = async (to: string) => {
      const r = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: FROM_EMAIL,
          to: [to],
          subject,
          text,
          html,
        }),
      })

      const out = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error((out as any)?.message ?? "Email send failed")
    }

    if (customerEmail) await send(customerEmail)
    if (adminEmail) await send(adminEmail)

    return json({ ok: true, event: effectiveEvent, sent_to: customerEmail || null })
  } catch (err) {
    return json({ error: String((err as any)?.message ?? "Server error") }, 500)
  }
})