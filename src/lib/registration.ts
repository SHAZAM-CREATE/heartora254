import { z } from "zod";

export const REGISTRATION_ERROR_MESSAGE = "Could not create your account. Please try again.";
export const PROFILE_PHOTO_REQUIREMENT = "Choose an image file up to 5 MB";

function isValidProfilePhoto(value: unknown): value is File {
  return (
    typeof File !== "undefined" &&
    value instanceof File &&
    value.size > 0 &&
    value.size <= 5 * 1024 * 1024 &&
    value.type.startsWith("image/")
  );
}

const registrationSchema = z.object({
  name: z.string().trim().min(1).max(60),
  age: z.number().int().min(18).max(120),
  location: z.string().trim().min(1).max(60),
  whatsapp: z.string().trim().min(5).max(20),
  email: z.string().trim().toLowerCase().email().max(255),
  password: z.string().min(8).max(72),
  photo: z.custom<File>(isValidProfilePhoto, PROFILE_PHOTO_REQUIREMENT),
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
  photo: "Profile picture",
  ref: "Invite code",
};

// Return validation failures as data so the global server error page cannot hide their cause.
export function validateRegistration(
  input: unknown,
): { success: true; data: RegistrationInput } | { success: false; message: string } {
  const values =
    input instanceof FormData
      ? {
          name: String(input.get("name") ?? ""),
          age: Number(String(input.get("age") ?? "")),
          location: String(input.get("location") ?? ""),
          whatsapp: String(input.get("whatsapp") ?? ""),
          email: String(input.get("email") ?? ""),
          password: String(input.get("password") ?? ""),
          photo: input.get("photo"),
          ...(input.get("ref") ? { ref: String(input.get("ref")) } : {}),
        }
      : input;
  const parsed = registrationSchema.safeParse(values);
  if (parsed.success) return { success: true, data: parsed.data };
  const issue = parsed.error.issues[0];
  const field = typeof issue?.path[0] === "string" ? issue.path[0] : "";
  const label = fieldNames[field] ?? "Registration details";
  return { success: false, message: `${label}: ${issue?.message ?? "Invalid input"}` };
}
