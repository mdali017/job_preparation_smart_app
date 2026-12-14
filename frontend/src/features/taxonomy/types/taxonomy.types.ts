import type { Database } from '@/types/database.types';

export type ExamRow = Database['public']['Tables']['exams']['Row'];
export type SubjectRow = Database['public']['Tables']['subjects']['Row'];
export type TopicRow = Database['public']['Tables']['topics']['Row'];
export type ExamSyllabusRow = Database['public']['Tables']['exam_syllabi']['Row'];

export interface TopicTreeNode extends TopicRow {
  children: TopicTreeNode[];
}

export interface TaxonomyTreeData {
  exams: ExamRow[];
  subjects: SubjectRow[];
  topics: TopicRow[];
  syllabi: ExamSyllabusRow[];
}

export interface ExamDependencyCounts {
  questionAppearancesCount: number;
  editionsCount: number;
}

export interface SubjectDependencyCounts {
  questionsCount: number;
  topicsCount: number;
  syllabiCount: number;
}

export interface TopicDependencyCounts {
  questionsCount: number;
  childTopicsCount: number;
}
