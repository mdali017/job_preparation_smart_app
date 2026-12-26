import Link from 'next/link';
import { ArrowRight, BookOpen, CalendarCheck2, CheckCircle2, ClipboardList, Target } from 'lucide-react';
import { AppHeader } from '@/components/layout/AppHeader';

const HIGHLIGHTS = [
  {
    icon: BookOpen,
    title: 'বিগত প্রশ্ন ও রিপিট ইতিহাস',
    description: 'বিসিএস, এসআই ও ব্যাংক পরীক্ষার প্রশ্ন টপিক অনুযায়ী সাজানো এবং কতবার এসেছে তা এক নজরে দেখুন।',
  },
  {
    icon: CalendarCheck2,
    title: 'ডেইলি টাস্ক ও ফোকাস প্ল্যান',
    description: 'প্রতিদিন লক্ষ্য অনুযায়ী অনুশীলন, ভুল প্রশ্নের পুনরাবৃত্তি এবং নির্দিষ্ট বিষয়ের ফোকাস প্ল্যান।',
  },
  {
    icon: ClipboardList,
    title: 'আসল পরীক্ষার মতো মক টেস্ট',
    description: 'সার্ভার-নিয়ন্ত্রিত টাইমার, নেগেটিভ মার্কিং, অফলাইন অটো-সেভ এবং বিষয়ভিত্তিক ফলাফল বিশ্লেষণ।',
  },
] as const;

export default function HomePage() {
  return (
    <div className="min-h-dvh bg-[var(--bg-page)]">
      <AppHeader
        rightSlot={
          <>
            <Link
              href="/login"
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
            >
              লগইন
            </Link>
            <Link
              href="/signup"
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[var(--color-primary)] px-4 text-sm font-semibold text-white hover:bg-[var(--color-primary-hover)]"
            >
              শুরু করুন
            </Link>
          </>
        }
      />

      <main className="mx-auto w-full max-w-screen-xl px-4 py-8 sm:px-6 sm:py-14">
        <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 shadow-xs sm:p-10">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-primary-border)] bg-[var(--color-primary-soft)] px-3 py-1 text-xs font-semibold text-[var(--color-primary-active)]">
              <Target className="h-3.5 w-3.5" />
              বাংলাদেশ চাকরি প্রস্তুতি (BCS, SI, Bank)
            </span>
            <h1 className="mt-4 text-2xl font-bold leading-[1.3] text-[var(--text-primary)] md:text-[2rem]">
              সঠিক প্রশ্ন, নিয়মিত অনুশীলন এবং স্মার্ট রিভিশনে চাকরি প্রস্তুতি নিন
            </h1>
            <p className="mt-3 max-w-[68ch] text-[15px] leading-[1.7] text-[var(--text-secondary)] sm:text-base">
              যাচাইকৃত উত্তর, বিগত পরীক্ষার রিপিট ব্যাজ, ডেইলি ১০-প্রশ্নের টাস্ক এবং বাস্তব পরীক্ষার মতো মক টেস্ট—সবকিছুই মোবাইল-বান্ধব বাংলা ইন্টারফেসে।
            </p>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/signup"
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[var(--color-primary)] px-5 py-2.5 text-base font-semibold text-white transition-colors hover:bg-[var(--color-primary-hover)] sm:w-auto"
              >
                <span>ফ্রি অ্যাকাউন্ট খুলুন</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/dashboard"
                className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-5 py-2.5 text-base font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-muted)] sm:w-auto"
              >
                ড্যাশবোর্ডে যান
              </Link>
            </div>

            <div className="mt-6 flex flex-wrap gap-4 text-sm text-[var(--text-secondary)]">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[var(--color-primary)]" />
                বিসিএস, এসআই, ব্যাংক ও পেট্রোবাংলার সিলেবাস
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[var(--color-primary)]" />
                যাচাইকৃত উত্তর ও ব্যাখ্যা
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[var(--color-primary)]" />
                অফলাইন-সহায়ক মক টেস্ট
              </span>
            </div>
          </div>
        </section>

        <section className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 sm:gap-5">
          {HIGHLIGHTS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-xs sm:p-6"
              >
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--color-primary-soft)] text-[var(--color-primary)]">
                  <Icon className="h-5 w-5" />
                </span>
                <h2 className="mt-4 text-lg font-semibold leading-[1.35] text-[var(--text-primary)]">
                  {item.title}
                </h2>
                <p className="mt-2 text-[15px] leading-[1.7] text-[var(--text-secondary)]">
                  {item.description}
                </p>
              </div>
            );
          })}
        </section>
      </main>
    </div>
  );
}
