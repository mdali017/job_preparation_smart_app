import fs from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import { readImageWithGemini } from '../core/ai/geminiClient.js';
import {
  addScores,
  buildExtractionPrompt,
  parseExtraction,
  scoreExtraction,
  sourceTypeSchema,
  type ExtractionScore,
} from '../modules/imports/index.js';

/**
 * `npm run benchmark`: reads the photos in benchmark/fixtures with the real AI model and
 * compares them with the hand-typed answers beside them. It never touches the database.
 */
const FIXTURES = path.resolve('benchmark/fixtures');
const REPORT = path.resolve('benchmark/report.md');

const fixtureSchema = z.object({
  image: z.string().min(1),
  kind: z.enum(['clean', 'phone', 'scan']),
  source_type: sourceTypeSchema,
  questions: z
    .array(
      z.object({
        q_no: z.number().int().nullable(),
        question_text: z.string().min(1),
        options: z.array(z.string()).length(4),
        correct_option: z.enum(['a', 'b', 'c', 'd']).nullable(),
      })
    )
    .min(1),
});

const percent = (part: number, whole: number) =>
  whole === 0 ? '–' : `${((100 * part) / whole).toFixed(1)}%`;
const average = (values: readonly number[]) =>
  values.length === 0 ? '–' : (values.reduce((a, b) => a + b, 0) / values.length).toFixed(2);

function tableRow(name: string, s: ExtractionScore): string {
  return `| ${[
    name,
    `${s.found}/${s.expected} (${percent(s.found, s.expected)})`,
    percent(s.exactText, s.found),
    percent(s.similarity, s.found),
    percent(s.rightOptions, s.options),
    percent(s.rightAnswers, s.answers),
    average(s.confidenceWhenRight),
    average(s.confidenceWhenWrong),
  ].join(' | ')} |`;
}

const HEADER = [
  '| File | Found | Exact text | Text similarity | Options | Answers | Confidence (right) | Confidence (wrong) |',
  '| --- | --- | --- | --- | --- | --- | --- | --- |',
];

const files = (await fs.readdir(FIXTURES)).filter((name) => name.endsWith('.json')).sort();
if (files.length === 0) {
  console.error('No fixtures yet. See benchmark/README.md for how to add one.');
  process.exit(1);
}

const results: Array<{ name: string; kind: string; score: ExtractionScore }> = [];
const failures: string[] = [];
const models = new Set<string>();
for (const name of files) {
  try {
    const fixture = fixtureSchema.parse(JSON.parse(await fs.readFile(path.join(FIXTURES, name), 'utf8')));
    const image = await fs.readFile(path.join(FIXTURES, fixture.image));
    const answer = await readImageWithGemini(buildExtractionPrompt(fixture.source_type), {
      base64: image.toString('base64'),
      mimeType: fixture.image.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg',
    });
    models.add(answer.model);
    const score = scoreExtraction(fixture.questions, parseExtraction(answer.text).questions);
    results.push({ name, kind: fixture.kind, score });
    console.log(tableRow(name, score));
  } catch (error) {
    failures.push(`${name}: ${error instanceof Error ? error.message : String(error)}`);
    console.error('FAILED', failures.at(-1));
  }
}

const kinds = [...new Set(results.map((r) => r.kind))];
const cell = (text: string) => text.replaceAll('|', '\\|').replaceAll('\n', ' ');
const report = [
  '# Extraction accuracy',
  '',
  `Model: ${[...models].join(', ')} · ${new Date().toISOString().slice(0, 10)}`,
  '',
  ...HEADER,
  ...results.map((r) => tableRow(r.name, r.score)),
  ...kinds.map((kind) =>
    tableRow(
      `**All ${kind}**`,
      addScores(results.filter((r) => r.kind === kind).map((r) => r.score))
    )
  ),
  tableRow('**Total**', addScores(results.map((r) => r.score))),
  '',
  ...(failures.length > 0 ? ['## Files that could not be read', '', ...failures.map((f) => `- ${f}`), ''] : []),
  '## Every mismatch',
  '',
  '| File | Question | Part | Expected | Read |',
  '| --- | --- | --- | --- | --- |',
  ...results.flatMap((r) =>
    r.score.mismatches.map(
      (m) => `| ${r.name} | ${m.q_no ?? '–'} | ${m.field} | ${cell(m.expected)} | ${cell(m.actual)} |`
    )
  ),
  '',
].join('\n');
await fs.writeFile(REPORT, report, 'utf8');
console.log(`Report: ${REPORT}`);
if (failures.length > 0) process.exitCode = 1;
