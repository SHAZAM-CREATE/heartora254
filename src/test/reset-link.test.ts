import { describe, expect, it } from "vitest";
import { buildResetLink, isRecoveryLink, resetLinkOrigin } from "@/lib/reset-link";

describe("password reset link", () => {
  it("points at the site's own address, ignoring a forged Origin", () => {
    expect(resetLinkOrigin("https://heartora254.lovable.app/_serverFn/x", "https://evil.example")).toBe(
      "https://heartora254.lovable.app",
    );
  });

  it("uses the preview address when the dev server only sees localhost", () => {
    expect(resetLinkOrigin("http://localhost:8080/_serverFn/x", "https://id-preview--a7231932-388d-4a5a-af18-edb8e46e0b2f.lovable.app")).toBe(
      "https://id-preview--a7231932-388d-4a5a-af18-edb8e46e0b2f.lovable.app",
    );
  });

  it("opens the reset page with the one-time token", () => {
    expect(buildResetLink("https://site.test", "a b")).toBe(
      "https://site.test/reset-password?token_hash=a+b",
    );
  });

  it("never sends reset credentials to the project editor", () => {
    expect(resetLinkOrigin("https://lovable.dev/projects/example", "https://lovable.dev")).toBe(
      "https://heartora254.lovable.app",
    );
  });

  it("rejects an arbitrary origin even on localhost", () => {
    expect(resetLinkOrigin("http://localhost:8080/_serverFn/x", "https://evil.example")).toBe(
      "https://heartora254.lovable.app",
    );
  });

  it("recognizes older recovery fragments landing on home", () => {
    expect(isRecoveryLink("", "#type=recovery")).toBe(true);
  });

  it("recognizes direct reset tokens landing on home", () => {
    expect(isRecoveryLink("?token_hash=test", "")).toBe(true);
  });

  it("does not treat a normal sign-in as password recovery", () => {
    expect(isRecoveryLink("", "#type=signup")).toBe(false);
  });
});
