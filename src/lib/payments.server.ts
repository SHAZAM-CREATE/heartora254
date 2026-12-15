import { getAdminClient } from "./admin.server";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/udc_pay_hero";
const PAYHERO_API_URL = "https://backend.payhero.co.ke";

// External deployments use their own server-only PayHero API credentials.
// The Lovable deployment keeps using the linked connector when direct credentials are absent.
function payHeroConnection() {
  const username = process.env["PAYHERO_API_USERNAME"]?.trim();
  const password = process.env["PAYHERO_API_PASSWORD"];
  if (username && password) {
    return {
      baseUrl: PAYHERO_API_URL,
      headers: { Authorization: `Basic ${btoa(`${username}:${password}`)}` },
    };
  }
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const connectionKey = process.env["UDC_PAY_HERO_API_KEY"];
  if (lovableKey && connectionKey) {
    return {
      baseUrl: GATEWAY_URL,
      headers: {
        Authorization: `Bearer ${lovableKey}`,
        "X-Connection-Api-Key": connectionKey,
      },
    };
  }
  return null;
}

// The existing receiving channel is public configuration, not a credential.
// External hosts do not inherit Lovable's environment settings.
export function paymentChannelId(value: string | undefined): number | null {
  const channelId = Number(value?.trim() || "6969");
  return Number.isSafeInteger(channelId) && channelId > 0 ? channelId : null;
}

async function payhero(path: string, init?: { method: "POST"; body: unknown }) {
  const connection = payHeroConnection();
  if (!connection) throw new Error("Pay Hero is not connected");
  const response = await fetch(`${connection.baseUrl}${path}`, {
    method: init?.method ?? "GET",
    headers: {
      ...connection.headers,
      "Content-Type": "application/json",
    },
    ...(init ? { body: JSON.stringify(init.body) } : {}),
  });
  const text = await response.text();
  if (!response.ok) {
    console.error(`Pay Hero request failed [${response.status}]: ${text}`);
    return { ok: false as const, status: response.status, data: null };
  }
  let data: Record<string, unknown> = {};
  try {
    data = JSON.parse(text) as Record<string, unknown>;
  } catch {
    console.error(`Pay Hero returned a non-JSON body: ${text.slice(0, 200)}`);
  }
  return { ok: true as const, status: response.status, data };
}

export type StartInput = {
  userId: string;
  kind: "premium" | "whatsapp_unlock" | "audio_call_unlock" | "video_call_unlock";
  targetUserId: string | null;
  phone: string;
  callbackUrl: string;
};

export type StartResult =
  | { status: "started"; paymentId: string }
  | { status: "done" }
  | { status: "error"; message: string };

export async function startPayment(input: StartInput): Promise<StartResult> {
  const channelId = paymentChannelId(process.env["PAYHERO_CHANNEL_ID"]);
  if (channelId === null) {
    return { status: "error", message: "M-Pesa payments are not set up yet." };
  }
  const admin = getAdminClient();

  // The amount always comes from the database, never from the browser.
  let amount: number;
  if (input.kind === "premium") {
    const [me, settings] = await Promise.all([
      admin.from("profiles").select("premium_paid").eq("id", input.userId).maybeSingle(),
      admin.from("settings").select("premium_fee").single(),
    ]);
    if (me.error || settings.error || !me.data)
      return { status: "error", message: "Could not start the payment." };
    if (me.data["premium_paid"] === true) return { status: "done" };
    amount = Math.round(Number(settings.data["premium_fee"]));
    if (amount <= 0) {
      await admin.from("profiles").update({ premium_paid: true }).eq("id", input.userId);
      return { status: "done" };
    }
  } else {
    if (!input.targetUserId || input.targetUserId === input.userId) {
      return { status: "error", message: "Choose another member's profile." };
    }
    const isCall = input.kind === "audio_call_unlock" || input.kind === "video_call_unlock";
    const [me, owner, roles] = await Promise.all([
      admin.from("profiles").select("premium_paid").eq("id", input.userId).maybeSingle(),
      admin
        .from("profiles")
        .select("whatsapp_unlock_price,audio_call_unlock_price,video_call_unlock_price")
        .eq("id", input.targetUserId)
        .maybeSingle(),
      admin.from("user_roles").select("role").eq("user_id", input.userId),
    ]);
    if (me.error || owner.error || !owner.data)
      return { status: "error", message: "Profile not found." };
    const isAdmin = (roles.data ?? []).some((r) => r["role"] === "admin");
    if (me.data?.["premium_paid"] !== true && !isAdmin) {
      return { status: "error", message: "Pay the joining fee first." };
    }

    if (!isCall) {
      const existing = await admin
        .from("whatsapp_unlocks")
        .select("id")
        .eq("buyer_id", input.userId)
        .eq("owner_id", input.targetUserId)
        .maybeSingle();
      if (existing.data) return { status: "done" };
      amount = Math.round(Number(owner.data["whatsapp_unlock_price"]));
      if (amount <= 0) {
        await admin
          .from("whatsapp_unlocks")
          .insert({ buyer_id: input.userId, owner_id: input.targetUserId });
        return { status: "done" };
      }
    } else {
      const callKind = input.kind === "video_call_unlock" ? "video" : "audio";
      const access = await admin.rpc("has_call_access", {
        _buyer_id: input.userId,
        _owner_id: input.targetUserId,
        _kind: callKind,
      });
      if (access.error) {
        console.error(access.error);
        return { status: "error", message: "Could not start the payment." };
      }
      // An unused credit or a free call needs no new payment. Used credits do not pass this check.
      if (access.data === true) return { status: "done" };
      amount = Math.round(
        Number(
          owner.data[
            input.kind === "video_call_unlock"
              ? "video_call_unlock_price"
              : "audio_call_unlock_price"
          ],
        ),
      );
      if (amount <= 0) return { status: "done" };
    }
  }

  if (!payHeroConnection()) {
    console.error("Payment deployment is missing PayHero credentials.");
    return {
      status: "error",
      message: "M-Pesa is unavailable on this website. Please contact the site owner to finish payment setup.",
    };
  }

  const created = await admin
    .from("payments")
    .insert({
      user_id: input.userId,
      kind: input.kind,
      target_user_id: input.kind === "premium" ? null : input.targetUserId,
      amount,
      phone: input.phone,
    })
    .select("id")
    .single();
  if (created.error) {
    console.error(created.error);
    return { status: "error", message: "Could not start the payment." };
  }
  const paymentId = String(created.data["id"]);

  const res = await payhero("/api/v2/payments", {
    method: "POST",
    body: {
      amount,
      phone_number: input.phone,
      channel_id: channelId,
      provider: "m-pesa",
      external_reference: paymentId,
      callback_url: input.callbackUrl,
    },
  });
  const reference =
    res.ok && typeof res.data["reference"] === "string" ? res.data["reference"] : "";
  if (!res.ok || !reference) {
    await admin.from("payments").update({ status: "failed" }).eq("id", paymentId);
    return {
      status: "error",
      message: "M-Pesa could not send the prompt. Check the number and try again.",
    };
  }
  const checkout = res.data["CheckoutRequestID"];
  await admin
    .from("payments")
    .update({
      provider_reference: reference,
      checkout_request_id: typeof checkout === "string" ? checkout : null,
    })
    .eq("id", paymentId);
  return { status: "started", paymentId };
}

// Asks Pay Hero itself what happened, so a forged confirmation cannot mark a payment as paid.
export async function settlePayment(
  paymentId: string,
  ownerId?: string,
): Promise<"pending" | "success" | "failed" | "not_found"> {
  const admin = getAdminClient();
  const found = await admin
    .from("payments")
    .select("id,user_id,amount,status,provider_reference")
    .eq("id", paymentId)
    .maybeSingle();
  if (found.error || !found.data) return "not_found";
  const payment = found.data;
  if (ownerId && payment["user_id"] !== ownerId) return "not_found";
  if (payment["status"] !== "pending") return payment["status"] as "success" | "failed";
  const reference = payment["provider_reference"];
  if (typeof reference !== "string" || !reference) return "pending";

  const res = await payhero(
    `/api/v2/transaction-status?reference=${encodeURIComponent(reference)}`,
  );
  if (!res.ok) return "pending";
  const status = String(res.data["status"] ?? "").toUpperCase();
  if (status === "SUCCESS") {
    const external = res.data["external_reference"];
    const paid = Number(res.data["amount"]);
    if ((external && external !== paymentId) || !(paid >= Number(payment["amount"]))) {
      console.error(`Pay Hero result does not match payment ${paymentId}`);
      return "pending";
    }
    const mpesaCode = res.data["provider_reference"];
    const done = await admin.rpc("complete_payment", {
      _payment_id: paymentId,
      _provider_reference: typeof mpesaCode === "string" && mpesaCode ? mpesaCode : reference,
    });
    if (done.error) {
      console.error(done.error);
      return "pending";
    }
    return "success";
  }
  if (status === "FAILED") {
    await admin
      .from("payments")
      .update({ status: "failed" })
      .eq("id", paymentId)
      .eq("status", "pending");
    return "failed";
  }
  return "pending";
}
