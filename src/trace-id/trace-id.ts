const ENCODING = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const RANDOM_LEN = 16;

/**
 * Generates a ULID-based trace ID.
 * Sortable by time, unique enough for distributed tracing.
 * No external dependencies.
 */
export function generateTraceId(): string {
  const now = Date.now();
  let timeStr = "";
  let t = now;
  for (let i = 0; i < 10; i++) {
    timeStr = ENCODING[t % 32] + timeStr;
    t = Math.floor(t / 32);
  }

  let randomStr = "";
  const bytes = crypto.getRandomValues(new Uint8Array(RANDOM_LEN));
  for (let i = 0; i < RANDOM_LEN; i++) {
    randomStr += ENCODING[bytes[i]! % 32];
  }

  return timeStr + randomStr;
}
