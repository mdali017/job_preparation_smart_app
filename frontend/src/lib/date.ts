export const DHAKA_TIMEZONE = 'Asia/Dhaka';

/**
 * Returns YYYY-MM-DD for a given Date in Asia/Dhaka timezone.
 */
export function formatDhakaDate(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: DHAKA_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const year = parts.find((p) => p.type === 'year')?.value ?? '1970';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

/** The hour each part of the day begins at; before four o'clock it is still night. */
const DAY_PARTS: ReadonlyArray<[from: number, name: string]> = [
  [20, 'রাত'],
  [18, 'সন্ধ্যা'],
  [15, 'বিকাল'],
  [12, 'দুপুর'],
  [6, 'সকাল'],
  [4, 'ভোর'],
  [0, 'রাত'],
];

/** Date and clock time in Dhaka, e.g. "২০ ডিসেম্বর, দুপুর ২:০৫". */
export function formatBanglaTime(value: string): string {
  const date = new Date(value);
  const inDhaka = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat('bn-BD', { timeZone: DHAKA_TIMEZONE, ...options });
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: DHAKA_TIMEZONE,
      hour: '2-digit',
      hourCycle: 'h23',
    }).format(date)
  );
  const dayPart = DAY_PARTS.find(([from]) => hour >= from)?.[1] ?? 'রাত';
  // Written by hand: the browsers' own Bangla puts "এ" and "PM" into it.
  const clock = inDhaka({ hour: 'numeric', minute: '2-digit', hour12: true })
    .formatToParts(date)
    .filter((part) => part.type === 'hour' || part.type === 'minute')
    .map((part) => part.value)
    .join(':');
  return `${inDhaka({ day: 'numeric', month: 'long' }).format(date)}, ${dayPart} ${clock}`;
}

export function formatBanglaDate(dateInput: string | Date): string {
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return '';

  return new Intl.DateTimeFormat('bn-BD', {
    timeZone: DHAKA_TIMEZONE,
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}
