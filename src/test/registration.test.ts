import { describe, expect, it } from "vitest";
import { registrationRequestMessage, validateRegistration } from "@/lib/registration";

const validRegistration = {
  name: "Mary",
  age: 20,
  location: "Meru",
  whatsapp: "+254792818545",
  email: "MARYANN123@GMAIL.COM",
  password: "password123",
};

describe("registration error reporting", () => {
  it("accepts valid details and normalizes the email", () => {
    const result = validateRegistration(validRegistration);
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.email).toBe("maryann123@gmail.com");
  });

  it("returns the exact invalid field instead of throwing", () => {
    const result = validateRegistration({ ...validRegistration, age: 17 });
    expect(result).toEqual({
      success: false,
      message: "Age: Too small: expected number to be >=18",
    });
  });

  it("identifies an overlong password without calling the account service", () => {
    const result = validateRegistration({ ...validRegistration, password: "x".repeat(73) });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.message).toContain("Password:");
    if (!result.success) expect(result.message).toContain("72");
  });

  it("preserves the actual request failure", () => {
    expect(registrationRequestMessage(new Error("Server function info not found"))).toBe(
      "Registration request failed: Server function info not found",
    );
  });
});
