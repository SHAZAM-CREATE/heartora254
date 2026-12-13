import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { AuthShell } from "@/components/AuthShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sentTo, setSentTo] = useState("");

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const get = (k: string) => String(f.get(k) ?? "").trim();
    const age = Number(get("age"));
    if (!Number.isInteger(age) || age < 18) {
      setError("You must be 18 or older to join.");
      return;
    }
    setBusy(true);
    setError("");
    const { data, error: err } = await supabase.auth.signUp({
      email: get("email"),
      password: String(f.get("password") ?? ""),
      options: {
        emailRedirectTo: `${window.location.origin}/login`,
        data: {
          name: get("name"),
          age: String(age),
          location: get("location"),
          whatsapp_number: get("whatsapp"),
          contact_number: get("whatsapp"),
          ...(ref ? { ref } : {}),
        },
      },
    });
    setBusy(false);
    if (err) {
      setError(err.message);
      return;
    }
    if (data.session) {
      window.location.assign("/browse");
      return;
    }
    setSentTo(get("email"));
  }

  if (sentTo) {
    return (
      <AuthShell title="Check your email" intro={`We sent a confirmation link to ${sentTo}.`}>
        <p className="text-sm text-muted-foreground">
          Open the link in that email to confirm your account, then log in.
        </p>
        <Button asChild size="lg" className="mt-6 w-full">
          <Link to="/login">Go to login</Link>
        </Button>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Create your account" intro="It takes a minute. Your match may be waiting.">
      <form className="space-y-4" onSubmit={onSubmit}>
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
          <Input id="whatsapp" name="whatsapp" type="tel" autoComplete="tel" maxLength={20} required />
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
          {busy ? "Creating account…" : "Create account"}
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
