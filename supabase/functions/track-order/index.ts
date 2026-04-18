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

  // Accept country-code differences by comparing last 10 digits.
  if (a.length >= 10 && b.length >= 10) {
    return a.slice(-10) === b.slice(-10);
  }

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

  // Fallback: compare numeric suffixes (e.g., SVVF-000054 vs 54-like variants)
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

    const body = await req.json().catch(() => ({} as Record<string, unknown>));
    const rawOrderCode = String(body?.order_code ?? "").trim();
    const orderCode = normalizeOrderCode(rawOrderCode);
    const customerPhone = normalizePhone(String(body?.customer_phone ?? ""));
    const customerEmail = normalizeEmail(String(body?.customer_email ?? ""));

    if (!orderCode) return json({ error: "Order number is required" }, 400);
    if (customerPhone.length < 7 && !customerEmail) {
      return json({ error: "Valid phone number or email is required" }, 400);
    }

    const service = createClient(supabaseUrl, serviceKey);

    const baseSelect = "id,order_id,order_code,customer_name,customer_phone,customer_email,status,total,payment_method,payment_id,payment_status,courier_name,tracking_id,shipping_status,created_at";

    const { data: candidates, error: listErr } = await service
      .from("orders")
      .select(baseSelect)
      .order("created_at", { ascending: false })
      .limit(5000);

    if (listErr) return json({ error: listErr.message }, 400);

    // 1) Resolve by order code/id first.
    let order: any = (candidates ?? []).find((o: any) =>
      orderCodeMatches(rawOrderCode, String(o.order_code ?? ""), String(o.id ?? "")),
    ) ?? null;

    if (order) {
      const storedPhone = normalizePhone(String(order.customer_phone ?? ""));
      const storedEmail = normalizeEmail(String(order.customer_email ?? ""));
      // If phone exists on order, enforce match. If missing, allow code-only lookup.
      const contactMatches =
        (customerPhone.length >= 7 && phonesMatch(storedPhone, customerPhone)) ||
        (customerEmail && emailsMatch(storedEmail, customerEmail));

      if ((!storedPhone && !storedEmail) || contactMatches) {
        const { data: items, error: itemErr } = await service
          .from("order_items")
          .select("id,product_name,quantity,price,selected_size")
          .eq("order_id", order.id)
          .order("id", { ascending: true });

        if (itemErr) return json({ error: itemErr.message }, 400);

        return json({
          ...order,
          items: items ?? [],
        });
      }
      return json({ error: "Order number and contact do not match" }, 403);
    }

    const byContact = (candidates ?? []).filter((o: any) => {
      const phoneMatch = customerPhone.length >= 7 && phonesMatch(String(o.customer_phone ?? ""), customerPhone);
      const emailMatch = customerEmail && emailsMatch(String(o.customer_email ?? ""), customerEmail);
      return Boolean(phoneMatch || emailMatch);
    });

    if (!byContact.length) return json({ error: "Order not found" }, 404);

    order = byContact.find((o: any) =>
      orderCodeMatches(rawOrderCode, String(o.order_code ?? ""), String(o.id ?? "")),
    ) ?? null;

    // If contact matches and there is only one order for that contact, use it.
    if (!order && byContact.length === 1) {
      order = byContact[0];
    }

    if (!order) {
      return json({ error: "Order number and contact do not match" }, 403);
    }

    const { data: items, error: itemErr } = await service
      .from("order_items")
      .select("id,product_name,quantity,price,selected_size")
      .eq("order_id", order.id)
      .order("id", { ascending: true });

    if (itemErr) return json({ error: itemErr.message }, 400);

    return json({
      ...order,
      items: items ?? [],
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e ?? "Server error");
    return json({ error: msg }, 500);
  }
});
