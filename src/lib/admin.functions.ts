import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "./auth-middleware";
import { getAdminClient } from "./admin.server";

export const deleteMember = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator((d) => z.object({ userId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    // The caller's own client decides whether they are an admin, never the admin client.
    const { data: isAdmin, error } = await context.userClient.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (error || isAdmin !== true) throw new Error("Admins only");
    if (data.userId === context.userId) throw new Error("You cannot delete the admin account");
    const { error: delError } = await getAdminClient().auth.admin.deleteUser(data.userId);
    if (delError) {
      console.error(delError);
      throw new Error("Could not delete this profile");
    }
    return { ok: true };
  });
