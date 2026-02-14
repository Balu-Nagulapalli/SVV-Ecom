import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

function getYesterdayISTRangeUTC() {
  const IST_OFFSET_MIN = 330

  const nowUTC = new Date()
  const nowIST = new Date(nowUTC.getTime() + IST_OFFSET_MIN * 60_000)

  // yesterday in IST
  const yIST = new Date(nowIST)
  yIST.setDate(nowIST.getDate() - 1)

  const startIST = new Date(yIST)
  startIST.setHours(0, 0, 0, 0)

  const endIST = new Date(yIST)
  endIST.setHours(23, 59, 59, 999)

  // convert IST -> UTC by subtracting offset
  const startUTC = new Date(startIST.getTime() - IST_OFFSET_MIN * 60_000)
  const endUTC = new Date(endIST.getTime() - IST_OFFSET_MIN * 60_000)

  return { startUTC, endUTC, istDateLabel: startIST.toISOString().slice(0, 10) }
}

serve(async (req) => {
  try {
    // ✅ protect cron endpoint with secret header
    const cronSecret = Deno.env.get("CRON_SECRET") ?? ""
    const got = req.headers.get("x-cron-secret") ?? ""
    if (!cronSecret || got !== cronSecret) {
      return new Response("Unauthorized", { status: 401 })
    }

    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!
    const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!

    const RESEND_KEY = Deno.env.get("RESEND_API_KEY")!
    const TO_EMAIL = Deno.env.get("DAILY_SUMMARY_TO") ?? "svvfancystores@gmail.com"

    const supabase = createClient(SUPABASE_URL, SERVICE_ROLE)

    const { startUTC, endUTC, istDateLabel } = getYesterdayISTRangeUTC()

    // delivered orders in yesterday (IST)
    const { data: orders, error } = await supabase
      .from("orders")
      .select("id,total,created_at")
      .eq("status", "delivered")
      .gte("created_at", startUTC.toISOString())
      .lte("created_at", endUTC.toISOString())

    if (error) throw error

    const count = orders?.length ?? 0
    const revenue = (orders ?? []).reduce((s, o) => s + Number(o.total ?? 0), 0)

    const html = `
      <h2>SVVF Daily Summary (IST: ${istDateLabel})</h2>
      <p><b>Delivered Orders:</b> ${count}</p>
      <p><b>Revenue:</b> ₹${revenue.toFixed(2)}</p>
      <hr/>
      <p style="color:#666;font-size:12px;">Auto-generated from Supabase</p>
    `

    await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RESEND_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: "SVVF <onboarding@resend.dev>",
        to: [TO_EMAIL],
        subject: `SVVF Daily Summary - ${istDateLabel}`,
        html,
      }),
    })

    return new Response("OK")
  } catch (e: any) {
    console.error(e)
    return new Response(e?.message ?? "Failed", { status: 500 })
  }
})
