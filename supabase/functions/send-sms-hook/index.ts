import { Webhook } from "https://esm.sh/standardwebhooks@1.0.0"

interface WebhookPayload {
  user: {
    phone: string
  }
  sms: {
    otp: string
  }
}

Deno.serve(async (req) => {
  try {
    const payload = await req.text()
    const hookSecret = Deno.env.get("SEND_SMS_HOOK_SECRET") ?? ""

    // Verify the request is genuinely from Supabase
    const wh = new Webhook(hookSecret)
    const headers = Object.fromEntries(req.headers)
    const { user, sms } = wh.verify(payload, headers) as WebhookPayload

    const phone = user.phone  // e.g. +919876543210
    const otp = sms.otp       // e.g. 123456

    const authKey = Deno.env.get("MSG91_AUTH_KEY") ?? ""
    const templateId = Deno.env.get("MSG91_TEMPLATE_ID") ?? ""

    // MSG91 wants number without + e.g. 919876543210
    const mobileNumber = phone.replace("+", "")

    console.log(`Sending OTP to ${mobileNumber}`)

    const response = await fetch("https://control.msg91.com/api/v5/otp", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "authkey": authKey,
      },
      body: JSON.stringify({
        template_id: templateId,
        mobile: mobileNumber,
        otp: otp,
      }),
    })

    const result = await response.json()
    console.log("MSG91 response:", JSON.stringify(result))

    if (!response.ok || result.type === "error") {
      throw new Error(`MSG91 error: ${JSON.stringify(result)}`)
    }

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    })

  } catch (err) {
    console.error("SMS Hook error:", err)
    return new Response(
      JSON.stringify({ error: String(err) }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      }
    )
  }
})