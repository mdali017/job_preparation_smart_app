import type { OptionKey } from '@/types/database.types';

export interface FeedbackItem {
  id: string;
  page_url: string;
  message: string;
  created_at: string;
}

export interface ReportItem {
  id: string;
  question_id: string;
  reason: string;
  note: string | null;
  created_at: string;
  question: {
    question_text: string;
    options: string[];
    correct_option: OptionKey | null;
  } | null;
}

export interface MessageCursor {
  createdAt: string;
  id: string;
}

export interface MessagePage<T> {
  items: T[];
  nextCursor: MessageCursor | null;
}
