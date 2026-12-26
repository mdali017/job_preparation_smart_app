import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeStore } from '@/store';
import { QuestionPlayer } from './QuestionPlayer';

const rpc = vi.fn();
/** Answers every table read with an empty list. */
const emptyTable = () => {
  const query: Record<string, unknown> = {
    then: (done: (value: object) => unknown) => Promise.resolve({ data: [], error: null }).then(done),
  };
  for (const method of ['select', 'order', 'limit', 'or', 'in', 'eq']) query[method] = () => query;
  return query;
};
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({ rpc, from: emptyTable }) }));

const question = {
  id: 'q1',
  passage: null,
  question_text: 'বাংলাদেশের জাতীয় ফুল কোনটি?',
  options: ['গোলাপ', 'শাপলা', 'জবা', 'বেলি'],
  exams: ['৪৫তম বিসিএস', '৪৬তম বিসিএস'],
};
const result = (over: object = {}) => ({
  data: [{ is_correct: false, correct_option: 'b', explanation: 'কারণ', explanation_source: 'ai', ...over }],
  error: null,
});
const show = (props: Partial<React.ComponentProps<typeof QuestionPlayer>> = {}) =>
  render(
    <Provider store={makeStore()}>
      <QuestionPlayer number={1} question={question} {...props} />
    </Provider>
  );
const option = (name: RegExp) => screen.getByRole('button', { name });

beforeEach(() => rpc.mockReset());

describe('QuestionPlayer', () => {
  it('shows the answer and explanation only after an answer', async () => {
    rpc.mockResolvedValue(result());
    const onAnswer = vi.fn();
    show({ onAnswer });
    expect(screen.queryByText(/কারণ/)).toBeNull();
    fireEvent.click(option(/গোলাপ/));
    expect(await screen.findByText(/AI ব্যাখ্যা/)).toBeInTheDocument();
    expect(screen.getByLabelText('সঠিক উত্তর')).toBeInTheDocument();
    expect(onAnswer).toHaveBeenCalledWith(expect.objectContaining({ is_correct: false }));
    expect(option(/শাপলা/)).toBeDisabled();
  });

  it('leaves out an empty explanation', async () => {
    rpc.mockResolvedValue(result({ is_correct: true, explanation: null }));
    show();
    fireEvent.click(option(/শাপলা/));
    expect(await screen.findByText('সঠিক হয়েছে।')).toBeInTheDocument();
    expect(screen.queryByText(/ব্যাখ্যা/)).toBeNull();
  });

  it('sends one try with one id, and a new id only after a retry', async () => {
    rpc.mockResolvedValue(result());
    show();
    fireEvent.click(option(/গোলাপ/));
    fireEvent.click(option(/গোলাপ/));
    fireEvent.click(await screen.findByRole('button', { name: 'আবার চেষ্টা করুন' }));
    fireEvent.click(option(/শাপলা/));
    await waitFor(() => expect(rpc).toHaveBeenCalledTimes(2));
    const ids = rpc.mock.calls.map(([, args]) => args.p_source_ref_id);
    expect(ids[0]).not.toBe(ids[1]);
  });

  it('ties a daily task answer to the task, without a retry', async () => {
    rpc.mockResolvedValue(result());
    show({ taskId: 'task-1' });
    fireEvent.click(option(/গোলাপ/));
    await screen.findByText('ভুল হয়েছে।');
    expect(rpc).toHaveBeenCalledWith(
      'submit_practice_answer',
      expect.objectContaining({ p_source: 'daily_task', p_source_ref_id: 'task-1' })
    );
    expect(screen.queryByText('আবার চেষ্টা করুন')).toBeNull();
  });

  it('only marks the choice in exam mode', () => {
    const onSelect = vi.fn();
    show({ mode: 'exam', selected: 'a', onSelect });
    fireEvent.click(option(/জবা/));
    expect(onSelect).toHaveBeenCalledWith('c');
    expect(rpc).not.toHaveBeenCalled();
    expect(option(/গোলাপ/)).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByText(/বার এসেছে/)).toBeNull();
  });
});
