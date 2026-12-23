import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { AuthShell } from "@/components/AuthShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/PasswordInput";
import { Label } from "@/components/ui/label";
import { registerMember } from "@/lib/account.functions";
import { PROFILE_PHOTO_REQUIREMENT, REGISTRATION_ERROR_MESSAGE } from "@/lib/registration";
import { supabase } from "@/lib/supabase";

export const Route = createFileRoute("/register")({
  validateSearch: (s: Record<string, unknown>): { ref?: string } => {
    const r = s["ref"];
    return typeof r === "string" && /^[A-Za-z0-9]{4,16}$/.test(r) ? { ref: r } : {};
  },
  head: () => ({
    meta: [
      { title: "Create your account — heartora254" },
      { name: "description", content: "Join heartora254 and start meeting real people near you." },
      { property: "og:title", content: "Create your account — heartora254" },
      {
        property: "og:description",
        content: "Join heartora254 and start meeting real people near you.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: RegisterPage,
});

function RegisterPage() {
  const { ref } = Route.useSearch();
  const register = useServerFn(registerMember);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const get = (k: string) => String(f.get(k) ?? "").trim();
    const photo = f.get("photo");
    if (!(photo instanceof File) || photo.size === 0) {
      setError(PROFILE_PHOTO_REQUIREMENT);
      return;
    }
    const age = Number(get("age"));
    if (!Number.isInteger(age) || age < 18) {
      setError("You must be 18 or older to join.");
      return;
    }
    setBusy(true);
    setError("");
    const email = get("email");
    const password = String(f.get("password") ?? "");
    if (ref) f.set("ref", ref);
    try {
      const made = await register({ data: f });
      if (!made.ok) {
        setBusy(false);
        setError(made.message);
        return;
      }
    } catch (error) {
      console.error("Registration request failed", error);
      setBusy(false);
      setError(REGISTRATION_ERROR_MESSAGE);
      return;
    }
    // No email confirmation: the new member is logged in straight away.
    const { error: err } = await supabase.auth.signInWithPassword({ email, password });
    if (err) {
      setBusy(false);
      setError("Your account is ready. Please log in.");
      return;
    }
    window.location.assign("/browse");
  }

  return (
    <AuthShell title="Create your account" intro="It takes a minute. Your match may be waiting.">
      <form className="space-y-4" onSubmit={onSubmit}>
        <div className="space-y-2">
          <Label htmlFor="photo">Profile picture (required)</Label>
          <Input
            id="photo"
            name="photo"
            type="file"
            accept="image/*"
            aria-describedby="photo-hint"
            required
          />
          <p id="photo-hint" className="text-sm text-muted-foreground">
            Required — choose a JPG, PNG or another image, up to 5 MB.
          </p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="name">Name</Label>
          <Input id="name" name="name" autoComplete="name" maxLength={60} required />
        </div>
        <div className="grid grid-cols-[6rem_minmax(0,1fr)] gap-3">
          <div className="space-y-2">
            <Label htmlFor="age">Age</Label>
            <Input id="age" name="age" type="number" min={18} max={120} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="location">County or country</Label>
            <Input id="location" name="location" maxLength={60} required />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="whatsapp">WhatsApp number</Label>
          <Input
            id="whatsapp"
            name="whatsapp"
            type="tel"
            autoComplete="tel"
            maxLength={20}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input id="email" name="email" type="email" autoComplete="email" required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <PasswordInput
            id="password"
            name="password"
            autoComplete="new-password"
            minLength={8}
            maxLength={72}
            required
          />
        </div>
        {ref ? (
          <p className="rounded-xl bg-secondary px-4 py-2 text-sm text-secondary-foreground">
            You were invited with code {ref.toUpperCase()}.
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
        <Button type="submit" size="lg" className="w-full" disabled={busy}>
          {busy ? "Uploading photo & creating account…" : "Create account"}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Already a member?{" "}
        <Link to="/login" className="font-medium text-primary underline-offset-4 hover:underline">
          Log in
        </Link>
      </p>
    </AuthShell>
  );
}
