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

export const setMemberPremium = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator((d) => z.object({ userId: z.string().uuid(), premiumPaid: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: isAdmin, error } = await context.userClient.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (error || isAdmin !== true) throw new Error("Admins only");

    // An admin override is not a payment and must not create referral earnings.
    const { data: updated, error: updateError } = await getAdminClient()
      .from("profiles")
      .update({ premium_paid: data.premiumPaid })
      .eq("id", data.userId)
      .select("id,premium_paid")
      .maybeSingle();
    if (updateError) {
      console.error(updateError);
      throw new Error("Could not change this member's premium status");
    }
    if (!updated) throw new Error("Member not found");
    return { ok: true };
  });
