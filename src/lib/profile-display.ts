import type { PublicProfile } from "./types";

// Presentation-only filtering: preserve the existing member query and its access rules.
export function profilesWithinAge(profiles: PublicProfile[], min?: number, max?: number) {
  return profiles.filter((profile) => {
    if (min === undefined && max === undefined) return true;
    if (profile.age === null) return false;
    return (min === undefined || profile.age >= min) && (max === undefined || profile.age <= max);
  });
}

export function profileScreen(profiles: PublicProfile[], page: number) {
  return profiles.slice(0, Math.max(1, Math.min(17, Math.floor(page) || 1)) * 12);
}
