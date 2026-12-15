/** The source of time for the dashboard model; injected so tests control it. */
export type Clock = { now(): number };

/** The earliest of some times, epoch ms, skipping `null`s; `null` for none. */
export function earliest(...times: (number | null)[]): number | null {
  const due = times.filter((at) => at !== null);
  return due.length > 0 ? Math.min(...due) : null;
}
