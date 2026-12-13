import { describe, expect, it } from "vitest";
import { normalizeKenyanPhone } from "@/lib/phone";

describe("normalizeKenyanPhone", () => {
  it("accepts the common ways of writing a Kenyan mobile number", () => {
    expect(normalizeKenyanPhone("0712 345 678")).toBe("0712345678");
    expect(normalizeKenyanPhone("+254712345678")).toBe("0712345678");
    expect(normalizeKenyanPhone("254112345678")).toBe("0112345678");
    expect(normalizeKenyanPhone("712345678")).toBe("0712345678");
  });

  it("rejects numbers that cannot receive an M-Pesa prompt", () => {
    expect(normalizeKenyanPhone("0212345678")).toBeNull();
    expect(normalizeKenyanPhone("07123")).toBeNull();
    expect(normalizeKenyanPhone("")).toBeNull();
  });
});
