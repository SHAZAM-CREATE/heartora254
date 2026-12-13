import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "./auth-middleware";
import { settlePayment, startPayment } from "./payments.server";
import { normalizeKenyanPhone } from "./phone";

export const payWithMpesa = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator((d) =>
    z
      .object({
        kind: z.enum(["premium", "whatsapp_unlock", "audio_call_unlock", "video_call_unlock"]),
        targetUserId: z.string().uuid().nullable(),
        phone: z.string().max(30),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const phone = normalizeKenyanPhone(data.phone);
    if (!phone) {
      return { status: "error" as const, message: "Enter a valid M-Pesa number, like 0712345678." };
    }
    const { getRequest } = await import("@tanstack/react-start/server");
    const request = getRequest();
    const origin = request.headers.get("origin") ?? new URL(request.url).origin;
    return startPayment({
      userId: context.userId,
      kind: data.kind,
      targetUserId: data.targetUserId,
      phone,
      callbackUrl: `${origin}/api/public/payhero-callback`,
    });
  });

export const checkPayment = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator((d) => z.object({ paymentId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => ({
    status: await settlePayment(data.paymentId, context.userId),
  }));
