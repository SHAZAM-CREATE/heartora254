import { describe, expect, it } from "vitest";
import { buildResetLink, resetLinkOrigin } from "@/lib/reset-link";

describe("password reset link", () => {
  it("points at the site's own address, ignoring a forged Origin", () => {
    expect(resetLinkOrigin("https://heartora254.lovable.app/_serverFn/x", "https://evil.example")).toBe(
      "https://heartora254.lovable.app",
    );
  });

  it("uses the preview address when the dev server only sees localhost", () => {
    expect(resetLinkOrigin("http://localhost:8080/_serverFn/x", "https://preview.lovable.app")).toBe(
      "https://preview.lovable.app",
    );
  });

  it("opens the reset page with the one-time token", () => {
    expect(buildResetLink("https://site.test", "a b")).toBe(
      "https://site.test/reset-password?token_hash=a%20b",
    );
  });
});
