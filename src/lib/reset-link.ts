// Picks the site address a password reset link points to. The request's own address is
// trusted; the browser-sent Origin is used only on the local dev server, where the
// request address is localhost. Why: a forged Origin must never steer a reset link elsewhere.
export function resetLinkOrigin(requestUrl: string, originHeader: string | null): string {
  const own = new URL(requestUrl);
  const isLocal = own.hostname === "localhost" || own.hostname === "127.0.0.1";
  if (isLocal && originHeader) {
    try {
      const sent = new URL(originHeader);
      if (sent.protocol === "https:") return sent.origin;
    } catch {
      // fall through to the request's own address
    }
  }
  return own.origin;
}

export function buildResetLink(origin: string, tokenHash: string): string {
  return `${origin}/reset-password?token_hash=${encodeURIComponent(tokenHash)}`;
}
