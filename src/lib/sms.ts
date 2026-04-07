/**
 * SMS Notifications Utility
 * Send SMS updates to customers for order status changes
 */

interface SendOrderSMSParams {
  orderId: string;
  customerPhone: string;
  orderCode: string;
  status: "pending" | "confirmed" | "packed" | "shipped" | "delivered" | "cancelled";
  amount?: number;
}

export async function sendOrderSMS(params: SendOrderSMSParams): Promise<boolean> {
  try {
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
    
    if (!supabaseUrl) {
      console.error("Supabase URL not configured");
      return false;
    }

    const response = await fetch(`${supabaseUrl}/functions/v1/send-order-sms`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(params),
    });

    if (!response.ok) {
      const error = await response.json();
      console.error("Failed to send SMS:", error);
      return false;
    }

    const result = await response.json();
    console.log("SMS sent successfully:", result);
    return result.success;
  } catch (error) {
    console.error("Error sending SMS:", error);
    return false;
  }
}

export async function sendMultipleSMS(params: SendOrderSMSParams[]): Promise<boolean[]> {
  return Promise.all(params.map(p => sendOrderSMS(p)));
}
