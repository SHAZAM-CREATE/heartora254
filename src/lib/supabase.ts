import { createClient } from "@supabase/supabase-js";

// The publishable key is safe in browser code; the secret key stays in server secrets.
export const SUPABASE_URL = "https://datvokhmxfvrrxweuirl.supabase.co";
export const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_WnZyMheeM0u20XtFnaWSGg_EGB4ysOQ";

const isBrowser = typeof window !== "undefined";

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: isBrowser, autoRefreshToken: isBrowser, detectSessionInUrl: isBrowser },
});
