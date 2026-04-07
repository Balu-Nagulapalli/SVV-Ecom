/// <reference lib="deno.ns" />

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      ...corsHeaders,
    },
  });
}

interface OrderUpdate {
  orderId: string;
  customerPhone: string;
  orderCode: string;
  status: string;
  amount?: number;
}

Deno.serve(async (req: Request) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { status: 200, headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }

  try {
    const body = await req.json() as OrderUpdate;

    // Validate input
    if (!body.orderId || !body.customerPhone || !body.status) {
      return json({ error: "orderId, customerPhone, and status are required" }, 400);
    }

    const msg91AuthKey = Deno.env.get("MSG91_AUTH_KEY") || "";
    const msg91SenderId = Deno.env.get("MSG91_SENDER_ID") || "SVVFNCY";

    // Get DLT approved template IDs from environment variables
    // Only Order_Confirmation is currently approved by MSG91
    const templateIds: Record<string, string> = {
      confirmed: Deno.env.get("MSG91_TEMPLATE_CONFIRMATION") || "",
      // Other templates pending approval - only send for confirmed status
    };

    if (!msg91AuthKey) {
      console.error("MSG91_AUTH_KEY not configured");
      return json({ success: false, error: "MSG91 not configured" }, 500);
    }

    // Normalize phone (remove + and spaces)
    const mobileNumber = String(body.customerPhone)
      .replace(/[+\s-]/g, "")
      .slice(-10); // Get last 10 digits for Indian numbers

    if (!mobileNumber || mobileNumber.length < 10) {
      return json({ error: "Invalid phone number" }, 400);
    }

    // Get template ID for the status (only use approved templates)
    const statusLower = body.status.toLowerCase();
    const templateId = templateIds[statusLower];

    if (!templateId) {
      console.warn(`No approved DLT template ID found for status: ${body.status}. Only "confirmed" status is currently supported.`);
      return json({ 
        success: true, 
        message: `SMS not sent - status "${body.status}" not yet approved by MSG91. Only "confirmed" status is supported.`,
        skipped: true 
      }, 200);
    }

    // Send SMS via MSG91 using approved DLT template
    // Using JSON payload with DLT route
    const requestBody = {
      authkey: msg91AuthKey,
      route: "dlt_transactional",
      SMS: [{
        mobile: "91" + mobileNumber,
        template_id: templateId,
        var1: body.orderCode,
        ...(body.amount && { var2: String(body.amount) }),
      }],
    };

    const msg91Url = `https://api.msg91.com/api/v2/send`;

    console.log("SMS Request - Mobile:", "91" + mobileNumber, "Template:", templateId, "Code:", body.orderCode);

    const response = await fetch(msg91Url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(requestBody),
    });

    const responseText = await response.text();
    console.log("MSG91 Raw Response:", responseText);

    let result;
    try {
      result = JSON.parse(responseText);
    } catch {
      result = { error: responseText, raw: true };
    }

    console.log("MSG91 DLT Template SMS Response:", result);

    if (!response.ok || result.type === "error") {
      console.error("MSG91 SMS error:", result);
      return json({ 
        success: false, 
        error: `SMS send failed: ${result.message || JSON.stringify(result)}` 
      }, 500);
    }

    console.log("SMS sent successfully:", {
      orderId: body.orderId,
      phone: `****${mobileNumber.slice(-4)}`,
      status: body.status,
      templateId: templateId,
    });

    return json({
      success: true,
      message: "SMS sent successfully",
      data: result,
    });
  } catch (error) {
    console.error("Error:", error);
    return json({
      error: `Internal server error: ${error instanceof Error ? error.message : String(error)}`,
    }, 500);
  }
});
