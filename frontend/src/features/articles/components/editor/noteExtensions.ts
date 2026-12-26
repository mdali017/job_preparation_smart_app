import { Extension, mergeAttributes, Node, wrappingInputRule } from '@tiptap/core';
import { Blockquote } from '@tiptap/extension-blockquote';
import { Heading } from '@tiptap/extension-heading';
import { Highlight } from '@tiptap/extension-highlight';
import { ListItem, OrderedList } from '@tiptap/extension-list';
import { Subscript } from '@tiptap/extension-subscript';
import { Superscript } from '@tiptap/extension-superscript';
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table';
import { TextAlign } from '@tiptap/extension-text-align';
import { Placeholder } from '@tiptap/extensions';
import { StarterKit } from '@tiptap/starter-kit';
import { HEADING_LEVEL } from '../../utils/noteDoc';

/** Only what `docToBlocks` can store is allowed in, so nothing typed or pasted is lost on save. */
const CheckNote = Extension.create({
  name: 'checkNote',
  addGlobalAttributes() {
    return [
      {
        types: ['paragraph', 'heading', 'bulletList', 'orderedList', 'callout', 'blockquote', 'table'],
        attributes: {
          checkNote: {
            default: null,
            keepOnSplit: false,
            parseHTML: (element) => element.getAttribute('data-check-note'),
            renderHTML: ({ checkNote }) => (checkNote ? { 'data-check-note': checkNote } : {}),
          },
        },
      },
    ];
  },
});

const Callout = Node.create({
  name: 'callout',
  group: 'block',
  content: 'paragraph+',
  defining: true,
  addAttributes() {
    return {
      tone: {
        default: 'important',
        parseHTML: (element) => element.getAttribute('data-callout'),
        renderHTML: ({ tone }) => ({ 'data-callout': tone }),
      },
    };
  },
  parseHTML: () => [{ tag: 'div[data-callout]' }],
  renderHTML: ({ HTMLAttributes }) => ['div', HTMLAttributes, 0],
});

/** Word and web pages use any level; a note has a heading and a subheading. */
const NoteHeading = Heading.extend({
  parseHTML: () => [
    ...['h1', 'h2', 'h3'].map((tag) => ({ tag, attrs: { level: HEADING_LEVEL[1] } })),
    ...['h4', 'h5', 'h6'].map((tag) => ({ tag, attrs: { level: HEADING_LEVEL[2] } })),
  ],
}).configure({ levels: [HEADING_LEVEL[1], HEADING_LEVEL[2]] });

/** "১. " starts a numbered list, as "1. " does. */
const NoteOrderedList = OrderedList.extend({
  addInputRules() {
    return [
      ...(this.parent?.() ?? []),
      wrappingInputRule({ find: /^([০-৯]+)[.)]\s$/, type: this.type }),
    ];
  },
});

const NoteTable = Table.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      kind: {
        default: 'table',
        parseHTML: (element) => element.getAttribute('data-kind') ?? 'table',
        renderHTML: ({ kind }) => ({ 'data-kind': kind }),
      },
    };
  },
  renderHTML({ HTMLAttributes }) {
    return ['div', { class: 'note-table' }, ['table', mergeAttributes(HTMLAttributes), ['tbody', 0]]];
  },
});

export const noteExtensions = [
  StarterKit.configure({
    heading: false,
    blockquote: false,
    listItem: false,
    orderedList: false,
    code: false,
    codeBlock: false,
    horizontalRule: false,
    link: false,
    strike: false,
  }),
  NoteHeading,
  NoteOrderedList,
  ListItem.extend({ content: 'paragraph' }),
  Blockquote.extend({ content: 'paragraph+' }),
  Callout,
  NoteTable,
  TableRow,
  TableHeader.extend({ content: 'paragraph+' }),
  TableCell.extend({ content: 'paragraph+' }),
  Highlight,
  Superscript,
  Subscript,
  TextAlign.configure({ types: ['heading', 'paragraph'], alignments: ['left', 'center'] }),
  CheckNote,
  Placeholder.configure({ placeholder: 'এখানে বইয়ের মতো করে লিখুন…' }),
];
