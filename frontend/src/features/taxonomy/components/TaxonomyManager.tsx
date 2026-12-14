'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowLeft, CheckCircle2, FolderTree, Table2 } from 'lucide-react';
import {
  useCreateExamMutation,
  useCreateSubjectMutation,
  useCreateTopicMutation,
  useDeleteExamMutation,
  useDeleteSubjectMutation,
  useDeleteSyllabusMutation,
  useDeleteTopicMutation,
  useGetTaxonomyTreeQuery,
  useReorderSubjectsMutation,
  useReorderTopicsMutation,
  useUpdateExamMutation,
  useUpdateSubjectMutation,
  useUpdateTopicMutation,
  useUpsertSyllabusMutation,
} from '../api/taxonomyApi';
import type { ExamRow, SubjectRow, TopicRow } from '../types/taxonomy.types';
import { swapSortOrderPair } from '../utils/taxonomyRules';
import { ExamListPanel } from './ExamListPanel';
import { ExamSyllabusEditor } from './ExamSyllabusEditor';
import { NodeFormModal, type NodeFormValues } from './NodeFormModal';
import { TaxonomySkeleton } from './TaxonomySkeleton';
import { TopicTreePanel } from './TopicTreePanel';

type ModalState =
  | { type: 'closed' }
  | { type: 'create-exam' }
  | { type: 'edit-exam'; exam: ExamRow }
  | { type: 'create-subject' }
  | { type: 'edit-subject'; subject: SubjectRow }
  | { type: 'create-topic'; subject: SubjectRow; parentTopic?: TopicRow }
  | { type: 'edit-topic'; topic: TopicRow };

function extractErrorMessage(err: unknown, fallback: string): string {
  if (typeof err === 'object' && err !== null && 'data' in err) {
    const data = (err as { data?: unknown }).data;
    if (typeof data === 'string' && data.trim()) return data;
  }
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

export function TaxonomyManager() {
  const { data, isLoading, isError, error, refetch } = useGetTaxonomyTreeQuery();

  const [createExam, { isLoading: creatingExam }] = useCreateExamMutation();
  const [updateExam, { isLoading: updatingExam }] = useUpdateExamMutation();
  const [deleteExam] = useDeleteExamMutation();

  const [createSubject, { isLoading: creatingSubject }] = useCreateSubjectMutation();
  const [updateSubject, { isLoading: updatingSubject }] = useUpdateSubjectMutation();
  const [reorderSubjects] = useReorderSubjectsMutation();
  const [deleteSubject] = useDeleteSubjectMutation();

  const [createTopic, { isLoading: creatingTopic }] = useCreateTopicMutation();
  const [updateTopic, { isLoading: updatingTopic }] = useUpdateTopicMutation();
  const [reorderTopics] = useReorderTopicsMutation();
  const [deleteTopic] = useDeleteTopicMutation();

  const [upsertSyllabus] = useUpsertSyllabusMutation();
  const [deleteSyllabus] = useDeleteSyllabusMutation();

  const [selectedExamId, setSelectedExamId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'tree' | 'syllabus'>('tree');
  const [modal, setModal] = useState<ModalState>({ type: 'closed' });
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(
    null
  );

  useEffect(() => {
    if (!selectedExamId && data?.exams.length) {
      setSelectedExamId(data.exams[0]?.id ?? null);
    }
  }, [data?.exams, selectedExamId]);

  const selectedExam = useMemo(
    () => data?.exams.find((exam) => exam.id === selectedExamId) ?? null,
    [data?.exams, selectedExamId]
  );

  const isMutatingModal =
    creatingExam || updatingExam || creatingSubject || updatingSubject || creatingTopic || updatingTopic;

  async function handleModalSubmit(values: NodeFormValues) {
    setFeedback(null);
    try {
      if (modal.type === 'create-exam') {
        const created = await createExam({
          name_bn: values.name_bn,
          name_en: values.name_en || null,
          description_bn: values.description_bn || null,
          sort_order: (data?.exams.length ?? 0) + 1,
        }).unwrap();
        setSelectedExamId(created.id);
        setFeedback({ kind: 'success', text: `‘${created.name_bn}’ পরীক্ষা যোগ করা হয়েছে।` });
      } else if (modal.type === 'edit-exam') {
        await updateExam({
          id: modal.exam.id,
          name_bn: values.name_bn,
          name_en: values.name_en || null,
          description_bn: values.description_bn || null,
        }).unwrap();
        setFeedback({ kind: 'success', text: 'পরীক্ষার তথ্য হালনাগাদ করা হয়েছে।' });
      } else if (modal.type === 'create-subject') {
        await createSubject({
          name_bn: values.name_bn,
          name_en: values.name_en || null,
          sort_order: (data?.subjects.length ?? 0) + 1,
        }).unwrap();
        setFeedback({ kind: 'success', text: `‘${values.name_bn}’ বিষয় যোগ করা হয়েছে।` });
      } else if (modal.type === 'edit-subject') {
        await updateSubject({
          id: modal.subject.id,
          name_bn: values.name_bn,
          name_en: values.name_en || null,
        }).unwrap();
        setFeedback({ kind: 'success', text: 'বিষয়ের নাম হালনাগাদ করা হয়েছে।' });
      } else if (modal.type === 'create-topic') {
        const siblingsCount = (data?.topics ?? []).filter(
          (t) =>
            t.subject_id === modal.subject.id &&
            t.parent_id === (modal.parentTopic?.id ?? null)
        ).length;

        await createTopic({
          subject_id: modal.subject.id,
          parent_id: modal.parentTopic?.id ?? null,
          name_bn: values.name_bn,
          name_en: values.name_en || null,
          sort_order: siblingsCount + 1,
        }).unwrap();
        setFeedback({ kind: 'success', text: `‘${values.name_bn}’ যোগ করা হয়েছে।` });
      } else if (modal.type === 'edit-topic') {
        await updateTopic({
          id: modal.topic.id,
          name_bn: values.name_bn,
          name_en: values.name_en || null,
        }).unwrap();
        setFeedback({ kind: 'success', text: 'টপিকের নাম হালনাগাদ করা হয়েছে।' });
      }

      setModal({ type: 'closed' });
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: extractErrorMessage(err, 'সংরক্ষণ করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।'),
      });
    }
  }

  async function handleDeleteExam(exam: ExamRow) {
    setFeedback(null);
    if (!window.confirm(`আপনি কি নিশ্চিত যে ‘${exam.name_bn}’ পরীক্ষাটি মুছে ফেলতে চান?`)) {
      return;
    }
    try {
      await deleteExam(exam.id).unwrap();
      if (selectedExamId === exam.id) {
        setSelectedExamId(null);
      }
      setFeedback({ kind: 'success', text: `‘${exam.name_bn}’ মুছে ফেলা হয়েছে।` });
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: extractErrorMessage(err, 'পরীক্ষা মুছে ফেলা যায়নি।'),
      });
    }
  }

  async function handleDeleteSubject(subject: SubjectRow) {
    setFeedback(null);
    if (!window.confirm(`আপনি কি নিশ্চিত যে ‘${subject.name_bn}’ বিষয়টি মুছে ফেলতে চান?`)) {
      return;
    }
    try {
      await deleteSubject(subject.id).unwrap();
      setFeedback({ kind: 'success', text: `‘${subject.name_bn}’ মুছে ফেলা হয়েছে।` });
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: extractErrorMessage(err, 'বিষয়টি মুছে ফেলা যায়নি।'),
      });
    }
  }

  async function handleDeleteTopic(topic: TopicRow) {
    setFeedback(null);
    if (!window.confirm(`আপনি কি নিশ্চিত যে ‘${topic.name_bn}’ টপিকটি মুছে ফেলতে চান?`)) {
      return;
    }
    try {
      await deleteTopic(topic.id).unwrap();
      setFeedback({ kind: 'success', text: `‘${topic.name_bn}’ মুছে ফেলা হয়েছে।` });
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: extractErrorMessage(err, 'টপিকটি মুছে ফেলা যায়নি।'),
      });
    }
  }

  async function handleReorderSubject(
    subjects: SubjectRow[],
    index: number,
    direction: 'up' | 'down'
  ) {
    const pair = swapSortOrderPair(subjects, index, direction);
    if (!pair) return;
    setFeedback(null);
    try {
      await reorderSubjects(pair).unwrap();
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: extractErrorMessage(err, 'বিষয়ের ক্রম পরিবর্তন করা যায়নি।'),
      });
    }
  }

  async function handleReorderTopic(siblings: TopicRow[], index: number, direction: 'up' | 'down') {
    const pair = swapSortOrderPair(siblings, index, direction);
    if (!pair) return;
    setFeedback(null);
    try {
      await reorderTopics(pair).unwrap();
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: extractErrorMessage(err, 'টপিকের ক্রম পরিবর্তন করা যায়নি।'),
      });
    }
  }

  const modalTitleAndValues = useMemo(() => {
    switch (modal.type) {
      case 'create-exam':
        return { title: 'নতুন পরীক্ষা যোগ করুন', showDescription: true };
      case 'edit-exam':
        return {
          title: 'পরীক্ষা সম্পাদনা করুন',
          showDescription: true,
          initialValues: {
            name_bn: modal.exam.name_bn,
            name_en: modal.exam.name_en ?? '',
            description_bn: modal.exam.description_bn ?? '',
          },
        };
      case 'create-subject':
        return { title: 'নতুন বিষয় যোগ করুন' };
      case 'edit-subject':
        return {
          title: 'বিষয় রিনেম করুন',
          initialValues: {
            name_bn: modal.subject.name_bn,
            name_en: modal.subject.name_en ?? '',
          },
        };
      case 'create-topic':
        return {
          title: modal.parentTopic ? 'নতুন সাবটপিক যোগ করুন' : 'নতুন টপিক যোগ করুন',
          subtitle: modal.parentTopic
            ? `${modal.subject.name_bn} → ${modal.parentTopic.name_bn}`
            : modal.subject.name_bn,
        };
      case 'edit-topic':
        return {
          title: 'টপিক রিনেম করুন',
          initialValues: {
            name_bn: modal.topic.name_bn,
            name_en: modal.topic.name_en ?? '',
          },
        };
      default:
        return { title: '' };
    }
  }, [modal]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href="/admin"
            className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-[var(--color-primary-hover)] hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>অ্যাডমিন প্যানেলে ফিরুন</span>
          </Link>
          <h1 className="text-2xl font-bold leading-[1.3] text-[var(--text-primary)] md:text-[2rem]">
            ট্যাক্সোনমি ও সিলেবাস ম্যানেজার
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            পরীক্ষা, বিষয়, টপিক-সাবটপিক ট্রি এবং প্রতিটি পরীক্ষার সিলেবাস মানবণ্টন পরিচালনা করুন।
          </p>
        </div>
      </div>

      {feedback ? (
        <div
          role={feedback.kind === 'error' ? 'alert' : 'status'}
          className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium ${
            feedback.kind === 'error'
              ? 'border-red-300 bg-[var(--color-error-bg)] text-[var(--color-error)]'
              : 'border-[var(--color-primary-border)] bg-[var(--color-primary-soft)] text-[var(--color-primary-active)]'
          }`}
        >
          {feedback.kind === 'error' ? (
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      ) : null}

      {isLoading ? (
        <TaxonomySkeleton />
      ) : isError || !data ? (
        <div className="rounded-xl border border-red-300 bg-[var(--color-error-bg)] p-5 text-sm text-[var(--color-error)]">
          <p className="font-semibold">ট্যাক্সোনমি লোড করতে সমস্যা হয়েছে।</p>
          <p className="mt-1">{extractErrorMessage(error, 'অনুগ্রহ করে আবার চেষ্টা করুন।')}</p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-3 inline-flex min-h-[44px] items-center rounded-lg bg-[var(--color-primary)] px-4 text-sm font-semibold text-white"
          >
            পুনরায় চেষ্টা করুন
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <ExamListPanel
              exams={data.exams}
              selectedExamId={selectedExamId}
              onSelectExam={setSelectedExamId}
              onAddExam={() => setModal({ type: 'create-exam' })}
              onEditExam={(exam) => setModal({ type: 'edit-exam', exam })}
              onDeleteExam={handleDeleteExam}
            />
          </div>

          <section className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 shadow-xs sm:p-6 lg:col-span-8">
            <div className="mb-5 flex flex-wrap gap-2 border-b border-[var(--border-default)] pb-3">
              <button
                type="button"
                onClick={() => setActiveTab('tree')}
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors ${
                  activeTab === 'tree'
                    ? 'bg-[var(--color-primary)] text-white'
                    : 'bg-[var(--bg-muted)] text-[var(--text-primary)] hover:bg-[var(--color-primary-soft)]'
                }`}
              >
                <FolderTree className="h-4 w-4" />
                <span>বিষয় ও টপিক ট্রি</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('syllabus')}
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors ${
                  activeTab === 'syllabus'
                    ? 'bg-[var(--color-primary)] text-white'
                    : 'bg-[var(--bg-muted)] text-[var(--text-primary)] hover:bg-[var(--color-primary-soft)]'
                }`}
              >
                <Table2 className="h-4 w-4" />
                <span>
                  সিলেবাস টেবিল {selectedExam ? `(${selectedExam.name_bn})` : ''}
                </span>
              </button>
            </div>

            {activeTab === 'tree' ? (
              <TopicTreePanel
                subjects={data.subjects}
                topics={data.topics}
                onAddSubject={() => setModal({ type: 'create-subject' })}
                onEditSubject={(subject) => setModal({ type: 'edit-subject', subject })}
                onDeleteSubject={handleDeleteSubject}
                onReorderSubject={handleReorderSubject}
                onAddTopic={(subject, parentTopic) =>
                  setModal(
                    parentTopic
                      ? { type: 'create-topic', subject, parentTopic }
                      : { type: 'create-topic', subject }
                  )
                }
                onEditTopic={(topic) => setModal({ type: 'edit-topic', topic })}
                onDeleteTopic={handleDeleteTopic}
                onReorderTopic={handleReorderTopic}
              />
            ) : (
              <ExamSyllabusEditor
                exam={selectedExam}
                subjects={data.subjects}
                syllabi={data.syllabi}
                onSaveRow={async (input) => {
                  setFeedback(null);
                  try {
                    await upsertSyllabus(input).unwrap();
                    setFeedback({ kind: 'success', text: 'সিলেবাস সংরক্ষণ করা হয়েছে।' });
                  } catch (err) {
                    setFeedback({
                      kind: 'error',
                      text: extractErrorMessage(err, 'সিলেবাস সংরক্ষণ করা যায়নি।'),
                    });
                  }
                }}
                onDeleteRow={async (id) => {
                  setFeedback(null);
                  try {
                    await deleteSyllabus(id).unwrap();
                    setFeedback({ kind: 'success', text: 'সিলেবাস থেকে বিষয় সরানো হয়েছে।' });
                  } catch (err) {
                    setFeedback({
                      kind: 'error',
                      text: extractErrorMessage(err, 'সিলেবাস থেকে সরানো যায়নি।'),
                    });
                  }
                }}
              />
            )}
          </section>
        </div>
      )}

      <NodeFormModal
        isOpen={modal.type !== 'closed'}
        title={modalTitleAndValues.title}
        {...(modalTitleAndValues.subtitle ? { subtitle: modalTitleAndValues.subtitle } : {})}
        {...(modalTitleAndValues.showDescription
          ? { showDescription: modalTitleAndValues.showDescription }
          : {})}
        {...(modalTitleAndValues.initialValues
          ? { initialValues: modalTitleAndValues.initialValues }
          : {})}
        submitting={isMutatingModal}
        onClose={() => setModal({ type: 'closed' })}
        onSubmit={handleModalSubmit}
      />
    </div>
  );
}
