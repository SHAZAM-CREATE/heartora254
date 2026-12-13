import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import type { FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatKsh, meQuery, settingsQuery } from "@/lib/me";
import { supabase } from "@/lib/supabase";
import type { WalletTransaction, Withdrawal } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/wallet")({
  head: () => ({
    meta: [{ title: "Wallet — heartora254" }, { name: "robots", content: "noindex" }],
  }),
  component: WalletPage,
});

const labels: Record<WalletTransaction["type"], string> = {
  whatsapp_unlock: "WhatsApp unlock",
  audio_call_unlock: "Voice call unlock",
  video_call_unlock: "Video call unlock",
  referral: "Referral",
  withdrawal: "Withdrawal",
  withdrawal_refund: "Withdrawal returned",
};

function WalletPage() {
  const me = useQuery(meQuery);
  const myId = me.data?.userId ?? "";
  const settings = useQuery(settingsQuery);
  const queryClient = useQueryClient();

  const wallet = useQuery({
    queryKey: ["wallet", myId],
    enabled: Boolean(myId),
    queryFn: async () => {
      const [tx, wd] = await Promise.all([
        supabase
          .from("wallet_transactions")
          .select("id,type,amount,created_at")
          .eq("user_id", myId)
          .order("created_at", { ascending: false }),
        supabase
          .from("withdrawals")
          .select("id,user_id,amount,phone,status,created_at")
          .eq("user_id", myId)
          .order("created_at", { ascending: false }),
      ]);
      if (tx.error) throw new Error(tx.error.message);
      if (wd.error) throw new Error(wd.error.message);
      const transactions = (tx.data as WalletTransaction[]).map((t) => ({
        ...t,
        amount: Number(t.amount),
      }));
      const sum = (type: WalletTransaction["type"]) =>
        transactions.filter((t) => t.type === type).reduce((a, t) => a + t.amount, 0);
      return {
        transactions,
        withdrawals: wd.data as Withdrawal[],
        balance: transactions.reduce((a, t) => a + t.amount, 0),
        unlocks: sum("whatsapp_unlock"),
        audioCalls: sum("audio_call_unlock"),
        videoCalls: sum("video_call_unlock"),
        referrals: sum("referral"),
      };
    },
  });

  const withdraw = useMutation({
    mutationFn: async (input: { amount: number; phone: string }) => {
      const { error } = await supabase.rpc("request_withdrawal", {
        _amount: input.amount,
        _phone: input.phone,
      });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      toast.success("Withdrawal requested. The admin will review it.");
      void queryClient.invalidateQueries({ queryKey: ["wallet"] });
    },
    onError: (e) => toast.error(e.message),
  });

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    withdraw.mutate({ amount: Number(f.get("amount")), phone: String(f.get("phone") ?? "") });
    e.currentTarget.reset();
  }

  const min = settings.data?.min_withdrawal;

  return (
    <div className="mx-auto max-w-4xl px-5 py-10">
      <h1 className="text-4xl font-semibold text-foreground">Wallet</h1>
      {wallet.isPending ? (
        <p className="mt-8 text-muted-foreground">Loading your wallet…</p>
      ) : wallet.isError ? (
        <p role="alert" className="mt-8 text-destructive">
          {wallet.error.message}
        </p>
      ) : (
        <>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="bg-gradient-primary shadow-elegant rounded-3xl p-6 text-primary-foreground">
              <p className="text-sm opacity-90">Available to withdraw</p>
              <p className="mt-2 font-display text-3xl font-semibold">
                {formatKsh(wallet.data.balance)}
              </p>
            </div>
            <div className="rounded-3xl border border-border bg-card p-6">
              <p className="text-sm text-muted-foreground">WhatsApp unlock earnings</p>
              <p className="mt-2 font-display text-3xl font-semibold text-foreground">
                {formatKsh(wallet.data.unlocks)}
              </p>
            </div>
            <div className="rounded-3xl border border-border bg-card p-6">
              <p className="text-sm text-muted-foreground">Voice call earnings</p>
              <p className="mt-2 font-display text-3xl font-semibold text-foreground">
                {formatKsh(wallet.data.audioCalls)}
              </p>
            </div>
            <div className="rounded-3xl border border-border bg-card p-6">
              <p className="text-sm text-muted-foreground">Video call earnings</p>
              <p className="mt-2 font-display text-3xl font-semibold text-foreground">
                {formatKsh(wallet.data.videoCalls)}
              </p>
            </div>
            <div className="rounded-3xl border border-border bg-card p-6">
              <p className="text-sm text-muted-foreground">Referral earnings</p>
              <p className="mt-2 font-display text-3xl font-semibold text-foreground">
                {formatKsh(wallet.data.referrals)}
              </p>
            </div>
          </div>

          <form onSubmit={onSubmit} className="mt-8 rounded-3xl border border-border bg-card p-6">
            <h2 className="text-xl font-semibold text-foreground">Withdraw</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Minimum withdrawal is {min === undefined ? "…" : formatKsh(min)}.
            </p>
            <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
              <div className="space-y-2">
                <Label htmlFor="amount">Amount (KSh)</Label>
                <Input id="amount" name="amount" type="number" min={min ?? 1} step="1" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">M-Pesa number</Label>
                <Input id="phone" name="phone" type="tel" maxLength={20} required />
              </div>
              <Button type="submit" disabled={withdraw.isPending}>
                Request withdrawal
              </Button>
            </div>
          </form>

          {wallet.data.withdrawals.length > 0 ? (
            <section className="mt-8">
              <h2 className="text-xl font-semibold text-foreground">Withdrawals</h2>
              <ul className="mt-3 divide-y divide-border rounded-3xl border border-border bg-card">
                {wallet.data.withdrawals.map((w) => (
                  <li key={w.id} className="flex items-center justify-between gap-4 p-4 text-sm">
                    <span className="text-foreground">
                      {formatKsh(w.amount)} to {w.phone}
                    </span>
                    <span className="shrink-0 rounded-full bg-secondary px-3 py-1 text-secondary-foreground capitalize">
                      {w.status}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section className="mt-8">
            <h2 className="text-xl font-semibold text-foreground">History</h2>
            {wallet.data.transactions.length === 0 ? (
              <p className="mt-3 text-muted-foreground">
                No earnings yet. Share your invite link or set your WhatsApp and call unlock prices
                on the Profile page.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-border rounded-3xl border border-border bg-card">
                {wallet.data.transactions.map((t) => (
                  <li key={t.id} className="flex items-center justify-between gap-4 p-4 text-sm">
                    <span className="text-foreground">
                      {labels[t.type]}
                      <span className="ml-2 text-muted-foreground">
                        {new Date(t.created_at).toLocaleDateString()}
                      </span>
                    </span>
                    <span
                      className={
                        t.amount < 0 ? "text-destructive" : "font-semibold text-foreground"
                      }
                    >
                      {t.amount < 0 ? "−" : "+"}
                      {formatKsh(Math.abs(t.amount))}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
