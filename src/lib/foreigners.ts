import { queryOptions } from "@tanstack/react-query";
import { supabase } from "./supabase";

export type ForeignerProfile = { id: string; name: string; age: number; country: string; gender: string; avatar_url: string; position: number };
export type ForeignerMessage = { id: string; profile_id: string; member_id: string; sender_id: string; from_admin: boolean; body: string; created_at: string };
export const FOREIGNER_PAGE_SIZE = 12;
export function foreignerPage(value: number | undefined) {
  return Number.isFinite(value) ? Math.max(1, Math.min(5, Math.floor(value ?? 1))) : 1;
}
export function foreignerThreadKey(profileId: string, memberId: string) {
  return ["foreigner-messages", profileId, memberId];
}
export const foreignerFeeQuery = queryOptions({
  queryKey: ["foreigner-fee"],
  queryFn: async () => {
    const { data, error } = await supabase.from("settings").select("foreigner_chat_fee").single();
    if (error) throw new Error("Team chat setup is not ready. Please contact the site owner.");
    const fee = Number(data["foreigner_chat_fee"]);
    if (!Number.isFinite(fee) || fee < 0) throw new Error("The access fee is unavailable.");
    return fee;
  },
});
export function foreignerProfilesQuery(page: number) {
  return queryOptions({
    queryKey: ["foreigner-profiles", page],
    queryFn: async () => {
      const { data, error, count } = await supabase.from("foreigner_profiles")
        .select("id,name,age,country,gender,avatar_url,position", { count: "exact" })
        .order("position").range((page - 1) * FOREIGNER_PAGE_SIZE, page * FOREIGNER_PAGE_SIZE - 1);
      if (error) throw new Error("Team chat profiles are not available yet. Please contact the site owner.");
      return { profiles: data as ForeignerProfile[], count: count ?? 0 };
    },
  });
}
