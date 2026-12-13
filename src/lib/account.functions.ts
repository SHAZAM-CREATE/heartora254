import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { createMember, sendPasswordReset } from "./account.server";
import { resetLinkOrigin } from "./reset-link";

export const registerMember = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        name: z.string().trim().min(1).max(60),
        age: z.number().int().min(18).max(120),
        location: z.string().trim().min(1).max(60),
        whatsapp: z.string().trim().min(5).max(20),
        email: z.string().trim().toLowerCase().email().max(255),
        password: z.string().min(8).max(72),
        ref: z
          .string()
          .regex(/^[A-Za-z0-9]{4,16}$/)
          .optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { ref, ...rest } = data;
    return createMember(ref ? { ...rest, ref } : rest);
  });

export const requestPasswordReset = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ email: z.string().trim().toLowerCase().email().max(255) }).parse(d))
  .handler(async ({ data }) => {
    const { getRequest } = await import("@tanstack/react-start/server");
    const request = getRequest();
    await sendPasswordReset(data.email, resetLinkOrigin(request.url, request.headers.get("origin")));
    return { ok: true as const };
  });
