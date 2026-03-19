import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function normalizeOrderCode(v: string) {
  return String(v ?? "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
}

function normalizePhone(v: string) {
  return String(v ?? "").replace(/[^0-9]/g, "");
}

function normalizeEmail(v: string) {
  return String(v ?? "").trim().toLowerCase();
}

function phonesMatch(aRaw: string, bRaw: string) {
  const a = normalizePhone(aRaw);
  const b = normalizePhone(bRaw);
  if (!a || !b) return false;
  if (a === b) return true;
  if (a.length >= 10 && b.length >= 10) return a.slice(-10) === b.slice(-10);
  return false;
}

function emailsMatch(aRaw: string, bRaw: string) {
  const a = normalizeEmail(aRaw);
  const b = normalizeEmail(bRaw);
  if (!a || !b) return false;
  return a === b;
}

function orderCodeMatches(inputRaw: string, rowCodeRaw: string, rowIdRaw: string) {
  const inputNorm = normalizeOrderCode(inputRaw);
  if (!inputNorm) return false;

  const rowCodeNorm = normalizeOrderCode(rowCodeRaw);
  const rowIdNorm = normalizeOrderCode(rowIdRaw);

  if (inputNorm === rowCodeNorm || inputNorm === rowIdNorm) return true;

  const inputDigits = inputNorm.replace(/[^0-9]/g, "");
  const rowDigits = rowCodeNorm.replace(/[^0-9]/g, "");
  if (inputDigits && rowDigits) {
    const a = String(Number(inputDigits));
    const b = String(Number(rowDigits));
    if (a === b) return true;
  }

  return false;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SERVICE_ROLE_KEY")!;
    const orderHookSecret = Deno.env.get("ORDER_HOOK_SECRET") ?? "";

    const body = await req.json().catch(() => ({} as Record<string, unknown>));
    const orderCodeInput = String(body?.order_code ?? "").trim();
    const customerPhoneInput = normalizePhone(String(body?.customer_phone ?? ""));
    const customerEmailInput = normalizeEmail(String(body?.customer_email ?? ""));
    const channel = String(body?.channel ?? "email").toLowerCase();

    if (!orderCodeInput) return json({ error: "Order number is required" }, 400);
    if (customerPhoneInput.length < 7 && !customerEmailInput) {
      return json({ error: "Valid phone number or email is required" }, 400);
    }
    if (channel !== "email") return json({ error: "Only email resend is supported" }, 400);
    if (!orderHookSecret) return json({ error: "Email resend is not configured" }, 400);

    const service = createClient(supabaseUrl, serviceKey);

    const baseSelect = "id,order_code,customer_phone,customer_email,created_at";
    const { data: candidates, error: listErr } = await service
      .from("orders")
      .select(baseSelect)
      .order("created_at", { ascending: false })
      .limit(5000);

    if (listErr) return json({ error: listErr.message }, 400);

    const order = (candidates ?? []).find((o: any) =>
      orderCodeMatches(orderCodeInput, String(o.order_code ?? ""), String(o.id ?? "")),
    );

    if (!order) return json({ error: "Order not found" }, 404);

    const phoneOk = customerPhoneInput.length >= 7 && phonesMatch(String(order.customer_phone ?? ""), customerPhoneInput);
    const emailOk = customerEmailInput && emailsMatch(String(order.customer_email ?? ""), customerEmailInput);
    if (!phoneOk && !emailOk) {
      return json({ error: "Order number and contact do not match" }, 403);
    }

    const emailRes = await fetch(`${supabaseUrl}/functions/v1/order-confirmation`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-hook-secret": orderHookSecret,
      },
      body: JSON.stringify({ order_id: order.id, event: "confirmed" }),
    });

    const emailBody = await emailRes.json().catch(() => ({}));
    if (!emailRes.ok) {
      return json({ error: String((emailBody as any)?.error ?? "Failed to resend email") }, 400);
    }

    return json({ ok: true, emailSent: true });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e ?? "Server error");
    return json({ error: msg }, 500);
  }
});
