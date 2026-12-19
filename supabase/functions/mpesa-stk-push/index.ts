import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function normalizeKenyanPhone(raw: string): string | null {
  const digits = String(raw || "").replace(/\D/g, "");
  if (/^254(7|1)\d{8}$/.test(digits)) return digits;
  if (/^0(7|1)\d{8}$/.test(digits)) return `254${digits.slice(1)}`;
  if (/^(7|1)\d{8}$/.test(digits)) return `254${digits}`;
  return null;
}

function getDarajaTimestamp(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `${d.getUTCFullYear()}` +
    pad(d.getUTCMonth() + 1) +
    pad(d.getUTCDate()) +
    pad(d.getUTCHours()) +
    pad(d.getUTCMinutes()) +
    pad(d.getUTCSeconds())
  );
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const consumerKey = Deno.env.get("MPESA_CONSUMER_KEY");
    const consumerSecret = Deno.env.get("MPESA_CONSUMER_SECRET");
    const shortcode = Deno.env.get("MPESA_SHORTCODE");
    const passkey = Deno.env.get("MPESA_PASSKEY");
    const callbackUrl = Deno.env.get("MPESA_CALLBACK_URL");
    const env = (Deno.env.get("MPESA_ENV") || "sandbox").toLowerCase();
    const transactionType = Deno.env.get("MPESA_TRANSACTION_TYPE") || "CustomerPayBillOnline";

    const missing = [
      !consumerKey && "MPESA_CONSUMER_KEY",
      !consumerSecret && "MPESA_CONSUMER_SECRET",
      !shortcode && "MPESA_SHORTCODE",
      !passkey && "MPESA_PASSKEY",
      !callbackUrl && "MPESA_CALLBACK_URL",
    ].filter(Boolean);

    if (missing.length > 0) {
      return new Response(
        JSON.stringify({
          error: `Missing M-Pesa Edge Function secrets: ${missing.join(", ")}`,
        }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { phone, amount, rideId } = await req.json();
    const normalizedPhone = normalizeKenyanPhone(phone);
    const integerAmount = Math.round(Number(amount));

    if (!normalizedPhone) {
      return new Response(
        JSON.stringify({ error: "Enter a valid Kenyan M-Pesa number (e.g. 0712345678 or 254712345678)." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    if (!Number.isFinite(integerAmount) || integerAmount < 1) {
      return new Response(
        JSON.stringify({ error: "Payment amount must be at least KSh 1." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    if (!rideId) {
      return new Response(
        JSON.stringify({ error: "Missing rideId." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const baseUrl =
      env === "production"
        ? "https://api.safaricom.co.ke"
        : "https://sandbox.safaricom.co.ke";

    // 1. Fetch Safaricom OAuth token
    const auth = btoa(`${consumerKey}:${consumerSecret}`);
    const tokenRes = await fetch(
      `${baseUrl}/oauth/v1/generate?grant_type=client_credentials`,
      { headers: { Authorization: `Basic ${auth}` } }
    );
    const tokenData = await tokenRes.json().catch(() => ({}));
    if (!tokenRes.ok || !tokenData.access_token) {
      return new Response(
        JSON.stringify({
          error: tokenData?.errorMessage || "Failed to authenticate with Safaricom Daraja API.",
          details: tokenData,
        }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 2. Build STK Push payload
    const timestamp = getDarajaTimestamp();
    const password = btoa(`${shortcode}${passkey}${timestamp}`);
    const accountRef = String(rideId).slice(0, 12);

    const stkRes = await fetch(`${baseUrl}/mpesa/stkpush/v1/processrequest`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        BusinessShortCode: shortcode,
        Password: password,
        Timestamp: timestamp,
        TransactionType: transactionType,
        Amount: integerAmount,
        PartyA: normalizedPhone,
        PartyB: shortcode,
        PhoneNumber: normalizedPhone,
        CallBackURL: callbackUrl,
        AccountReference: accountRef,
        TransactionDesc: "Swift Ride Payment",
      }),
    });

    const stkData = await stkRes.json().catch(() => ({}));
    if (!stkRes.ok || stkData.ResponseCode !== "0" || !stkData.CheckoutRequestID) {
      return new Response(
        JSON.stringify({
          error: stkData?.errorMessage || stkData?.ResponseDescription || "M-Pesa STK Push was rejected.",
          details: stkData,
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 3. Persist checkout request on ride row
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const { error: dbError } = await supabase
      .from("rides")
      .update({
        mpesa_phone: normalizedPhone,
        mpesa_checkout_id: stkData.CheckoutRequestID,
        payment_status: "processing",
      })
      .eq("id", rideId);

    if (dbError) {
      return new Response(
        JSON.stringify({ error: `STK sent, but failed to save checkout ID: ${dbError.message}` }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(JSON.stringify(stkData), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Unexpected STK Push error." }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
