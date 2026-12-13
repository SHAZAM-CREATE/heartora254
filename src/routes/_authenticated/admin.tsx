import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import type { FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { deleteMember, setMemberPremium } from "@/lib/admin.functions";
import { formatKsh, meQuery, settingsQuery } from "@/lib/me";
import { supabase } from "@/lib/supabase";
import type { Payment, Withdrawal } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [{ title: "Admin — heartora254" }, { name: "robots", content: "noindex" }],
  }),
  component: AdminPage,
});

type Member = { id: string; name: string; location: string; premium_paid: boolean };

function AdminPage() {
  const me = useQuery(meQuery);
  if (!me.data) return null;
  if (!me.data.isAdmin) {
    return (
      <p className="px-5 py-16 text-center text-muted-foreground">
        This page is for the admin only.
      </p>
    );
  }
  return <Dashboard adminId={me.data.userId} />;
}

function Dashboard({ adminId }: { adminId: string }) {
  const queryClient = useQueryClient();
  const settings = useQuery(settingsQuery);
  const removeMember = useServerFn(deleteMember);
  const changePremium = useServerFn(setMemberPremium);

  const admin = useQuery({
    queryKey: ["admin"],
    queryFn: async () => {
      const [stats, members, withdrawals, payments] = await Promise.all([
        supabase.rpc("admin_stats"),
        supabase
          .from("profiles")
          .select("id,name,location,premium_paid")
          .neq("id", adminId)
          .order("created_at", { ascending: false }),
        supabase
          .from("withdrawals")
          .select("id,user_id,amount,phone,status,created_at")
          .eq("status", "pending")
          .order("created_at", { ascending: true }),
        supabase
          .from("payments")
          .select("id,user_id,kind,amount,phone,status,created_at")
          .order("created_at", { ascending: false })
          .limit(50),
      ]);
      for (const r of [stats, members, withdrawals, payments]) {
        if (r.error) throw new Error(r.error.message);
      }
      const row = (stats.data as { total_users: number; total_revenue: number }[] | null)?.[0];
      return {
        totalUsers: Number(row?.total_users ?? 0),
        totalRevenue: Number(row?.total_revenue ?? 0),
        members: (members.data ?? []) as Member[],
        withdrawals: (withdrawals.data ?? []) as Withdrawal[],
        payments: (payments.data ?? []) as Payment[],
      };
    },
  });
  const refresh = () => void queryClient.invalidateQueries({ queryKey: ["admin"] });

  const saveSettings = useMutation({
    mutationFn: async (input: { premium_fee: number; min_withdrawal: number }) => {
      if (![input.premium_fee, input.min_withdrawal].every((n) => Number.isFinite(n) && n >= 0)) {
        throw new Error("Enter valid amounts");
      }
      const { error } = await supabase
        .from("settings")
        .update({ ...input, updated_at: new Date().toISOString() })
        .eq("id", true);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      toast.success("Amounts saved");
      void queryClient.invalidateQueries({ queryKey: ["settings"] });
    },
    onError: (e) => toast.error(e.message),
  });

  const review = useMutation({
    mutationFn: async (input: { id: string; approve: boolean }) => {
      const { error } = await supabase.rpc("review_withdrawal", {
        _withdrawal_id: input.id,
        _approve: input.approve,
      });
      if (error) throw new Error(error.message);
    },
    onSuccess: (_d, v) => {
      toast.success(v.approve ? "Payment approved" : "Payment rejected and returned to the wallet");
      refresh();
    },
    onError: (e) => toast.error(e.message),
  });

  const premium = useMutation({
    mutationFn: (input: { userId: string; premiumPaid: boolean }) => changePremium({ data: input }),
    onSuccess: (_d, input) => {
      toast.success(input.premiumPaid ? "Member is now premium" : "Premium revoked");
      refresh();
      void queryClient.invalidateQueries({ queryKey: ["profiles"] });
    },
    onError: (e) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: (userId: string) => removeMember({ data: { userId } }),
    onSuccess: () => {
      toast.success("Profile deleted");
      refresh();
      void queryClient.invalidateQueries({ queryKey: ["profiles"] });
    },
    onError: (e) => toast.error(e.message),
  });

  function onSettings(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    saveSettings.mutate({
      premium_fee: Number(f.get("premium_fee")),
      min_withdrawal: Number(f.get("min_withdrawal")),
    });
  }

  const names = new Map(admin.data?.members.map((m) => [m.id, m.name || "Member"]) ?? []);

  return (
    <div className="mx-auto max-w-5xl px-5 py-10">
      <h1 className="text-4xl font-semibold text-foreground">Admin dashboard</h1>
      {admin.isPending ? (
        <p className="mt-8 text-muted-foreground">Loading…</p>
      ) : admin.isError ? (
        <p role="alert" className="mt-8 text-destructive">
          {admin.error.message}
        </p>
      ) : (
        <>
          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            <div className="rounded-3xl border border-border bg-card p-6">
              <p className="text-sm text-muted-foreground">Total users</p>
              <p className="mt-2 font-display text-4xl font-semibold text-foreground">
                {admin.data.totalUsers}
              </p>
            </div>
            <div className="bg-gradient-primary shadow-elegant rounded-3xl p-6 text-primary-foreground">
              <p className="text-sm opacity-90">Total revenue</p>
              <p className="mt-2 font-display text-4xl font-semibold">
                {formatKsh(admin.data.totalRevenue)}
              </p>
            </div>
          </div>

          {settings.data ? (
            <form
              onSubmit={onSettings}
              className="mt-8 rounded-3xl border border-border bg-card p-6"
            >
              <h2 className="text-xl font-semibold text-foreground">Amounts</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                <div className="space-y-2">
                  <Label htmlFor="premium_fee">Joining fee (KSh)</Label>
                  <Input
                    id="premium_fee"
                    name="premium_fee"
                    type="number"
                    min={0}
                    step="1"
                    defaultValue={settings.data.premium_fee}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="min_withdrawal">Minimum withdrawal (KSh)</Label>
                  <Input
                    id="min_withdrawal"
                    name="min_withdrawal"
                    type="number"
                    min={0}
                    step="1"
                    defaultValue={settings.data.min_withdrawal}
                    required
                  />
                </div>
                <Button type="submit" disabled={saveSettings.isPending}>
                  Save amounts
                </Button>
              </div>
            </form>
          ) : null}

          <section className="mt-8">
            <h2 className="text-xl font-semibold text-foreground">
              Withdrawals waiting for approval
            </h2>
            {admin.data.withdrawals.length === 0 ? (
              <p className="mt-3 text-muted-foreground">Nothing to approve.</p>
            ) : (
              <ul className="mt-3 divide-y divide-border rounded-3xl border border-border bg-card">
                {admin.data.withdrawals.map((w) => (
                  <li
                    key={w.id}
                    className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm"
                  >
                    <span className="min-w-0 text-foreground">
                      <strong>{names.get(w.user_id) ?? "Member"}</strong> · {formatKsh(w.amount)} to{" "}
                      {w.phone}
                    </span>
                    <span className="flex shrink-0 gap-2">
                      <Button
                        size="sm"
                        disabled={review.isPending}
                        onClick={() => review.mutate({ id: w.id, approve: true })}
                      >
                        Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={review.isPending}
                        onClick={() => review.mutate({ id: w.id, approve: false })}
                      >
                        Reject
                      </Button>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="mt-8">
            <h2 className="text-xl font-semibold text-foreground">Members</h2>
            {admin.data.members.length === 0 ? (
              <p className="mt-3 text-muted-foreground">No members yet.</p>
            ) : (
              <ul className="mt-3 divide-y divide-border rounded-3xl border border-border bg-card">
                {admin.data.members.map((m) => (
                  <li
                    key={m.id}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4 text-sm"
                  >
                    <span className="min-w-0 truncate text-foreground">
                      <strong>{m.name || "Member"}</strong>
                      <span className="ml-2 text-muted-foreground">
                        {m.location} · {m.premium_paid ? "Paid" : "Not paid"}
                      </span>
                    </span>
                    <span className="flex flex-wrap justify-end gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={premium.isPending || remove.isPending}
                        onClick={() =>
                          premium.mutate({ userId: m.id, premiumPaid: !m.premium_paid })
                        }
                      >
                        {m.premium_paid ? "Revoke premium" : "Make premium"}
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        disabled={remove.isPending || premium.isPending}
                        onClick={() => {
                          if (
                            window.confirm(`Delete ${m.name || "this member"}'s profile for good?`)
                          ) {
                            remove.mutate(m.id);
                          }
                        }}
                      >
                        Delete
                      </Button>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="mt-8">
            <h2 className="text-xl font-semibold text-foreground">Recent payments</h2>
            {admin.data.payments.length === 0 ? (
              <p className="mt-3 text-muted-foreground">No payments yet.</p>
            ) : (
              <ul className="mt-3 divide-y divide-border rounded-3xl border border-border bg-card">
                {admin.data.payments.map((p) => (
                  <li
                    key={p.id}
                    className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm"
                  >
                    <span className="text-foreground">
                      {names.get(p.user_id) ?? "Member"} ·{" "}
                      {p.kind === "premium"
                        ? "Joining fee"
                        : p.kind === "whatsapp_unlock"
                          ? "WhatsApp unlock"
                          : p.kind === "audio_call_unlock"
                            ? "Voice call unlock"
                            : "Video call unlock"}{" "}
                      · {formatKsh(p.amount)}
                    </span>
                    <span className="rounded-full bg-secondary px-3 py-1 text-secondary-foreground capitalize">
                      {p.status}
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
