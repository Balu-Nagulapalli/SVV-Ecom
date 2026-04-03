/// <reference lib="deno.ns" />

import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Max-Age": "86400",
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

interface ContactRequest {
  name: string;
  email: string;
  message: string;
}

Deno.serve(async (req: Request) => {
  // Handle CORS preflight OPTIONS request
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      status: 200,
      headers: corsHeaders,
    });
  }

  // Only accept POST
  if (req.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }

  try {
    const body = await req.json() as ContactRequest;

    // Validate input
    if (!body.name || !body.email || !body.message) {
      return json({ error: "Name, email, and message are required" }, 400);
    }

    // Basic email validation
    if (!body.email.includes("@")) {
      return json({ error: "Invalid email" }, 400);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
    const serviceKey = Deno.env.get("SERVICE_ROLE_KEY") || "";
    const adminEmail = Deno.env.get("ADMIN_EMAIL") || "svvfancystores@gmail.com";

    if (!supabaseUrl || !serviceKey) {
      console.error("Missing Supabase credentials");
      return json({ error: "Server configuration error" }, 500);
    }

    // Initialize Supabase client with SERVICE_ROLE_KEY for admin access
    const supabase = createClient(supabaseUrl, serviceKey);

    // Save contact message to database
    const { data: insertedData, error: insertError } = await supabase
      .from("contacts")
      .insert([
        {
          name: body.name.trim(),
          email: body.email.trim().toLowerCase(),
          message: body.message.trim(),
        },
      ])
      .select();

    if (insertError) {
      console.error("Database error:", insertError);
      return json({ error: `Failed to save contact message: ${insertError.message}` }, 500);
    }

    console.log("Contact saved successfully:", insertedData);

    // Send email notification to admin
    const resendApiKey = Deno.env.get("RESEND_API_KEY");
    if (resendApiKey) {
      try {
        const emailResponse = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${resendApiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: "noreply@resend.dev",
            to: adminEmail,
            replyTo: body.email,
            subject: `New Contact Form Submission from ${body.name}`,
            html: `
              <h2>New Contact Message</h2>
              <p><strong>Name:</strong> ${escapeHtml(body.name)}</p>
              <p><strong>Email:</strong> ${escapeHtml(body.email)}</p>
              <p><strong>Message:</strong></p>
              <p>${escapeHtml(body.message).replace(/\n/g, "<br />")}</p>
              <hr />
              <p><small>Submitted at: ${new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}</small></p>
            `,
          }),
        });

        if (!emailResponse.ok) {
          console.warn("Email send failed:", await emailResponse.text());
        }
      } catch (emailError) {
        console.error("Resend email error:", emailError);
        // Don't fail the request if email fails - we already saved to DB
      }
    }

    return json({
      success: true,
      message: "Thank you for your message! We'll get back to you soon.",
      data: insertedData,
    });
  } catch (error) {
    console.error("Error:", error);
    return json({ error: `Internal server error: ${error instanceof Error ? error.message : String(error)}` }, 500);
  }
});

function escapeHtml(s: string): string {
  return s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
