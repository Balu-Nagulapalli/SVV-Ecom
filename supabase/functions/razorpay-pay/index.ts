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

function normalizeGuestEmail(raw: string) {
  const s = String(raw ?? "").trim().toLowerCase();
  if (s && s.includes("@") && !s.endsWith("@phone.svv")) return s;
  return `guest_${Date.now()}_${crypto.randomUUID().slice(0, 8)}@guest.svv`;
}

async function resolveOrderUserId(
  service: ReturnType<typeof createClient>,
  currentUserId: string | null,
  customerEmailRaw: string,
) {
  if (currentUserId) return currentUserId;

  const guestEmail = normalizeGuestEmail(customerEmailRaw);

  const findUserIdByEmail = async (email: string) => {
    let page = 1;
    const perPage = 200;

    while (true) {
      const { data: listed, error: listErr } = await service.auth.admin.listUsers({ page, perPage });
      if (listErr) {
        throw new Error(`Guest user lookup failed: ${listErr.message}`);
      }

      const users = listed?.users ?? [];
      const found = users.find((u) => String(u.email ?? "").toLowerCase() === email);
      if (found?.id) return found.id;

      if (users.length < perPage) break;
      page += 1;
    }

    return null;
  };

  const existingId = await findUserIdByEmail(guestEmail);
  if (existingId) return existingId;

  const { data, error } = await service.auth.admin.createUser({
    email: guestEmail,
    password: `${crypto.randomUUID()}${crypto.randomUUID()}`,
    email_confirm: true,
    user_metadata: {
      guest_checkout: true,
    },
  });

  if (error || !data?.user?.id) {
    const existingAfterCreateAttempt = await findUserIdByEmail(guestEmail);
    if (existingAfterCreateAttempt) return existingAfterCreateAttempt;
    throw new Error(`Guest user provisioning failed: ${error?.message ?? "unknown error"}`);
  }

  return data.user.id;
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
    let userId: string | null = null;

    if (authHeader) {
      const userClient = createClient(supabaseUrl, anonKey, {
        global: { headers: { Authorization: authHeader } },
      });

      const { data: userData } = await userClient.auth.getUser();
      userId = userData?.user?.id ?? null;
    }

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
      const orderId = String(body?.order_id ?? "");

      if (!orderId || !razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
        return json({ error: "Missing Razorpay fields" }, 400);
      }

      const expected = await hmacSHA256Hex(keySecret, `${razorpay_order_id}|${razorpay_payment_id}`);
      if (expected !== razorpay_signature) {
        return json({ error: "Signature verification failed" }, 400);
      }

      const service = createClient(supabaseUrl, serviceKey);
      const customerEmail = String(body?.customer_email ?? "");
      const orderUserId = await resolveOrderUserId(service, userId, customerEmail);

      const { data, error } = await service.rpc("place_order_service", {
        p_order_id: orderId,
        p_user_id: orderUserId,
        p_customer_name: String(body?.customer_name ?? ""),
        p_customer_email: customerEmail,
        p_customer_phone: String(body?.customer_phone ?? ""),
        p_shipping_address: body?.shipping_address ?? {},
        p_payment_id: razorpay_payment_id,
        p_payment_order_id: razorpay_order_id,
        p_payment_method: "Prepaid",
        p_payment_status: String(body?.payment_status ?? "paid"),
        p_cart_total: Number(body?.cart_total ?? 0),
        p_delivery_fee: Number(body?.delivery_fee ?? 0),
        p_discount_amount: Number(body?.discount_amount ?? 0),
        p_final_total: Number(body?.final_total ?? 0),
        p_coupon_code: body?.coupon_code ?? null,
        p_items: body?.items,
      });

      if (error) return json({ error: error.message }, 400);

      const row = Array.isArray(data) ? data[0] : data;
      return json({ id: row?.id, order_code: row?.order_code });
    }

    if (mode === "cod") {
      const service = createClient(supabaseUrl, serviceKey);
      const customerEmail = String(body?.customer_email ?? "");
      const orderUserId = await resolveOrderUserId(service, userId, customerEmail);
      const orderId = String(body?.order_id ?? "");

      if (!orderId) {
        return json({ error: "Missing order_id" }, 400);
      }

      const { data, error } = await service.rpc("place_order_service", {
        p_order_id: orderId,
        p_user_id: orderUserId,
        p_customer_name: String(body?.customer_name ?? ""),
        p_customer_email: customerEmail,
        p_customer_phone: String(body?.customer_phone ?? ""),
        p_shipping_address: body?.shipping_address ?? {},
        p_payment_id: String(body?.payment_id ?? "COD"),
        p_payment_order_id: null,
        p_payment_method: "COD",
        p_payment_status: String(body?.payment_status ?? "pending"),
        p_cart_total: Number(body?.cart_total ?? 0),
        p_delivery_fee: Number(body?.delivery_fee ?? 0),
        p_discount_amount: Number(body?.discount_amount ?? 0),
        p_final_total: Number(body?.final_total ?? 0),
        p_coupon_code: body?.coupon_code ?? null,
        p_items: body?.items,
      });

      if (error) return json({ error: error.message }, 400);

      const row = Array.isArray(data) ? data[0] : data;
      return json({ id: row?.id, order_code: row?.order_code });
    }

    return json({ error: "Invalid mode" }, 400);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e ?? "Server error");
    return json({ error: msg }, 500);
  }
});
