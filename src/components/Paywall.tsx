import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Lock } from "lucide-react";
import { toast } from "sonner";
import { MpesaPay } from "@/components/MpesaPay";
import { Button } from "@/components/ui/button";
import { formatKsh, settingsQuery } from "@/lib/me";

// Payment panel for the premium-access dialog; browsing cards is free.
export function Paywall() {
  const settings = useQuery(settingsQuery);
  const queryClient = useQueryClient();
  return (
    <div className="mx-auto max-w-md">
      <div className="rounded-2xl bg-card px-6 py-8 text-center">
        <span className="bg-gradient-primary mx-auto flex size-14 items-center justify-center rounded-2xl text-primary-foreground">
          <Lock className="size-6" aria-hidden="true" />
        </span>
        <h1 className="mt-6 text-3xl font-semibold text-foreground">Unlock heartora254</h1>
        <p className="mt-2 text-muted-foreground">
          Browse for free. Pay the one-time joining fee to open profiles, chat and use other member
          features.
        </p>
        <p className="mt-6 font-display text-5xl font-semibold text-primary">
          {settings.data ? formatKsh(settings.data.premium_fee) : "…"}
        </p>
        {settings.isError ? (
          <div role="alert" className="mt-6 text-sm text-destructive">
            We couldn’t load the joining fee.
            <Button
              variant="outline"
              className="mt-3 w-full"
              onClick={() => void settings.refetch()}
            >
              Try again
            </Button>
          </div>
        ) : null}
        {settings.data ? (
          <div className="mt-8">
            <MpesaPay
              kind="premium"
              label="Pay with M-Pesa"
              onPaid={() => {
                toast.success("Welcome to heartora254!");
                void queryClient.invalidateQueries({ queryKey: ["me"] });
                void queryClient.invalidateQueries({ queryKey: ["profiles"] });
              }}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}
