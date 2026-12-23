import type { ProfilePreview } from "./types";

// Presentation-only filtering: preserve the existing member query and its access rules.
export function profilesWithinAge<T extends ProfilePreview>(
  profiles: T[],
  min?: number,
  max?: number,
) {
  return profiles.filter((profile) => {
    if (min === undefined && max === undefined) return true;
    if (profile.age === null) return false;
    return (min === undefined || profile.age >= min) && (max === undefined || profile.age <= max);
  });
}

export function profileScreen<T extends ProfilePreview>(profiles: T[], page: number) {
  const lastPage = Math.max(1, Math.ceil(profiles.length / 12));
  const current = Math.max(1, Math.min(lastPage, Math.floor(page) || 1));
  return profiles.slice((current - 1) * 12, current * 12);
}
