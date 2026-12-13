import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { AuthShell } from "@/components/AuthShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { registerMember } from "@/lib/account.functions";
import { uploadProfilePhoto } from "@/lib/avatar";
import { registrationRequestMessage } from "@/lib/registration";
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
  const [accountCreated, setAccountCreated] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (accountCreated) {
      window.location.assign("/browse");
      return;
    }
    const f = new FormData(e.currentTarget);
    const get = (k: string) => String(f.get(k) ?? "").trim();
    const age = Number(get("age"));
    if (!Number.isInteger(age) || age < 18) {
      setError("You must be 18 or older to join.");
      return;
    }
    setBusy(true);
    setError("");
    const email = get("email");
    const password = String(f.get("password") ?? "");
    const photo = f.get("photo");
    try {
      const made = await register({
        data: {
          name: get("name"),
          age,
          location: get("location"),
          whatsapp: get("whatsapp"),
          email,
          password,
          ...(ref ? { ref } : {}),
        },
      });
      if (!made.ok) {
        setBusy(false);
        setError(made.message);
        return;
      }
    } catch (error) {
      console.error("Registration request failed", error);
      setBusy(false);
      setError(registrationRequestMessage(error));
      return;
    }
    // No email confirmation: the new member is logged in straight away.
    const { data: auth, error: err } = await supabase.auth.signInWithPassword({ email, password });
    if (err) {
      setBusy(false);
      setError("Your account is ready. Please log in.");
      return;
    }
    if (photo instanceof File && photo.size > 0 && auth.user) {
      try {
        const avatarUrl = await uploadProfilePhoto(photo, auth.user.id);
        const { error: photoError } = await supabase
          .from("profiles")
          .update({ avatar_url: avatarUrl })
          .eq("id", auth.user.id);
        if (photoError) throw new Error(photoError.message);
      } catch {
        setBusy(false);
        setAccountCreated(true);
        setError(
          "Your account is ready, but the photo could not be uploaded. Continue, then add it from My profile.",
        );
        return;
      }
    }
    window.location.assign("/browse");
  }

  return (
    <AuthShell title="Create your account" intro="It takes a minute. Your match may be waiting.">
      <form className="space-y-4" onSubmit={onSubmit}>
        <div className="space-y-2">
          <Label htmlFor="photo">Profile picture (optional)</Label>
          <Input id="photo" name="photo" type="file" accept="image/*" />
          <p className="text-sm text-muted-foreground">JPG, PNG or another image, up to 5 MB.</p>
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
          <Input
            id="password"
            name="password"
            type="password"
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
        {accountCreated ? (
          <Button
            type="button"
            size="lg"
            className="w-full"
            onClick={() => window.location.assign("/browse")}
          >
            Continue to my account
          </Button>
        ) : (
          <Button type="submit" size="lg" className="w-full" disabled={busy}>
            {busy ? "Creating account…" : "Create account"}
          </Button>
        )}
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
