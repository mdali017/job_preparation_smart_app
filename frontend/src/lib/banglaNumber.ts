const formatter = new Intl.NumberFormat('bn-BD', { useGrouping: false });

/** 24 → ২৪ */
export function toBanglaNumber(value: number): string {
  return formatter.format(value);
}
