import { z } from "zod";

const registrationSchema = z.object({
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
});

export type RegistrationInput = z.infer<typeof registrationSchema>;

const fieldNames: Record<string, string> = {
  name: "Name",
  age: "Age",
  location: "County or country",
  whatsapp: "WhatsApp number",
  email: "Email",
  password: "Password",
  ref: "Invite code",
};

// Return validation failures as data so the global server error page cannot hide their cause.
export function validateRegistration(
  input: unknown,
): { success: true; data: RegistrationInput } | { success: false; message: string } {
  const parsed = registrationSchema.safeParse(input);
  if (parsed.success) return { success: true, data: parsed.data };
  const issue = parsed.error.issues[0];
  const field = typeof issue?.path[0] === "string" ? issue.path[0] : "";
  const label = fieldNames[field] ?? "Registration details";
  return { success: false, message: `${label}: ${issue?.message ?? "Invalid input"}` };
}

// Keep unexpected client-side failures visible instead of replacing them with a generic message.
export function registrationRequestMessage(error: unknown): string {
  if (error instanceof Error && error.message)
    return `Registration request failed: ${error.message}`;
  return `Registration request failed: ${String(error)}`;
}
