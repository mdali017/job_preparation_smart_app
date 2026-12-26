'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronLeft, ChevronRight, CloudOff, Flag, LayoutGrid, Timer } from 'lucide-react';
import { QuestionPlayer } from '@/components/question/QuestionPlayer';
import { Button, CARD, ErrorNote } from '@/components/ui/formControls';
import { errorText } from '@/lib/backendQuery';
import { toBanglaNumber } from '@/lib/banglaNumber';
import { getAnswerStore, type QueuedAnswer } from '@/lib/db/answerQueue';
import { useAppDispatch } from '@/store/hooks';
import type { OptionKey } from '@/types/database.types';
import {
  saveTestAnswers,
  testsApi,
  useGetTestQuestionsQuery,
  useSubmitTestMutation,
} from '../api/testsApi';
import type { TestQuestion, TestState } from '../types/tests.types';
import { AnswerSync, type SyncStatus } from '../utils/answerSync';
import { createServerClock, formatClock, type ServerClock } from '../utils/serverClock';
import { QuestionPalette } from './QuestionPalette';

const BATCH = 25;
/** The next batch is fetched this many questions before it is needed. */
const PREFETCH_AHEAD = 10;

interface Choice {
  option: OptionKey | null;
  marked: boolean;
}

/** Numbers of the batch that holds `orderNo`, e.g. 26–50 for question 30. */
function batchOf(orderNo: number, total: number): number[] {
  const start = Math.floor((orderNo - 1) / BATCH) * BATCH + 1;
  return Array.from({ length: Math.min(BATCH, total - start + 1) }, (_, i) => start + i);
}

const banglaClock = (ms: number) => formatClock(ms).replace(/\d/g, (d) => toBanglaNumber(Number(d)));

/** On its own, so that a tick never renders the question or the palette. */
function Countdown({ clock, endsAt, onEnd }: { clock: ServerClock; endsAt: number; onEnd: () => void }) {
  const [left, setLeft] = useState(() => endsAt - clock.now());
  const ended = useRef(false);
  useEffect(() => {
    const timer = setInterval(() => {
      const remaining = endsAt - clock.now();
      setLeft(remaining);
      if (remaining <= 0 && !ended.current) {
        ended.current = true;
        onEnd();
      }
    }, 500);
    return () => clearInterval(timer);
  }, [clock, endsAt, onEnd]);

  const urgent = left < 5 * 60 * 1000;
  return (
    <span
      role="timer"
      aria-label="বাকি সময়"
      className={`inline-flex items-center gap-1.5 text-lg font-bold tabular-nums ${
        urgent ? 'text-[var(--color-error)]' : 'text-[var(--text-primary)]'
      }`}
    >
      <Timer aria-hidden="true" className="h-5 w-5" />
      {banglaClock(left)}
    </span>
  );
}

interface SubmitDialogProps {
  counts: { answered: number; unanswered: number; marked: number };
  busy: boolean;
  error: string | null;
  onSubmit: () => void;
  onClose: () => void;
}

function SubmitDialog({ counts, busy, error, onSubmit, onClose }: SubmitDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => dialog.current?.showModal(), []);
  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-labelledby="submit-title"
      className={`${CARD} m-auto w-[min(24rem,calc(100vw-2rem))] space-y-4 backdrop:bg-black/50`}
    >
      <h2 id="submit-title" className="text-lg font-bold text-[var(--text-primary)]">
        টেস্ট জমা দেবেন?
      </h2>
      <dl className="grid grid-cols-3 gap-2 text-center">
        {[
          ['উত্তর দিয়েছেন', counts.answered],
          ['বাকি', counts.unanswered],
          ['পরে দেখবেন', counts.marked],
        ].map(([label, value]) => (
          <div key={label} className="rounded-lg bg-[var(--bg-muted)] p-2">
            <dd className="text-xl font-bold tabular-nums text-[var(--text-primary)]">
              {toBanglaNumber(Number(value))}
            </dd>
            <dt className="text-xs text-[var(--text-secondary)]">{label}</dt>
          </div>
        ))}
      </dl>
      <p className="text-sm text-[var(--text-secondary)]">জমা দেওয়ার পর উত্তর বদলানো যাবে না।</p>
      <ErrorNote>{error}</ErrorNote>
      <div className="flex gap-2">
        <Button look="primary" busy={busy} onClick={onSubmit}>
          জমা দিন
        </Button>
        <Button disabled={busy} onClick={() => dialog.current?.close()}>
          ফিরে যান
        </Button>
      </div>
    </dialog>
  );
}

interface RunProps {
  state: TestState;
  /** Answers from an earlier visit that never reached the server. */
  waiting: QueuedAnswer[];
  clock: ServerClock;
  store: Awaited<ReturnType<typeof getAnswerStore>>;
}

function Run({ state, waiting, clock, store }: RunProps) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { id: testId, total_questions: total } = state;
  const isPractice = state.mode === 'practice';

  const [choices, setChoices] = useState<Record<string, Choice>>(() => {
    const saved: Record<string, Choice> = {};
    for (const item of state.items) {
      saved[item.question_id] = { option: item.selected_option, marked: item.marked };
    }
    for (const answer of waiting) {
      saved[answer.question_id] = { option: answer.option, marked: answer.marked };
    }
    return saved;
  });
  const [current, setCurrent] = useState(
    () => state.items.find((item) => !choices[item.question_id]?.option)?.order_no ?? 1
  );
  const [status, setStatus] = useState<SyncStatus>('saved');
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [timeUp, setTimeUp] = useState(false);
  const [unsent, setUnsent] = useState(false);
  const [submit, submission] = useSubmitTestMutation();

  // Sending ------------------------------------------------------------------
  const tabSwitches = useRef(state.tab_switch_count);
  const showResult = useCallback(
    () => router.replace(`/tests/${testId}/result`),
    [router, testId]
  );
  /** Also brings the server's time along, which corrects the countdown. */
  const send = useCallback(
    async (answers: QueuedAnswer[]) => {
      const sentAt = clock.timer();
      const { result, serverNow } = await saveTestAnswers(testId, answers, tabSwitches.current);
      if (serverNow) clock.sync(serverNow, sentAt);
      return result;
    },
    [clock, testId]
  );
  const [sync] = useState(
    () => new AnswerSync({ testId, store, send, onStatus: setStatus, onOver: showResult })
  );
  useEffect(() => {
    void sync.flush();
    const handleOnline = () => void sync.flush();
    const handleVisibility = async () => {
      if (document.visibilityState === 'hidden') {
        tabSwitches.current += 1;
        return;
      }
      // A sleeping phone may have stopped the timer, so the time is asked for again.
      if ((await sync.flush()) && (await send([]).catch(() => 'failed')) === 'over') showResult();
    };
    window.addEventListener('online', handleOnline);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('online', handleOnline);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [sync, send, showResult]);

  const finish = useCallback(async (outOfTime: boolean) => {
    setUnsent(false);
    // Answers still on the device must arrive first; after a submit none are taken.
    if (!(await sync.flush()) && !outOfTime) {
      setUnsent(true);
      return;
    }
    // One last message without answers still brings the number of tab switches along.
    await send([]).catch(() => null);
    const result = await submit(testId);
    if (!result.error) {
      sync.stop();
      await store.clear(testId);
      showResult();
    }
  }, [send, store, submit, sync, testId, showResult]);

  const handleTimeUp = useCallback(() => {
    setTimeUp(true);
    void finish(true);
  }, [finish]);
  useEffect(() => {
    if (!timeUp) return;
    // Without a connection the server scores the test itself; the result waits for us.
    const handleOnline = () => void finish(true);
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [timeUp, finish]);

  // Questions ----------------------------------------------------------------
  const { data: batch, error } = useGetTestQuestionsQuery({ testId, numbers: batchOf(current, total) });
  const prefetch = testsApi.usePrefetch('getTestQuestions');
  useEffect(() => {
    const ahead = current + PREFETCH_AHEAD;
    if (ahead <= total) prefetch({ testId, numbers: batchOf(ahead, total) });
  }, [current, total, testId, prefetch]);

  const item = state.items[current - 1]!;
  const choice = choices[item.question_id] ?? { option: null, marked: false };
  const question = batch?.find((q) => q.order_no === current);

  // Practice mode: the answer is fetched after the choice has reached the server.
  const [revealed, setRevealed] = useState<Record<number, TestQuestion>>({});
  const answer = revealed[current] ?? (question?.correct_option ? question : null);
  const needsAnswer = isPractice && choice.option !== null && status === 'saved' && !answer;
  useEffect(() => {
    if (!needsAnswer) return;
    let active = true;
    void dispatch(
      testsApi.endpoints.getTestQuestions.initiate(
        { testId, numbers: [current] },
        { forceRefetch: true, subscribe: false }
      )
    ).then(({ data }) => {
      const [found] = data ?? [];
      if (active && found?.correct_option) setRevealed((prev) => ({ ...prev, [current]: found }));
    });
    return () => {
      active = false;
    };
  }, [needsAnswer, dispatch, testId, current]);

  function change(patch: Partial<Choice>) {
    if (timeUp || (isPractice && patch.option !== undefined && choice.option !== null)) return;
    const next = { ...choice, ...patch };
    // On screen first; saving goes on behind it.
    setChoices((prev) => ({ ...prev, [item.question_id]: next }));
    void sync.record({
      question_id: item.question_id,
      ...next,
      at: new Date(clock.now()).toISOString(),
    });
  }

  const palette = useMemo(
    () =>
      state.items.map(({ order_no, question_id }) => ({
        order_no,
        answered: choices[question_id]?.option != null,
        marked: choices[question_id]?.marked ?? false,
      })),
    [state.items, choices]
  );
  const answered = palette.filter((p) => p.answered).length;
  const goTo = useCallback((orderNo: number) => {
    setCurrent(orderNo);
    setPaletteOpen(false);
  }, []);

  if (timeUp) {
    return (
      <div className={`${CARD} mx-auto max-w-lg space-y-3 text-center`}>
        <h1 className="text-xl font-bold text-[var(--text-primary)]">সময় শেষ</h1>
        <p role="status" className="text-base text-[var(--text-secondary)]">
          {submission.isError
            ? 'ইন্টারনেট নেই। সংযোগ এলে ফলাফল দেখা যাবে। যে উত্তরগুলো আগেই জমা হয়েছে সেগুলো গোনা হবে।'
            : 'আপনার উত্তর জমা হচ্ছে।'}
        </p>
        {submission.isError ? (
          <Button look="primary" busy={submission.isLoading} onClick={() => void finish(true)}>
            আবার চেষ্টা করুন
          </Button>
        ) : null}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl pb-20 lg:pb-0">
      <div className="sticky top-[60px] z-20 -mx-4 flex min-h-[56px] items-center gap-3 border-b border-[var(--border-default)] bg-[var(--bg-page)] px-4 sm:-mx-6 sm:px-6">
        {state.ends_at ? (
          <Countdown clock={clock} endsAt={Date.parse(state.ends_at)} onEnd={handleTimeUp} />
        ) : null}
        <span className="text-sm tabular-nums text-[var(--text-secondary)]">
          {toBanglaNumber(answered)}/{toBanglaNumber(total)}
        </span>
        <span className="ml-auto">
          <Button look="primary" onClick={() => setConfirming(true)}>
            জমা দিন
          </Button>
        </span>
      </div>
      {status === 'offline' ? (
        <p
          role="status"
          className="mt-3 flex items-center gap-2 rounded-lg bg-[var(--color-warning-bg)] px-3 py-2 text-sm font-medium text-[var(--color-warning)]"
        >
          <CloudOff aria-hidden="true" className="h-4 w-4 shrink-0" />
          অফলাইন, উত্তর সংরক্ষিত আছে
        </p>
      ) : null}

      <div className="mt-4 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="space-y-3">
          <h1 className="text-base font-semibold text-[var(--text-secondary)]">{state.title}</h1>
          <ErrorNote>{error ? errorText(error, 'প্রশ্নগুলো লোড করা যায়নি।') : null}</ErrorNote>
          {question ? (
            <QuestionPlayer
              key={question.question_id}
              number={current}
              question={{ ...question, id: question.question_id, exams: [] }}
              mode="exam"
              selected={choice.option}
              onSelect={(option) => change({ option })}
              answer={answer}
            />
          ) : (
            <div aria-busy="true" className="h-72 animate-pulse rounded-xl bg-[var(--bg-muted)]" />
          )}
          <div className="flex flex-wrap gap-2">
            <Button aria-pressed={choice.marked} onClick={() => change({ marked: !choice.marked })}>
              <Flag
                aria-hidden="true"
                className="h-4 w-4 text-[var(--color-warning)]"
                fill={choice.marked ? 'currentColor' : 'none'}
              />
              {choice.marked ? 'চিহ্ন তুলে দিন' : 'পরে দেখব'}
            </Button>
            {isPractice ? null : (
              <Button disabled={choice.option === null} onClick={() => change({ option: null })}>
                উত্তর মুছুন
              </Button>
            )}
          </div>
        </div>

        <aside
          aria-label="প্রশ্নের তালিকা"
          className={`${paletteOpen ? '' : 'hidden'} lg:sticky lg:top-32 lg:block ${CARD} max-h-[70vh] overflow-y-auto`}
        >
          <QuestionPalette items={palette} current={current} onSelect={goTo} />
        </aside>
      </div>

      <nav
        aria-label="প্রশ্ন বদলান"
        className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-3 gap-2 border-t border-[var(--border-default)] bg-[var(--bg-surface)] p-2 lg:static lg:mt-4 lg:flex lg:border-0 lg:bg-transparent lg:p-0"
      >
        <Button disabled={current === 1} onClick={() => goTo(current - 1)}>
          <ChevronLeft aria-hidden="true" className="h-4 w-4" />
          আগের
        </Button>
        <span className="contents lg:hidden">
          <Button aria-expanded={paletteOpen} onClick={() => setPaletteOpen((prev) => !prev)}>
            <LayoutGrid aria-hidden="true" className="h-4 w-4" />
            তালিকা
          </Button>
        </span>
        <Button look="primary" disabled={current === total} onClick={() => goTo(current + 1)}>
          পরের
          <ChevronRight aria-hidden="true" className="h-4 w-4" />
        </Button>
      </nav>

      {confirming ? (
        <SubmitDialog
          counts={{
            answered,
            unanswered: total - answered,
            marked: palette.filter((p) => p.marked).length,
          }}
          busy={submission.isLoading}
          error={
            unsent || submission.isError
              ? 'জমা দেওয়া যায়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।'
              : null
          }
          onSubmit={() => void finish(false)}
          onClose={() => {
            setUnsent(false);
            setConfirming(false);
          }}
        />
      ) : null}
    </div>
  );
}

/** Loads the test with what an earlier visit left behind, then starts it where it stood. */
export function TestRunner({ testId }: { testId: string }) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const [clock] = useState(() => createServerClock());
  const [ready, setReady] = useState<Omit<RunProps, 'clock'> | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function open() {
      const sentAt = clock.timer();
      const { data: state, error: problem } = await dispatch(
        testsApi.endpoints.getTestState.initiate(testId, { forceRefetch: true, subscribe: false })
      );
      if (!active) return;
      if (!state) return setError(errorText(problem, 'টেস্টটি খোলা যাচ্ছে না।'));
      if (state.status !== 'in_progress') return router.replace(`/tests/${testId}/result`);
      clock.sync(state.server_now, sentAt);
      const store = await getAnswerStore();
      const waiting = await store.list(testId);
      if (active) setReady({ state, waiting, store });
    }
    void open();
    return () => {
      active = false;
    };
  }, [clock, dispatch, router, testId]);

  if (error) return <ErrorNote>{error}</ErrorNote>;
  if (!ready) {
    return (
      <div aria-busy="true" className="mx-auto max-w-5xl space-y-4">
        <div className="h-14 animate-pulse rounded-xl bg-[var(--bg-muted)]" />
        <div className="h-72 animate-pulse rounded-xl bg-[var(--bg-muted)]" />
      </div>
    );
  }
  return <Run {...ready} clock={clock} />;
}
