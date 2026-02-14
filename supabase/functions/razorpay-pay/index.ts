import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(resBody: unknown, status = 200) {
  return new Response(JSON.stringify(resBody), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

async function hmacSHA256Hex(secret: string, msg: string) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(msg));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  // ✅ CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const keyId = Deno.env.get("RAZORPAY_KEY_ID")!;
    const keySecret = Deno.env.get("RAZORPAY_KEY_SECRET")!;
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SERVICE_ROLE_KEY")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;

    const authHeader = req.headers.get("Authorization") || "";

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData?.user) return json({ error: "Not authenticated" }, 401);

    const body = await req.json();
    const mode = body?.mode;

    if (mode === "create") {
      const amountPaise = Number(body?.amount_paise);
      if (!Number.isFinite(amountPaise) || amountPaise <= 0) {
        return json({ error: "Invalid amount" }, 400);
      }

      const auth = btoa(`${keyId}:${keySecret}`);

      const r = await fetch("https://api.razorpay.com/v1/orders", {
        method: "POST",
        headers: {
          "Authorization": `Basic ${auth}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          amount: amountPaise,
          currency: "INR",
          receipt: `svvf_${Date.now()}`,
        }),
      });

      const out = await r.json();
      if (!r.ok) return json({ error: out?.error?.description ?? "Razorpay order failed", raw: out }, 400);

      return json({
        key_id: keyId,
        order_id: out.id,
        amount: out.amount,
        currency: out.currency,
      });
    }

    if (mode === "verify") {
      const razorpay_order_id = String(body?.razorpay_order_id ?? "");
      const razorpay_payment_id = String(body?.razorpay_payment_id ?? "");
      const razorpay_signature = String(body?.razorpay_signature ?? "");

      if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
        return json({ error: "Missing Razorpay fields" }, 400);
      }

      const expected = await hmacSHA256Hex(keySecret, `${razorpay_order_id}|${razorpay_payment_id}`);
      if (expected !== razorpay_signature) {
        return json({ error: "Signature verification failed" }, 400);
      }

      const service = createClient(supabaseUrl, serviceKey);

      const { data, error } = await service.rpc("place_order_service", {
        p_user_id: userData.user.id,
        p_customer_name: String(body?.customer_name ?? ""),
        p_customer_email: String(body?.customer_email ?? ""),
        p_customer_phone: String(body?.customer_phone ?? ""),
        p_shipping_address: body?.shipping_address ?? {},
        p_payment_id: razorpay_payment_id,
        p_payment_order_id: razorpay_order_id,
        p_items: body?.items,
      });

      if (error) return json({ error: error.message }, 400);

      const row = Array.isArray(data) ? data[0] : data;
      return json({ id: row?.id, order_code: row?.order_code });
    }

    return json({ error: "Invalid mode" }, 400);
  } catch (e) {
    console.error(e);
    return json({ error: "Server error" }, 500);
  }
});
