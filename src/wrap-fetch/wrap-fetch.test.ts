import { describe, it, expect, vi } from "vitest";
import { wrapFetch } from "./wrap-fetch.js";
import type { PaymentRequired } from "../types/types.js";

function paymentRequiredHeader(body: PaymentRequired): string {
  return btoa(JSON.stringify(body));
}

describe("wrapFetch", () => {
  it("passes through non-402 responses unchanged", async () => {
    const fetchFn = vi.fn().mockResolvedValue(
      new Response("ok", { status: 200 }),
    );
    const wrapped = wrapFetch(fetchFn, {
      onPaymentRequired: async () => "should-not-run",
    });

    const res = await wrapped("https://api.example.com/r");
    expect(res.status).toBe(200);
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it("retries with payment-signature after 402 + payment-required", async () => {
    const pr: PaymentRequired = {
      x402Version: 1,
      accepts: [],
    };
    const headers = new Headers();
    headers.set("payment-required", paymentRequiredHeader(pr));

    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 402, headers }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true }), { status: 200 }));

    const events: string[] = [];
    const wrapped = wrapFetch(fetchFn, {
      onPaymentRequired: async () => "signed-payload",
      onLifecycleEvent: (type) => events.push(type),
    });

    const res = await wrapped("https://api.example.com/paid");
    expect(res.ok).toBe(true);
    expect(fetchFn).toHaveBeenCalledTimes(2);
    const secondCall = fetchFn.mock.calls[1] as [
      string | URL | Request,
      RequestInit?,
    ];
    expect(secondCall[1]?.headers).toBeDefined();
    const h = new Headers(secondCall[1]?.headers as HeadersInit);
    expect(h.get("payment-signature")).toBe("signed-payload");
    expect(events).toContain("402_RECEIVED");
    expect(events).toContain("PAYMENT_COMPLETE");
  });

  it("returns original 402 when payment-required header is missing", async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 402 }));
    const wrapped = wrapFetch(fetchFn, {
      onPaymentRequired: async () => "x",
    });
    const res = await wrapped("https://api.example.com/x");
    expect(res.status).toBe(402);
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });
});
