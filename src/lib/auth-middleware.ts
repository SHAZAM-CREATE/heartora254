import { createMiddleware } from "@tanstack/react-start";
import { supabase, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "./supabase";

// Sends the signed-in member's token with a server function call and verifies it on the server.
export const requireUser = createMiddleware({ type: "function" })
  .client(async ({ next }) => {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    return next(token ? { headers: { Authorization: `Bearer ${token}` } } : {});
  })
  .server(async ({ next }) => {
    const { getRequestHeader } = await import("@tanstack/react-start/server");
    const { createClient } = await import("@supabase/supabase-js");
    const header = getRequestHeader("authorization") ?? "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : "";
    if (!token) throw new Error("Unauthorized");
    const userClient = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data, error } = await userClient.auth.getUser(token);
    if (error || !data.user) throw new Error("Unauthorized");
    return next({ context: { userId: data.user.id, userClient } });
  });
