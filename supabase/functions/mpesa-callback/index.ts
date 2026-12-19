import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
);

serve(async (req) => {
  try {
    const body = await req.json();
    const stk = body?.Body?.stkCallback;
    const checkoutId = stk?.CheckoutRequestID;
    const resultCode = Number(stk?.ResultCode);
    const items = Array.isArray(stk?.CallbackMetadata?.Item)
      ? stk.CallbackMetadata.Item
      : [];
    const receipt = items.find((i: { Name?: string; Value?: unknown }) => i?.Name === "MpesaReceiptNumber")?.Value;

    if (!checkoutId) {
      return new Response(
        JSON.stringify({ ResultCode: 0, ResultDesc: "Ignored missing CheckoutRequestID" }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    const { data: ride } = await supabase
      .from("rides")
      .select("id, status")
      .eq("mpesa_checkout_id", checkoutId)
      .single();

    if (ride) {
      if (resultCode === 0) {
        await supabase
          .from("rides")
          .update({
            payment_status: "paid",
            mpesa_receipt: receipt ? String(receipt) : null,
            paid_at: new Date().toISOString(),
            status: ride.status === "pending_payment" ? "searching" : ride.status,
          })
          .eq("id", ride.id);
      } else {
        await supabase
          .from("rides")
          .update({
            payment_status: "failed",
          })
          .eq("id", ride.id);
      }
    }

    return new Response(
      JSON.stringify({ ResultCode: 0, ResultDesc: "Accepted" }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  } catch {
    return new Response(
      JSON.stringify({ ResultCode: 0, ResultDesc: "Handled" }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  }
});
