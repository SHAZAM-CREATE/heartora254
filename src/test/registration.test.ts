import { describe, expect, it } from "vitest";
import { validateRegistration } from "@/lib/registration";

const validRegistration = {
  name: "Mary",
  age: 20,
  location: "Meru",
  whatsapp: "+254792818545",
  email: "MARYANN123@GMAIL.COM",
  password: "password123",
  photo: new File(["profile"], "mary.jpg", { type: "image/jpeg" }),
};

describe("registration error reporting", () => {
  it("accepts valid details and normalizes the email", () => {
    const result = validateRegistration(validRegistration);
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.email).toBe("maryann123@gmail.com");
  });

  it("accepts a profile photo submitted with the registration form", () => {
    const form = new FormData();
    Object.entries(validRegistration).forEach(([key, value]) => {
      form.set(key, value instanceof File ? value : String(value));
    });

    const result = validateRegistration(form);

    expect(result.success).toBe(true);
    if (result.success) expect(result.data.photo.name).toBe("mary.jpg");
  });

  it("requires a profile photo before registration can proceed", () => {
    const form = new FormData();
    Object.entries(validRegistration).forEach(([key, value]) => {
      if (key !== "photo") form.set(key, String(value));
    });

    const result = validateRegistration(form);

    expect(result).toEqual({
      success: false,
      message: "Profile picture: Choose an image file up to 5 MB",
    });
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
});
