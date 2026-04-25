import type {
  PaymentLifecycleEvent,
  PaymentLifecycleEventType,
} from "../lifecycle-events/lifecycle-events.js";

export interface EventEmitterConfig {
  apiKey: string;
  collectorUrl?: string;
  batchSize?: number;
  flushIntervalMs?: number;
}

export interface EventEmitter {
  emit(event: Omit<PaymentLifecycleEvent, "apiKey" | "timestamp">): void;
  flush(): Promise<void>;
}

const DEFAULT_COLLECTOR_URL = "https://collector.tallypay.dev";
const DEFAULT_BATCH_SIZE = 10;
const DEFAULT_FLUSH_INTERVAL_MS = 5_000;

/**
 * Creates an async, non-blocking event emitter that batches lifecycle events
 * and sends them to the TallyPay trace collector.
 *
 * Events are fire-and-forget. If the collector is unreachable, events are
 * silently dropped. Observability should never break payments.
 */
export function createEventEmitter(config: EventEmitterConfig): EventEmitter {
  const {
    apiKey,
    collectorUrl = DEFAULT_COLLECTOR_URL,
    batchSize = DEFAULT_BATCH_SIZE,
    flushIntervalMs = DEFAULT_FLUSH_INTERVAL_MS,
  } = config;

  let buffer: PaymentLifecycleEvent[] = [];
  let timer: ReturnType<typeof setInterval> | null = null;

  function startTimer() {
    if (timer) return;
    timer = setInterval(() => {
      void flush();
    }, flushIntervalMs);
  }

  function stopTimer() {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  }

  async function flush(): Promise<void> {
    if (buffer.length === 0) return;

    const batch = buffer;
    buffer = [];

    try {
      await fetch(`${collectorUrl}/events`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ events: batch }),
        signal: AbortSignal.timeout(5_000),
      });
    } catch {
      // Silently drop — observability never breaks payments
    }

    if (buffer.length === 0) {
      stopTimer();
    }
  }

  function emit(
    event: Omit<PaymentLifecycleEvent, "apiKey" | "timestamp">,
  ): void {
    const fullEvent: PaymentLifecycleEvent = {
      ...event,
      apiKey,
      timestamp: Date.now(),
    };

    buffer.push(fullEvent);
    startTimer();

    if (buffer.length >= batchSize) {
      void flush();
    }
  }

  return { emit, flush };
}
