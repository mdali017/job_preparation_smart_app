'use client';

import { useRouter } from 'next/navigation';
import { Button, ErrorNote } from '@/components/ui/formControls';
import { errorText } from '@/lib/backendQuery';
import { useCreateTestMutation } from '../api/testsApi';
import type { TestRequest } from '../types/tests.types';

interface StartTestButtonProps {
  /** What differs from "any question". */
  request: Partial<TestRequest> & { question_count: number };
  look?: 'primary' | 'secondary';
  children: React.ReactNode;
}

/** Starts a short practice test at once, with as many questions as there are. */
export function StartTestButton({ request, look = 'primary', children }: StartTestButtonProps) {
  const router = useRouter();
  const [createTest, { isLoading, isSuccess, error }] = useCreateTestMutation();

  async function handleClick() {
    const { data } = await createTest({
      request: {
        exam_ids: [],
        by_syllabus: false,
        subject_ids: [],
        topic_ids: [],
        source: 'all',
        edition_id: null,
        difficulty: null,
        ...request,
      },
      mode: 'practice',
      duration: null,
      negative_marking: 0,
      accept_fewer: true,
    });
    if (data) router.push(`/tests/${data.id}/run`);
  }

  return (
    <div className="space-y-2">
      <Button look={look} busy={isLoading || isSuccess} onClick={() => void handleClick()}>
        {children}
      </Button>
      <ErrorNote>{error ? errorText(error) : null}</ErrorNote>
    </div>
  );
}
