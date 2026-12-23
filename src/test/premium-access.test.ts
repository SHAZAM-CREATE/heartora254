import { describe, expect, it } from "vitest";
import { isFreeMemberPage, needsPremium } from "@/lib/premium-access";

describe("Premium access", () => {
  it("lets unpaid members browse but requires premium for individual profiles and other sections", () => {
    expect(needsPremium(false, false)).toBe(true);
    expect(isFreeMemberPage("/browse")).toBe(true);
    for (const path of ["/people/person", "/messages", "/wallet", "/profile", "/admin"]) {
      expect(isFreeMemberPage(path)).toBe(false);
    }
  });
  it("exempts paid members and admins", () => {
    expect(needsPremium(false, true)).toBe(false);
    expect(needsPremium(true, false)).toBe(false);
  });
});
