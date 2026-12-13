import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Lock } from "lucide-react";
import { toast } from "sonner";
import { MpesaPay } from "@/components/MpesaPay";
import { formatKsh, settingsQuery } from "@/lib/me";

// Shown right after login until the joining fee is paid; profiles stay hidden behind it.
export function Paywall() {
  const settings = useQuery(settingsQuery);
  const queryClient = useQueryClient();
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
        <div className="mt-8">
          <MpesaPay
            kind="premium"
            label="Pay with M-Pesa"
            onPaid={() => {
              toast.success("Welcome to heartora254!");
              void queryClient.invalidateQueries({ queryKey: ["me"] });
            }}
          />
        </div>
      </div>
    </div>
  );
}
