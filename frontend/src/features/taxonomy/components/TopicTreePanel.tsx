'use client';

import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  FolderPlus,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import type { SubjectRow, TopicRow, TopicTreeNode } from '../types/taxonomy.types';
import { buildTopicTree } from '../utils/taxonomyRules';

interface TopicTreePanelProps {
  subjects: SubjectRow[];
  topics: TopicRow[];
  onAddSubject: () => void;
  onEditSubject: (subject: SubjectRow) => void;
  onDeleteSubject: (subject: SubjectRow) => void;
  onReorderSubject: (subjects: SubjectRow[], index: number, direction: 'up' | 'down') => void;
  onAddTopic: (subject: SubjectRow, parentTopic?: TopicRow) => void;
  onEditTopic: (topic: TopicRow) => void;
  onDeleteTopic: (topic: TopicRow) => void;
  onReorderTopic: (siblings: TopicRow[], index: number, direction: 'up' | 'down') => void;
}

export function TopicTreePanel({
  subjects,
  topics,
  onAddSubject,
  onEditSubject,
  onDeleteSubject,
  onReorderSubject,
  onAddTopic,
  onEditTopic,
  onDeleteTopic,
  onReorderTopic,
}: TopicTreePanelProps) {
  const [collapsedSubjects, setCollapsedSubjects] = useState<Record<string, boolean>>({});
  const [collapsedTopics, setCollapsedTopics] = useState<Record<string, boolean>>({});

  function toggleSubject(subjectId: string) {
    setCollapsedSubjects((prev) => ({ ...prev, [subjectId]: !prev[subjectId] }));
  }

  function toggleTopic(topicId: string) {
    setCollapsedTopics((prev) => ({ ...prev, [topicId]: !prev[topicId] }));
  }

  function renderTopicNodes(
    nodes: TopicTreeNode[],
    subject: SubjectRow,
    depth = 0
  ): React.ReactNode {
    return (
      <ul className={depth === 0 ? 'space-y-2' : 'mt-2 space-y-2 border-l-2 border-[var(--border-default)] pl-3 sm:pl-4'}>
        {nodes.map((node, index) => {
          const hasChildren = node.children.length > 0;
          const isCollapsed = Boolean(collapsedTopics[node.id]);

          return (
            <li key={node.id}>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2">
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  {hasChildren ? (
                    <button
                      type="button"
                      onClick={() => toggleTopic(node.id)}
                      aria-label={isCollapsed ? 'বিস্তার করুন' : 'সংকুচিত করুন'}
                      className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]"
                    >
                      {isCollapsed ? (
                        <ChevronRight className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </button>
                  ) : (
                    <span className="inline-block h-2 w-2 shrink-0 rounded-full bg-[var(--color-primary-light)]" />
                  )}

                  <div className="min-w-0">
                    <div className="truncate text-[15px] font-medium text-[var(--text-primary)]">
                      {node.name_bn}
                    </div>
                    {node.name_en ? (
                      <div className="truncate text-xs text-[var(--text-muted)]">{node.name_en}</div>
                    ) : null}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onAddTopic(subject, node)}
                    title="সাবটপিক যোগ করুন"
                    className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-[var(--border-default)] px-2.5 text-xs font-semibold text-[var(--color-primary-hover)] hover:bg-[var(--color-primary-soft)]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>সাবটপিক</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onReorderTopic(nodes, index, 'up')}
                    disabled={index === 0}
                    aria-label={`${node.name_bn} উপরে নিন`}
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] disabled:opacity-35"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onReorderTopic(nodes, index, 'down')}
                    disabled={index === nodes.length - 1}
                    aria-label={`${node.name_bn} নিচে নিন`}
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] disabled:opacity-35"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onEditTopic(node)}
                    aria-label={`${node.name_bn} রিনেম করুন`}
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteTopic(node)}
                    aria-label={`${node.name_bn} মুছুন`}
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--color-error-bg)] hover:text-[var(--color-error)]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {hasChildren && !isCollapsed ? renderTopicNodes(node.children, subject, depth + 1) : null}
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-base font-semibold text-[var(--text-primary)]">
            বিষয়, টপিক ও সাবটপিক ট্রি
          </h3>
          <p className="text-xs text-[var(--text-secondary)]">
            মোট {subjects.length}টি বিষয় ও {topics.length}টি টপিক
          </p>
        </div>
        <button
          type="button"
          onClick={onAddSubject}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg bg-[var(--color-primary)] px-4 text-sm font-semibold text-white hover:bg-[var(--color-primary-hover)] sm:w-auto"
        >
          <FolderPlus className="h-4 w-4" />
          <span>নতুন বিষয় যোগ করুন</span>
        </button>
      </div>

      {subjects.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-muted)] p-6 text-center text-sm text-[var(--text-secondary)]">
          এখনো কোনো বিষয় যোগ করা হয়নি।
        </div>
      ) : (
        <div className="space-y-3">
          {subjects.map((subject, index) => {
            const topicTree = buildTopicTree(topics, subject.id);
            const isCollapsed = Boolean(collapsedSubjects[subject.id]);

            return (
              <div
                key={subject.id}
                className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-muted)]/60 p-3 sm:p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => toggleSubject(subject.id)}
                    className="flex min-h-[44px] min-w-0 flex-1 items-center gap-2 text-left"
                  >
                    {isCollapsed ? (
                      <ChevronRight className="h-5 w-5 shrink-0 text-[var(--text-secondary)]" />
                    ) : (
                      <ChevronDown className="h-5 w-5 shrink-0 text-[var(--text-secondary)]" />
                    )}
                    <div className="min-w-0">
                      <div className="truncate text-base font-semibold text-[var(--text-primary)]">
                        {subject.name_bn}
                      </div>
                      {subject.name_en ? (
                        <div className="truncate text-xs text-[var(--text-muted)]">
                          {subject.name_en}
                        </div>
                      ) : null}
                    </div>
                  </button>

                  <div className="flex flex-wrap items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onAddTopic(subject)}
                      className="inline-flex min-h-[44px] items-center gap-1 rounded-lg bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--color-primary-hover)] ring-1 ring-[var(--border-default)] hover:bg-[var(--color-primary-soft)]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>টপিক যোগ</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onReorderSubject(subjects, index, 'up')}
                      disabled={index === 0}
                      aria-label={`${subject.name_bn} উপরে নিন`}
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] disabled:opacity-35"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onReorderSubject(subjects, index, 'down')}
                      disabled={index === subjects.length - 1}
                      aria-label={`${subject.name_bn} নিচে নিন`}
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] disabled:opacity-35"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditSubject(subject)}
                      aria-label={`${subject.name_bn} সম্পাদনা`}
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteSubject(subject)}
                      aria-label={`${subject.name_bn} মুছুন`}
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--color-error-bg)] hover:text-[var(--color-error)]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {!isCollapsed ? (
                  <div className="mt-3">
                    {topicTree.length === 0 ? (
                      <p className="rounded-lg border border-dashed border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-3 text-xs text-[var(--text-muted)]">
                        এই বিষয়ে এখনো কোনো টপিক নেই।
                      </p>
                    ) : (
                      renderTopicNodes(topicTree, subject)
                    )}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
