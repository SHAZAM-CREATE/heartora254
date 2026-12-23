import { describe, expect, it } from "vitest";
import { profilesWithinAge, profileScreen } from "@/lib/profile-display";
import type { PublicProfile } from "@/lib/types";

const members = [18, 25, 40, null].map(
  (age, index) => ({ id: String(index), age }) as PublicProfile,
);
describe("Profile presentation", () => {
  it("keeps ages inclusive and does not filter unknown ages unless an age filter is active", () => {
    expect(profilesWithinAge(members)).toEqual(members);
    expect(profilesWithinAge(members, 18, 25).map((p) => p.age)).toEqual([18, 25]);
    expect(profilesWithinAge(members, 26).map((p) => p.age)).toEqual([40]);
  });
  it("shows separate pages of twelve cards without repeating earlier cards", () => {
    const list = Array.from({ length: 30 }, (_, i) => ({ ...members[0]!, id: String(i) }));
    expect(profileScreen(list, 1)).toHaveLength(12);
    expect(profileScreen(list, 2)).toEqual(list.slice(12, 24));
    expect(profileScreen(list, 3)).toEqual(list.slice(24));
    expect(profileScreen(list, 100)).toEqual(list.slice(24));
  });
});
