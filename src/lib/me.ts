import { queryOptions } from "@tanstack/react-query";
import { supabase } from "./supabase";
import type { Profile, Settings } from "./types";

export type Me = { userId: string; email: string; profile: Profile; isAdmin: boolean };

export const meQuery = queryOptions({
  queryKey: ["me"],
  queryFn: async (): Promise<Me> => {
    const { data: auth } = await supabase.auth.getUser();
    const user = auth.user;
    if (!user) throw new Error("You are signed out. Please log in again.");
    const [profile, roles] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
      supabase.from("user_roles").select("role").eq("user_id", user.id),
    ]);
    if (profile.error) throw new Error(profile.error.message);
    if (!profile.data) throw new Error("Your profile could not be found.");
    const isAdmin = ((roles.data ?? []) as { role: string }[]).some((r) => r.role === "admin");
    return { userId: user.id, email: user.email ?? "", profile: profile.data as Profile, isAdmin };
  },
});

export const settingsQuery = queryOptions({
  queryKey: ["settings"],
  queryFn: async (): Promise<Settings> => {
    const { data, error } = await supabase
      .from("settings")
      .select("premium_fee,min_withdrawal,referral_percent")
      .single();
    if (error) throw new Error(error.message);
    return data as Settings;
  },
});

export function formatKsh(amount: number) {
  return `KSh ${Number(amount).toLocaleString("en-KE", { maximumFractionDigits: 2 })}`;
}

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
