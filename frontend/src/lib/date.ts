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

/** Date and clock time in Dhaka, e.g. "২০ ডিসেম্বর, ২:০৫ PM". */
export function formatBanglaTime(value: string): string {
  return new Intl.DateTimeFormat('bn-BD', {
    timeZone: DHAKA_TIMEZONE,
    day: 'numeric',
    month: 'long',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(value));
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
