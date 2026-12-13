import { useQuery } from "@tanstack/react-query";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatKsh, settingsQuery } from "@/lib/me";

// Shown right after login until the joining fee is paid; profiles stay hidden behind it.
export function Paywall() {
  const settings = useQuery(settingsQuery);
  return (
    <div className="mx-auto max-w-md px-5 py-16">
      <div className="shadow-elegant rounded-3xl border border-border bg-card p-8 text-center">
        <span className="bg-gradient-primary mx-auto flex size-14 items-center justify-center rounded-2xl text-primary-foreground">
          <Lock className="size-6" aria-hidden="true" />
        </span>
        <h1 className="mt-6 text-3xl font-semibold text-foreground">Unlock heartora254</h1>
        <p className="mt-2 text-muted-foreground">
          Pay the one-time joining fee to see profiles, chat and call.
        </p>
        <p className="mt-6 font-display text-5xl font-semibold text-primary">
          {settings.data ? formatKsh(settings.data.premium_fee) : "…"}
        </p>
        <form className="mt-8 space-y-4 text-left" onSubmit={(e) => e.preventDefault()}>
          <div className="space-y-2">
            <Label htmlFor="mpesa-phone">M-Pesa phone number</Label>
            <Input id="mpesa-phone" type="tel" placeholder="07XX XXX XXX" required />
          </div>
          <Button type="submit" size="lg" className="w-full" disabled>
            Pay with M-Pesa
          </Button>
          <p role="status" className="rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground">
            M-Pesa payments are being connected. You will be able to pay here soon.
          </p>
        </form>
      </div>
    </div>
  );
}
