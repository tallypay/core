import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { createEventEmitter } from "./event-emitter.js";

describe("createEventEmitter", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(null, { status: 200 })),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("flush sends batched events to collector /events", async () => {
    const fetchMock = globalThis.fetch as ReturnType<typeof vi.fn>;
    const emitter = createEventEmitter({
      apiKey: "tp_test_xxx",
      collectorUrl: "https://collector.example",
      batchSize: 100,
    });

    emitter.emit({
      traceId: "trace1",
      eventType: "402_ISSUED",
      source: "server",
    });

    await emitter.flush();

    expect(fetchMock).toHaveBeenCalledWith(
      "https://collector.example/events",
      expect.objectContaining({
        method: "POST",
        headers: { "Content-Type": "application/json" },
      }),
    );
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit | undefined;
    expect(init?.body).toBeDefined();
    const body = JSON.parse(init!.body as string);
    expect(body.events).toHaveLength(1);
    expect(body.events[0].apiKey).toBe("tp_test_xxx");
    expect(body.events[0].eventType).toBe("402_ISSUED");
  });

  it("flushes automatically when batchSize is reached", async () => {
    const fetchMock = globalThis.fetch as ReturnType<typeof vi.fn>;
    const emitter = createEventEmitter({
      apiKey: "k",
      collectorUrl: "https://c.example",
      batchSize: 2,
      flushIntervalMs: 60_000,
    });

    emitter.emit({
      traceId: "a",
      eventType: "402_ISSUED",
      source: "server",
    });
    emitter.emit({
      traceId: "b",
      eventType: "VERIFY_REQUESTED",
      source: "server",
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit | undefined;
    expect(init?.body).toBeDefined();
    const body = JSON.parse(init!.body as string);
    expect(body.events).toHaveLength(2);
  });
});
