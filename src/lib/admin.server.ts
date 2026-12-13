import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "./supabase";

export function getAdminClient() {
  const key = process.env["HEARTORA_SUPABASE_SECRET_KEY"];
  if (!key) throw new Error("Server is missing the Supabase secret key");
  return createClient(SUPABASE_URL, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
