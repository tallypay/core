import type { PaymentRequired } from "../types/types.js";

export interface WrapFetchConfig {
  /**
   * Called when a 402 response is received.
   * Must return a signed payment payload as a base64-encoded string
   * to be sent in the PAYMENT-SIGNATURE header on retry.
   */
  onPaymentRequired: (
    paymentRequired: PaymentRequired,
    url: string,
  ) => Promise<string>;

  /**
   * Called at each stage of the payment lifecycle for tracing.
   */
  onLifecycleEvent?: (
    eventType: string,
    metadata?: Record<string, unknown>,
  ) => void;
}

/**
 * Wraps native fetch to automatically handle x402 402 responses.
 * When a 402 is received, calls onPaymentRequired to get a signed payment,
 * then retries the request with the PAYMENT-SIGNATURE header.
 */
export function wrapFetch(
  fetchFn: typeof fetch,
  config: WrapFetchConfig,
): typeof fetch {
  const { onPaymentRequired, onLifecycleEvent } = config;

  return async function wrappedFetch(
    input: RequestInfo | URL,
    init?: RequestInit,
  ): Promise<Response> {
    const response = await fetchFn(input, init);

    if (response.status !== 402) {
      return response;
    }

    const url =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.href
          : input.url;

    onLifecycleEvent?.("402_RECEIVED", { url });

    const paymentRequiredHeader = response.headers.get("payment-required");
    if (!paymentRequiredHeader) {
      return response;
    }

    let paymentRequired: PaymentRequired;
    try {
      const decoded = atob(paymentRequiredHeader);
      paymentRequired = JSON.parse(decoded) as PaymentRequired;
    } catch {
      return response;
    }

    onLifecycleEvent?.("PAYMENT_SIGNED", { url });

    const paymentSignature = await onPaymentRequired(paymentRequired, url);

    onLifecycleEvent?.("PAYMENT_SUBMITTED", { url });

    const retryInit: RequestInit = {
      ...init,
      headers: {
        ...Object.fromEntries(
          new Headers(init?.headers).entries(),
        ),
        "payment-signature": paymentSignature,
      },
    };

    const retryResponse = await fetchFn(input, retryInit);

    if (retryResponse.ok) {
      onLifecycleEvent?.("PAYMENT_COMPLETE", { url, status: retryResponse.status });
    } else {
      onLifecycleEvent?.("PAYMENT_ERROR", {
        url,
        status: retryResponse.status,
        step: "retry",
      });
    }

    return retryResponse;
  };
}
