import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { phone, pin } = await req.json();

    if (!phone || !pin) {
      return new Response(
        JSON.stringify({ error: "Phone and PIN are required" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const normalizedPhone = String(phone).replace(/\D/g, "");
    if (normalizedPhone.length !== 10) {
      return new Response(
        JSON.stringify({ error: "Enter a valid 10-digit mobile number" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    if (String(pin).length !== 4) {
      return new Response(
        JSON.stringify({ error: "PIN must be exactly 4 digits" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const authEmail = `${normalizedPhone}@phone.svv`;

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);

    // Check duplicate phone
    const { data: existingPhone } = await supabaseAdmin
      .from("profiles")
      .select("id")
      .eq("phone", normalizedPhone)
      .maybeSingle();

    if (existingPhone) {
      return new Response(
        JSON.stringify({ error: "Phone number already registered" }),
        {
          status: 409,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Check duplicate hidden auth email
    const { data: existingEmailUsers } = await supabaseAdmin.auth.admin.listUsers();
    const emailExists = existingEmailUsers.users.some((u) => u.email === authEmail);

    if (emailExists) {
      return new Response(
        JSON.stringify({ error: "Phone number already registered" }),
        {
          status: 409,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Create auth user
    const { data: createdUser, error: createError } =
      await supabaseAdmin.auth.admin.createUser({
        email: authEmail,
        password: String(pin),
        email_confirm: true,
      });

    if (createError) {
      return new Response(
        JSON.stringify({ error: createError.message }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const user = createdUser.user;
    if (!user) {
      return new Response(
        JSON.stringify({ error: "Unable to create account" }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Wait a bit for trigger-created profile row
    await sleep(300);

    // Try update first
    const { data: updatedRows, error: updateError } = await supabaseAdmin
      .from("profiles")
      .update({
        email: authEmail,
        phone: normalizedPhone,
        auth_method: "phone",
        role: "customer",
      })
      .eq("id", user.id)
      .select();

    if (updateError) {
      return new Response(
        JSON.stringify({ error: updateError.message }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // If no row updated, insert manually
    if (!updatedRows || updatedRows.length === 0) {
      const { error: insertError } = await supabaseAdmin
        .from("profiles")
        .insert({
          id: user.id,
          email: authEmail,
          phone: normalizedPhone,
          auth_method: "phone",
          role: "customer",
        });

      if (insertError) {
        return new Response(
          JSON.stringify({ error: insertError.message }),
          {
            status: 400,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }
    }

    // Read back final profile for confirmation
    const { data: finalProfile, error: finalProfileError } = await supabaseAdmin
      .from("profiles")
      .select("id, email, phone, auth_method, role")
      .eq("id", user.id)
      .maybeSingle();

    if (finalProfileError) {
      return new Response(
        JSON.stringify({ error: finalProfileError.message }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: "Phone registration successful",
        profile: finalProfile,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: err.message || "Unexpected error" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});