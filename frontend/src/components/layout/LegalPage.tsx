import { AppHeader } from './AppHeader';

export interface LegalSection {
  title: string;
  points: string[];
}

interface LegalPageProps {
  title: string;
  intro: string;
  sections: LegalSection[];
}

const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL;

export function LegalPage({ title, intro, sections }: LegalPageProps) {
  return (
    <div className="min-h-dvh bg-[var(--bg-page)]">
      <AppHeader />
      <main className="mx-auto w-full max-w-3xl px-4 py-8 text-base text-[var(--text-primary)] sm:px-6 sm:py-12">
        <h1 className="text-2xl font-bold leading-[1.3] md:text-[2rem]">{title}</h1>
        <p className="mt-1 text-sm text-[var(--text-muted)]">কার্যকর: ২৬ ডিসেম্বর ২০২৬</p>
        <p className="mt-4">{intro}</p>
        {sections.map((section) => (
          <section key={section.title} className="mt-7">
            <h2 className="text-lg font-semibold">{section.title}</h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-5">
              {section.points.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </section>
        ))}
        <section className="mt-7">
          <h2 className="text-lg font-semibold">যোগাযোগ</h2>
          <p className="mt-2">
            লগইন করে যেকোনো পাতার নিচে ‘মতামত দিন’ থেকে লিখুন
            {CONTACT_EMAIL ? (
              <>
                , অথবা ইমেইল করুন:{' '}
                <a href={`mailto:${CONTACT_EMAIL}`} className="font-semibold underline">
                  {CONTACT_EMAIL}
                </a>
              </>
            ) : null}
            ।
          </p>
        </section>
      </main>
    </div>
  );
}
