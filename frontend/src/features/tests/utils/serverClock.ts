/**
 * The server's time, whatever the device clock says. It counts on from the last answer of
 * the server with a timer that changing the system clock cannot move.
 */
export interface ServerClock {
  /** `sentAt` is the timer's value when the request left, to take out half the round trip. */
  sync(serverNow: string, sentAt: number): void;
  now(): number;
  timer(): number;
}

export function createServerClock(timer: () => number = () => performance.now()): ServerClock {
  let base = { server: Date.now(), timer: timer() };
  return {
    sync(serverNow, sentAt) {
      const received = timer();
      base = { server: Date.parse(serverNow) + (received - sentAt) / 2, timer: received };
    },
    now: () => base.server + (timer() - base.timer),
    timer,
  };
}

/** 3725 → "১:০২:০৫" in Bangla digits elsewhere; here plain "1:02:05". */
export function formatClock(milliseconds: number): string {
  const total = Math.max(0, Math.ceil(milliseconds / 1000));
  const two = (value: number) => String(value).padStart(2, '0');
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  return `${hours > 0 ? `${hours}:${two(minutes)}` : two(minutes)}:${two(total % 60)}`;
}
