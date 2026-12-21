import { getAdminClient } from "./admin.server";
import { buildResetLink } from "./reset-link";
import { REGISTRATION_ERROR_MESSAGE } from "./registration";

const RESEND_URL = "https://connector-gateway.lovable.dev/resend/emails";
// The sender must be on a domain verified in the linked Resend account; replies go to the owner's inbox.
const SENDER = "heartora254 <noreply@comradestore.co.ke>";
const REPLY_TO = "josephkinyua1235@gmail.com";

export type NewMember = {
  name: string;
  age: number;
  location: string;
  whatsapp: string;
  email: string;
  password: string;
  photo: File;
  ref?: string;
};

// Creates the account already confirmed, so new members can log in without an email link.
export async function createMember(
  input: NewMember,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const admin = getAdminClient();
  const ext = (input.photo.name.split(".").pop() ?? "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
  const photoPath = `registrations/${crypto.randomUUID()}/avatar.${ext || "jpg"}`;
  const { error: uploadError } = await admin.storage
    .from("avatars")
    .upload(photoPath, input.photo, {
      contentType: input.photo.type,
    });
  if (uploadError) {
    console.error(`Profile photo upload failed: ${uploadError.message}`);
    return {
      ok: false,
      message: "Could not upload your profile picture. Please try another image.",
    };
  }
  const avatarUrl = admin.storage.from("avatars").getPublicUrl(photoPath).data.publicUrl;
  const { data, error } = await admin.auth.admin.createUser({
    email: input.email,
    password: input.password,
    email_confirm: true,
    user_metadata: {
      name: input.name,
      age: String(input.age),
      location: input.location,
      whatsapp_number: input.whatsapp,
      contact_number: input.whatsapp,
      avatar_url: avatarUrl,
      ...(input.ref ? { ref: input.ref } : {}),
    },
  });
  if (error) {
    await admin.storage.from("avatars").remove([photoPath]);
    if (/already (been )?registered|already exists/i.test(error.message)) {
      return { ok: false, message: "An account with this email already exists. Log in instead." };
    }
    console.error(`Sign-up failed: ${error.message}`);
    return { ok: false, message: REGISTRATION_ERROR_MESSAGE };
  }

  const { error: profileError } = await admin
    .from("profiles")
    .update({ avatar_url: avatarUrl })
    .eq("id", data.user.id);
  if (profileError) {
    console.error(`Profile photo could not be attached: ${profileError.message}`);
    await Promise.all([
      admin.auth.admin.deleteUser(data.user.id),
      admin.storage.from("avatars").remove([photoPath]),
    ]);
    return { ok: false, message: REGISTRATION_ERROR_MESSAGE };
  }
  return { ok: true };
}

// Emails a one-time reset link through Resend. Says nothing about whether the email has an account.
export async function sendPasswordReset(email: string, origin: string): Promise<void> {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const resendKey = process.env["RESEND_API_KEY"];
  if (!lovableKey || !resendKey) {
    console.error("Resend is not connected");
    return;
  }
  const admin = getAdminClient();
  const { data, error } = await admin.auth.admin.generateLink({
    type: "recovery",
    email,
    options: { redirectTo: new URL("/reset-password", origin).href },
  });
  const tokenHash = data?.properties?.hashed_token;
  if (error || !tokenHash) return; // no such account
  const link = buildResetLink(origin, tokenHash);
  const response = await fetch(RESEND_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${lovableKey}`,
      "X-Connection-Api-Key": resendKey,
    },
    body: JSON.stringify({
      from: SENDER,
      to: [email],
      reply_to: REPLY_TO,
      subject: "Reset your heartora254 password",
      text: `Someone asked to reset the password for your heartora254 account.\n\nChoose a new password here:\n${link}\n\nThe link works once and expires soon. If this was not you, ignore this email.`,
      html: `<div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#2b1b22">
<h1 style="font-size:22px;margin:0 0 12px">Reset your password</h1>
<p style="font-size:15px;line-height:1.5">Someone asked to reset the password for your heartora254 account. Use the button below to choose a new one.</p>
<p style="margin:24px 0"><a href="${link}" style="background:#b3123f;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:999px;font-size:15px;display:inline-block">Choose a new password</a></p>
<p style="font-size:13px;line-height:1.5;color:#6b5a60">The link works once and expires soon. If this was not you, ignore this email and your password stays the same.</p>
</div>`,
    }),
  });
  if (!response.ok) {
    console.error(`Resend request failed [${response.status}]: ${await response.text()}`);
  }
}
