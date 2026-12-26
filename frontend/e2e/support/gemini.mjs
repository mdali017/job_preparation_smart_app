// Fixed answers in place of the AI model, so the tests cost nothing and never vary.
import { createHash } from 'node:crypto';

/** What the "AI" reads from any uploaded page. */
export const IMPORTED_QUESTION = 'ই-টু-ই পরীক্ষার জন্য কোন ফুলটি বেছে নেওয়া হয়েছে?';
export const IMPORTED_NOTE = 'ই-টু-ই পরীক্ষার নোট';

const PAGE = {
  page_type: 'questions',
  printed_page_no: null,
  sections: [
    {
      title_bn: IMPORTED_NOTE,
      title_en: null,
      importance: 1,
      summary: 'নমুনা সারাংশ',
      blocks: [{ type: 'facts', title: null, items: [{ label: 'সাল', value: 'ঘটেছিল **১৯৭১** সালে' }] }],
    },
  ],
  questions: [
    {
      q_no: 1,
      section_title: null,
      question_text: IMPORTED_QUESTION,
      options: ['গোলাপ', 'শাপলা', 'জবা', 'বেলি'],
      correct_option: 'b',
      exam_tags: [],
      confidence: 0.95,
      continues_previous: false,
    },
  ],
  loose_answers: [],
};

const DRAFT = {
  summary: 'খসড়া সারাংশ',
  blocks: [
    { type: 'heading', text: 'অবশ্যই পড়ুন' },
    { type: 'bullets', items: ['দ্বিতীয়টি **সঠিক**, এটি বারবার এসেছে'], sources: [1] },
  ],
};

export function answerGemini(path, body) {
  if (path.endsWith(':batchEmbedContents')) {
    return {
      // Different texts get unrelated vectors; the same text always gets the same one.
      embeddings: body.requests.map(({ content }) => {
        const seed = createHash('sha256').update(content.parts[0].text).digest();
        return { values: Array.from({ length: 1536 }, (_, i) => seed[i % 32] - 127 + (i % 7)) };
      }),
    };
  }
  const hasImage = body.input.some((part) => part.type === 'image');
  return {
    steps: [
      {
        type: 'model_output',
        content: [{ type: 'text', text: JSON.stringify(hasImage ? PAGE : DRAFT) }],
      },
    ],
    usage: { total_input_tokens: 1, total_output_tokens: 1 },
  };
}
