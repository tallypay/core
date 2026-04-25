export type PaymentLifecycleEventType =
  | "402_ISSUED"
  | "402_RECEIVED"
  | "PAYMENT_SIGNED"
  | "PAYMENT_SUBMITTED"
  | "VERIFY_REQUESTED"
  | "VERIFY_RESULT"
  | "SETTLE_REQUESTED"
  | "SETTLE_RESULT"
  | "PAYMENT_COMPLETE"
  | "PAYMENT_ERROR";

export interface LifecycleEventBase {
  traceId: string;
  apiKey: string;
  eventType: PaymentLifecycleEventType;
  source: "client" | "server" | "proxy";
  timestamp: number;
  metadata?: Record<string, unknown>;
}

export type PaymentLifecycleEvent = LifecycleEventBase;
