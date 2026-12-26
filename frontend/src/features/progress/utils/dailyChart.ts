const HALVES = [1, 2, 3, 4, 5, 10, 15];

/** The top of the scale: at least `value`, and half of it is a round number too. */
export function niceTop(value: number): number {
  for (let scale = 1; ; scale *= 10) {
    const half = HALVES.find((step) => step * scale * 2 >= value);
    if (half) return half * scale * 2;
  }
}

const inUtc = (day: string, options: Intl.DateTimeFormatOptions) =>
  // The day is already Dhaka's own; UTC only keeps it from moving again.
  new Intl.DateTimeFormat('bn-BD', { timeZone: 'UTC', ...options }).format(
    new Date(`${day}T00:00:00Z`)
  );

export const longDay = (day: string) => inUtc(day, { day: 'numeric', month: 'long' });
export const weekday = (day: string) => inUtc(day, { weekday: 'short' });
/** 2026-12-05 → ৫/১২ */
export const shortDate = (day: string) =>
  `${inUtc(day, { day: 'numeric' })}/${inUtc(day, { month: 'numeric' })}`;
