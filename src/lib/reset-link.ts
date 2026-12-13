const LIVE_ORIGIN = "https://heartora254.lovable.app";
const PREVIEW_ORIGIN = "https://id-preview--a7231932-388d-4a5a-af18-edb8e46e0b2f.lovable.app";

// Only actual app addresses may receive reset credentials, never an editor or proxy address.
export function resetLinkOrigin(requestUrl: string, originHeader: string | null): string {
  for (const candidate of [requestUrl, originHeader]) {
    if (!candidate) continue;
    try {
      const origin = new URL(candidate).origin;
      if (origin === LIVE_ORIGIN || origin === PREVIEW_ORIGIN) return origin;
    } catch {
      // Unknown request addresses fall back to the published app.
    }
  }
  return LIVE_ORIGIN;
}

export function buildResetLink(origin: string, tokenHash: string): string {
  const link = new URL("/reset-password", origin);
  link.searchParams.set("token_hash", tokenHash);
  return link.href;
}

export function isRecoveryLink(search: string, hash: string): boolean {
  return new URLSearchParams(hash.replace(/^#/, "")).get("type") === "recovery" ||
    new URLSearchParams(search.replace(/^\?/, "")).has("token_hash");
}
