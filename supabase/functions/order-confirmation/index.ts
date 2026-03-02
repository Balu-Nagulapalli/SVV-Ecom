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

function money(n: any) {
  const v = Number(n ?? 0)
  if (!Number.isFinite(v)) return "0.00"
  return v.toFixed(2)
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin")

  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders(origin) })
  }

  try {
    const hookSecret = Deno.env.get("ORDER_HOOK_SECRET") ?? ""
    const got = req.headers.get("x-hook-secret") ?? ""
    if (!hookSecret || got !== hookSecret) return json({ error: "Unauthorized" }, 401, origin)

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!
    const serviceKey = Deno.env.get("SERVICE_ROLE_KEY")!

    const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY") ?? ""
    const FROM_EMAIL = Deno.env.get("FROM_EMAIL") ?? ""
    const adminEmail = Deno.env.get("ADMIN_EMAIL") ?? ""

    if (!RESEND_API_KEY || !FROM_EMAIL) {
      return json({ error: "Missing RESEND_API_KEY or FROM_EMAIL" }, 500, origin)
    }

    const body = await req.json().catch(() => ({} as any))
    const orderId = String((body as any)?.order_id ?? "")
    const event = String((body as any)?.event ?? "confirmed") // confirmed | shipped
    const tracking = (body as any)?.tracking ?? null // optional { carrier, tracking_no, tracking_url }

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
      .select("*")
      .eq("order_id", orderId)

    if (iErr) return json({ error: iErr.message }, 400, origin)

    const orderCode = String((order as any).order_code ?? (order as any).id ?? "")
    const customerName = String((order as any).customer_name ?? "Customer")
    const customerEmail = String((order as any).customer_email ?? "")
    const customerPhone = String((order as any).customer_phone ?? "-")
    const status = String((order as any).status ?? "-")
    const paymentId = String((order as any).payment_id ?? "-")
    const totalValue = Number((order as any).total ?? (order as any).total_amount ?? 0)

    const itemRows =
      (items ?? []).map((it: any) => {
        const title = String(it.product_name ?? it.name ?? it.product_id ?? "Item")
        const qty = Number(it.quantity ?? 0)
        const price = Number(it.price ?? 0)
        const size = it.size ? String(it.size) : ""
        return { title, qty, price, size }
      })

    const subject =
      event === "shipped"
        ? `Shipped: ${orderCode}`
        : `Order Confirmed: ${orderCode}`

    const linesText =
      itemRows.length
        ? itemRows
            .map((r) => `• ${r.title}${r.size ? ` (${r.size})` : ""} × ${r.qty} = ₹${money(r.price * r.qty)}`)
            .join("\n")
        : "—"

    const htmlItems =
      itemRows.length
        ? itemRows
            .map(
              (r) => `
<tr>
  <td style="padding:8px 0;border-bottom:1px solid #eee;">
    <div style="font-weight:600;">${escapeHtml(r.title)}</div>
    ${r.size ? `<div style="color:#666;font-size:12px;">Size: ${escapeHtml(r.size)}</div>` : ""}
  </td>
  <td style="padding:8px 0;border-bottom:1px solid #eee;text-align:center;">${r.qty}</td>
  <td style="padding:8px 0;border-bottom:1px solid #eee;text-align:right;">₹${money(r.price * r.qty)}</td>
</tr>`
            )
            .join("")
        : `<tr><td colspan="3" style="padding:10px 0;color:#666;">—</td></tr>`

    const trackingBlock =
      event === "shipped" && tracking
        ? `
<p style="margin:12px 0 0;color:#111;">
  <b>Tracking</b><br/>
  Carrier: ${escapeHtml(String(tracking.carrier ?? "-"))}<br/>
  Tracking No: ${escapeHtml(String(tracking.tracking_no ?? "-"))}<br/>
  ${
    tracking.tracking_url
      ? `<a href="${escapeHtml(String(tracking.tracking_url))}" style="color:#2563eb;">Track your shipment</a>`
      : ""
  }
</p>`
        : ""

    const html = `
<div style="font-family:Arial,Helvetica,sans-serif;max-width:640px;margin:0 auto;padding:20px;">
  <h2 style="margin:0 0 8px;">SVVF Fancy Stores 🛍️</h2>
  <p style="margin:0 0 16px;color:#444;">
    Hi ${escapeHtml(customerName)},<br/>
    ${event === "shipped" ? "Your order has been shipped ✅" : "Your order is confirmed ✅"}
  </p>

  <div style="background:#f7f7f7;border-radius:10px;padding:14px;margin:12px 0;">
    <div><b>Order Code:</b> ${escapeHtml(orderCode)}</div>
    <div><b>Status:</b> ${escapeHtml(status)}</div>
    <div><b>Phone:</b> ${escapeHtml(customerPhone)}</div>
    <div><b>Payment ID:</b> ${escapeHtml(paymentId)}</div>
  </div>

  ${trackingBlock}

  <h3 style="margin:18px 0 8px;">Items</h3>
  <table style="width:100%;border-collapse:collapse;">
    <thead>
      <tr>
        <th style="text-align:left;padding:8px 0;border-bottom:2px solid #111;">Product</th>
        <th style="text-align:center;padding:8px 0;border-bottom:2px solid #111;">Qty</th>
        <th style="text-align:right;padding:8px 0;border-bottom:2px solid #111;">Amount</th>
      </tr>
    </thead>
    <tbody>
      ${htmlItems}
    </tbody>
  </table>

  <div style="margin-top:14px;text-align:right;font-size:16px;">
    <b>Total: ₹${money(totalValue)}</b>
  </div>

  <hr style="margin:18px 0;border:none;border-top:1px solid #eee;" />
  <p style="margin:0;color:#666;">
    Regards,<br/>
    SVVF Fancy Stores Team<br/>
    <a href="https://www.svvfancystores.app" style="color:#2563eb;text-decoration:none;">www.svvfancystores.app</a>
  </p>
</div>
`

    const text = [
      `Hi ${customerName},`,
      ``,
      event === "shipped" ? `Your order has been shipped ✅` : `Your order is confirmed ✅`,
      ``,
      `Order Code: ${orderCode}`,
      `Status: ${status}`,
      `Phone: ${customerPhone}`,
      `Payment ID: ${paymentId}`,
      ``,
      `Items:`,
      linesText,
      ``,
      `Total: ₹${money(totalValue)}`,
      ``,
      `Thanks,`,
      `SVVF Fancy Stores`,
      `www.svvfancystores.app`,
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

    return json({ ok: true })
  } catch (err) {
    console.error(err)
    return json({ error: String((err as any)?.message ?? "Server error") }, 500)
  }
})