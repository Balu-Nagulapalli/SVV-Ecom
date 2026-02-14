/// <reference lib="deno.ns" />
/// <reference lib="dom" />

import { createClient } from "@supabase/supabase-js"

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
    const adminEmail = Deno.env.get("ADMIN_EMAIL") ?? ""
    const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY") ?? ""
    const FROM_EMAIL = Deno.env.get("FROM_EMAIL") ?? ""

    if (!RESEND_API_KEY || !FROM_EMAIL) {
      return json({ error: "Missing RESEND_API_KEY or FROM_EMAIL" }, 500, origin)
    }

    const body = await req.json().catch(() => ({} as any))
    const orderId = String((body as any)?.order_id ?? "")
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

    const lines =
      (items ?? [])
        .map((it: any) => {
          const title = it.product_name ?? it.name ?? it.product_id ?? "Item"
          const qty = Number(it.quantity ?? 0)
          const price = Number(it.price ?? 0)
          return `• ${title} × ${qty} = ₹${price * qty}`
        })
        .join("\n") || "—"

    const totalValue = Number((order as any).total ?? (order as any).total_amount ?? 0)

    const subject = `Order Confirmed: ${(order as any).order_code ?? (order as any).id}`
    const text = [
      `Hi ${(order as any).customer_name ?? "Customer"},`,
      ``,
      `Your order is confirmed ✅`,
      ``,
      `Order Code: ${(order as any).order_code ?? "-"}`,
      `Status: ${(order as any).status ?? "-"}`,
      `Phone: ${(order as any).customer_phone ?? "-"}`,
      `Payment ID: ${(order as any).payment_id ?? "-"}`,
      ``,
      `Items:`,
      lines,
      ``,
      `Total: ₹${totalValue}`,
      ``,
      `Thanks,`,
      `SVVF Fancy Stores`,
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
        }),
      })

      const out = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error((out as any)?.message ?? "Email send failed")
    }

    if ((order as any).customer_email) await send((order as any).customer_email)
    if (adminEmail) await send(adminEmail)

    return json({ ok: true })
  } catch (err) {
    console.error(err)
    return json({ error: String((err as any)?.message ?? "Server error") }, 500)
  }
})
