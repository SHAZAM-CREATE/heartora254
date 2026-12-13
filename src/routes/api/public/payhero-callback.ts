import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { settlePayment } from "@/lib/payments.server";

// Pay Hero calls this when an M-Pesa prompt finishes. The body is not signed, so it is used
// only as a hint: settlePayment asks Pay Hero for the real result before anything is credited.
const Body = z.object({ response: z.object({ ExternalReference: z.string().uuid() }) });

export const Route = createFileRoute("/api/public/payhero-callback")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const parsed = Body.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return new Response("ignored", { status: 400 });
        try {
          await settlePayment(parsed.data.response.ExternalReference);
        } catch (error) {
          console.error(error);
          return new Response("error", { status: 500 });
        }
        return new Response("ok");
      },
    },
  },
});
