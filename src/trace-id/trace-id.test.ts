import { describe, it, expect } from "vitest";
import { generateTraceId } from "./trace-id.js";

const CROCKFORD_BASE32 = /^[0-9A-HJKMNP-TV-Z]+$/;

describe("generateTraceId", () => {
  it("returns a 26-character Crockford Base32 string", () => {
    const id = generateTraceId();
    expect(id).toHaveLength(26);
    expect(id).toMatch(CROCKFORD_BASE32);
  });

  it("produces different values across calls", () => {
    const a = generateTraceId();
    const b = generateTraceId();
    expect(a).not.toBe(b);
  });
});
