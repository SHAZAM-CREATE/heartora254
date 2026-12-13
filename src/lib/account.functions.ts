import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { createMember, sendPasswordReset } from "./account.server";
import { validateRegistration } from "./registration";
import { resetLinkOrigin } from "./reset-link";

export const registerMember = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => d)
  .handler(async ({ data }) => {
    const validated = validateRegistration(data);
    if (!validated.success) return { ok: false as const, message: validated.message };
    const { ref, ...rest } = validated.data;
    try {
      return await createMember(ref ? { ...rest, ref } : rest);
    } catch (error) {
      console.error("Account creation threw an unexpected error", error);
      return {
        ok: false as const,
        message: `Account creation failed: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  });

export const requestPasswordReset = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z.object({ email: z.string().trim().toLowerCase().email().max(255) }).parse(d),
  )
  .handler(async ({ data }) => {
    const { getRequest } = await import("@tanstack/react-start/server");
    const request = getRequest();
    await sendPasswordReset(
      data.email,
      resetLinkOrigin(request.url, request.headers.get("origin")),
    );
    return { ok: true as const };
  });
