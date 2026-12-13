import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { AuthShell } from "@/components/AuthShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { requestPasswordReset } from "@/lib/account.functions";

export const Route = createFileRoute("/forgot-password")({
  head: () => ({
    meta: [
      { title: "Forgot your password — heartora254" },
      { name: "description", content: "Get a link by email to choose a new heartora254 password." },
      { property: "og:title", content: "Forgot your password — heartora254" },
      {
        property: "og:description",
        content: "Get a link by email to choose a new heartora254 password.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ForgotPasswordPage,
});

function ForgotPasswordPage() {
  const send = useServerFn(requestPasswordReset);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sentTo, setSentTo] = useState("");

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email") ?? "").trim();
    setBusy(true);
    setError("");
    try {
      await send({ data: { email } });
      setSentTo(email);
    } catch {
      setError("We could not send the email. Check the address and try again.");
    }
    setBusy(false);
  }

  if (sentTo) {
    return (
      <AuthShell title="Check your email" intro={`If ${sentTo} has an account, a reset link is on its way.`}>
        <p className="text-sm text-muted-foreground">
          Open the link in that email to choose a new password. It can take a minute to arrive.
        </p>
        <Button asChild size="lg" className="mt-6 w-full">
          <Link to="/login">Back to login</Link>
        </Button>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Forgot your password?" intro="Enter your email and we will send you a reset link.">
      <form className="space-y-5" onSubmit={onSubmit}>
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input id="email" name="email" type="email" autoComplete="email" required />
        </div>
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
        <Button type="submit" size="lg" className="w-full" disabled={busy}>
          {busy ? "Sending…" : "Send reset link"}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Remembered it?{" "}
        <Link to="/login" className="font-medium text-primary underline-offset-4 hover:underline">
          Log in
        </Link>
      </p>
    </AuthShell>
  );
}
