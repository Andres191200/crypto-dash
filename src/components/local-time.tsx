"use client";

import { useSyncExternalStore } from "react";

const hoursAndMinutes = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

const subscribeToNothing = () => () => {};

/**
 * A time as HH:MM in the visitor's time zone. The server doesn't know that
 * zone, so it renders a same-width placeholder and the browser fills the
 * time in once it hydrates.
 */
export function LocalTime({ epochMs }: { epochMs: number }) {
  const time = useSyncExternalStore(
    subscribeToNothing,
    () => hoursAndMinutes.format(epochMs),
    () => null,
  );
  if (time === null) {
    return (
      <span aria-hidden className="invisible">
        00:00
      </span>
    );
  }
  return <time dateTime={new Date(epochMs).toISOString()}>{time}</time>;
}
