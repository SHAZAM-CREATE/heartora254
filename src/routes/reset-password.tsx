import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { AuthShell } from "@/components/AuthShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/lib/supabase";

export const Route = createFileRoute("/reset-password")({
  validateSearch: (s: Record<string, unknown>): { token_hash?: string } => {
    const t = s["token_hash"];
    return typeof t === "string" && t.length > 0 && t.length < 300 ? { token_hash: t } : {};
  },
  head: () => ({
    meta: [
      { title: "Choose a new password — heartora254" },
      { name: "description", content: "Set a new password for your heartora254 account." },
      { property: "og:title", content: "Choose a new password — heartora254" },
      { property: "og:description", content: "Set a new password for your heartora254 account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const { token_hash: tokenHash } = Route.useSearch();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [verified, setVerified] = useState(false);

  if (!tokenHash) {
    return (
      <AuthShell title="This link is not valid" intro="Ask for a new password reset link and try again.">
        <Button asChild size="lg" className="w-full">
          <Link to="/forgot-password">Send a new link</Link>
        </Button>
      </AuthShell>
    );
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const password = String(f.get("password") ?? "");
    if (password !== String(f.get("confirm") ?? "")) {
      setError("The two passwords do not match.");
      return;
    }
    setBusy(true);
    setError("");
    // The link's one-time token is used only when the member submits, so email scanners cannot spend it.
    if (!verified && tokenHash) {
      const { error: linkErr } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: "recovery" });
      if (linkErr) {
        setBusy(false);
        setError("This reset link has expired or was already used. Ask for a new one.");
        return;
      }
      setVerified(true);
    }
    const { error: err } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (err) {
      setError(err.message);
      return;
    }
    await navigate({ to: "/browse" });
  }

  return (
    <AuthShell title="Choose a new password" intro="Pick something you have not used before.">
      <form className="space-y-5" onSubmit={onSubmit}>
        <div className="space-y-2">
          <Label htmlFor="password">New password</Label>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="confirm">Repeat new password</Label>
          <Input
            id="confirm"
            name="confirm"
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
          />
        </div>
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}{" "}
            <Link to="/forgot-password" className="font-medium underline underline-offset-4">
              Send a new link
            </Link>
          </p>
        ) : null}
        <Button type="submit" size="lg" className="w-full" disabled={busy}>
          {busy ? "Saving…" : "Save new password"}
        </Button>
      </form>
    </AuthShell>
  );
}
