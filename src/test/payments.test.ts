import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/admin.server", () => ({ getAdminClient: vi.fn() }));

import { getAdminClient } from "@/lib/admin.server";
import { paymentChannelId, startPayment } from "@/lib/payments.server";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("payment channel configuration", () => {
  it("uses the existing receiving channel 6969 when the host has no setting", () => {
    expect(paymentChannelId(undefined)).toBe(6969);
    expect(paymentChannelId("")).toBe(6969);
  });

  it("honors an explicit channel and rejects an invalid setting", () => {
    expect(paymentChannelId("1234")).toBe(1234);
    expect(paymentChannelId("0")).toBeNull();
    expect(paymentChannelId("invalid")).toBeNull();
  });
});

describe("payment initiation", () => {
  it("uses PayHero directly on external hosts with API credentials", async () => {
    vi.stubEnv("PAYHERO_CHANNEL_ID", "6969");
    vi.stubEnv("PAYHERO_API_USERNAME", "test-user");
    vi.stubEnv("PAYHERO_API_PASSWORD", "test-pass");
    vi.stubEnv("LOVABLE_API_KEY", "");
    vi.stubEnv("UDC_PAY_HERO_API_KEY", "");
    const paymentId = "direct-payment-test";
    const eq = vi.fn().mockResolvedValue({ error: null });
    const insert = vi.fn().mockReturnValue({
      select: () => ({ single: async () => ({ data: { id: paymentId }, error: null }) }),
    });
    const from = vi.fn((table: string) => {
      if (table === "profiles") return {
        select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { premium_paid: false }, error: null }) }) }),
      };
      if (table === "settings") return {
        select: () => ({ single: async () => ({ data: { premium_fee: 321 }, error: null }) }),
      };
      return { insert, update: () => ({ eq }) };
    });
    vi.mocked(getAdminClient).mockReturnValue({ from } as unknown as ReturnType<typeof getAdminClient>);
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ reference: "provider-test" }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await startPayment({
      userId: "member-test", kind: "premium", targetUserId: null,
      phone: "0712345678", callbackUrl: "https://heartora254.site/api/public/payhero-callback",
    });

    expect(result).toEqual({ status: "started", paymentId });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://backend.payhero.co.ke/api/v2/payments",
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: "Basic dGVzdC11c2VyOnRlc3QtcGFzcw==" }),
      }),
    );
  });

  it("sends a server-priced M-Pesa request when the channel setting is absent", async () => {
    vi.stubEnv("PAYHERO_CHANNEL_ID", "");
    vi.stubEnv("LOVABLE_API_KEY", "test-key");
    vi.stubEnv("UDC_PAY_HERO_API_KEY", "test-connection");
    const paymentId = "payment-test";
    const eq = vi.fn().mockResolvedValue({ error: null });
    const insert = vi.fn().mockReturnValue({
      select: () => ({ single: async () => ({ data: { id: paymentId }, error: null }) }),
    });
    const from = vi.fn((table: string) => {
      if (table === "profiles") return {
        select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { premium_paid: false }, error: null }) }) }),
      };
      if (table === "settings") return {
        select: () => ({ single: async () => ({ data: { premium_fee: 321 }, error: null }) }),
      };
      return { insert, update: () => ({ eq }) };
    });
    vi.mocked(getAdminClient).mockReturnValue({ from } as unknown as ReturnType<typeof getAdminClient>);
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ reference: "provider-test" }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await startPayment({
      userId: "member-test", kind: "premium", targetUserId: null,
      phone: "0712345678", callbackUrl: "https://heartora254.lovable.app/api/public/payhero-callback",
    });

    expect(result).toEqual({ status: "started", paymentId });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://connector-gateway.lovable.dev/udc_pay_hero/api/v2/payments",
      expect.objectContaining({ body: JSON.stringify({
        amount: 321, phone_number: "0712345678", channel_id: 6969,
        provider: "m-pesa", external_reference: paymentId,
        callback_url: "https://heartora254.lovable.app/api/public/payhero-callback",
      }) }),
    );
  });
});