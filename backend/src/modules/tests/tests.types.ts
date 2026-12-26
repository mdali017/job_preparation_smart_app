export type TestSource = 'all' | 'repeated' | 'mistakes' | 'unseen' | 'edition';
export type TestMode = 'practice' | 'exam';
export type Difficulty = 'easy' | 'medium' | 'hard';

/** Which questions may enter a test. `null` means no limit. */
export interface TestFilter {
  subject_ids: string[] | null;
  topic_ids: string[] | null;
  source: TestSource;
  edition_id: string | null;
  difficulty: Difficulty | null;
}

export interface SubjectWeight {
  subject_id: string;
  name_bn: string;
  /** Questions of the subject in the exam, or its marks. */
  weight: number;
}

/** What a subject should get and what the bank can give. */
export interface SubjectShare {
  subject_id: string;
  name_bn: string;
  wanted: number;
  available: number;
}

export interface TestPreviewDto {
  /** Questions that match the choices. */
  matching: number;
  /** Questions the test would really have. */
  will_have: number;
  /** Per subject, only when the syllabus decides the shares. */
  shares: SubjectShare[];
}
