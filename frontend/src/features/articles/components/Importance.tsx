import { Star } from 'lucide-react';
import { toBanglaNumber } from '@/lib/banglaNumber';

/** The 1–3 stars guide books print next to a topic; nothing when there are none. */
export function Importance({ value }: { value: number }) {
  if (value < 1) return null;
  return (
    <span
      role="img"
      aria-label={`গুরুত্ব: ৩-এর মধ্যে ${toBanglaNumber(value)}`}
      className="inline-flex shrink-0 items-center text-amber-500"
    >
      {Array.from({ length: value }, (_, index) => (
        <Star key={index} aria-hidden="true" className="h-4 w-4 fill-current" />
      ))}
    </span>
  );
}
