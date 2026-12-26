'use client';

import { useId, useState } from 'react';
import { Plus } from 'lucide-react';
import { useGetQuestionMetadataQuery } from '@/features/questions/api/questionsApi';
import { useCreateTopicMutation } from '../api/taxonomyApi';
import { findTopicByName, indentedTopicName } from '../utils/taxonomyRules';
import { errorText } from '@/lib/backendQuery';
import { Button, ErrorNote, FIELD, LABEL } from '@/components/ui/formControls';

interface TopicPickerProps {
  topicId: string | null;
  /** Subject of the import; new topics are created under it. */
  subjectId: string | null;
  suggestedName?: string;
  onChange: (topic: { topic_id: string | null; subject_id: string | null }) => void;
}

export function TopicPicker({ topicId, subjectId, suggestedName = '', onChange }: TopicPickerProps) {
  const id = useId();
  const { data: meta } = useGetQuestionMetadataQuery();
  const [createTopic, { isLoading }] = useCreateTopicMutation();
  const [newName, setNewName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reused, setReused] = useState<string | null>(null);

  const subjects = (meta?.subjects ?? []).toSorted(
    (a, b) => Number(b.id === subjectId) - Number(a.id === subjectId)
  );
  const newTopicSubject =
    meta?.topics.find((t) => t.id === topicId)?.subject_id ?? subjectId ?? subjects[0]?.id;

  async function handleCreate() {
    if (!newName?.trim() || !newTopicSubject) return;
    setError(null);
    const known = findTopicByName(meta?.topics ?? [], newTopicSubject, newName);
    if (known) {
      setReused(known.name_bn);
      setNewName(null);
      onChange({ topic_id: known.id, subject_id: known.subject_id });
      return;
    }
    try {
      const topic = await createTopic({ subject_id: newTopicSubject, name_bn: newName }).unwrap();
      setNewName(null);
      onChange({ topic_id: topic.id, subject_id: topic.subject_id });
    } catch (err) {
      setError(errorText(err, 'টপিক যোগ করা যায়নি।'));
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <label htmlFor={id} className={LABEL}>
            টপিক
          </label>
          <select
            id={id}
            value={topicId ?? ''}
            onChange={(event) => {
              setReused(null);
              const topic = meta?.topics.find((t) => t.id === event.target.value);
              onChange({
                topic_id: topic?.id ?? null,
                subject_id: topic?.subject_id ?? subjectId,
              });
            }}
            className={FIELD}
          >
            <option value="">টপিক নির্বাচন করুন</option>
            {subjects.map((subject) => {
              const topics = meta?.topics.filter((t) => t.subject_id === subject.id) ?? [];
              return topics.length > 0 ? (
                <optgroup key={subject.id} label={subject.name_bn}>
                  {topics.map((topic) => (
                    <option key={topic.id} value={topic.id}>
                      {indentedTopicName(topic)}
                    </option>
                  ))}
                </optgroup>
              ) : null;
            })}
          </select>
        </div>
        {newName === null ? (
          <Button
            onClick={() => {
              setReused(null);
              setNewName(suggestedName);
            }}
          >
            <Plus aria-hidden="true" className="h-4 w-4" />
            নতুন
          </Button>
        ) : null}
      </div>

      {newName !== null ? (
        <div className="flex flex-wrap items-end gap-2 rounded-lg bg-[var(--bg-muted)] p-3">
          <div className="min-w-[12rem] flex-1">
            <label htmlFor={`${id}-new`} className={LABEL}>
              নতুন টপিকের নাম
            </label>
            <input
              id={`${id}-new`}
              value={newName}
              onChange={(event) => setNewName(event.target.value)}
              className={FIELD}
            />
          </div>
          <Button look="primary" busy={isLoading} disabled={!newName.trim()} onClick={handleCreate}>
            যোগ করুন
          </Button>
          <Button onClick={() => setNewName(null)}>বাদ দিন</Button>
        </div>
      ) : null}
      {reused ? (
        <p role="status" className="text-sm text-[var(--text-secondary)]">
          “{reused}” টপিকটি আগে থেকেই আছে, তাই সেটিই বেছে নেওয়া হলো।
        </p>
      ) : null}
      <ErrorNote>{error}</ErrorNote>
    </div>
  );
}
