import { describe, expect, it } from 'vitest';
import {
  computeQuestionTextHash,
  normalizeQuestionSegment,
  validateQuestionForSave,
} from './questionRules';

describe('frontend question normalization and SHA-256 text_hash', () => {
  it('1. converts Bangla digits (০-৯) to English digits (0-9)', () => {
    expect(normalizeQuestionSegment('১৯৫২ সালের ২১শে ফেব্রুয়ারি')).toBe('1952 সালের 21শে ফেব্রুয়ারি');
  });

  it('2. strips Bangla dari (।) and quotation marks', () => {
    expect(normalizeQuestionSegment('‘সিংহাসন’ কোন সমাস?')).toBe('সিংহাসন কোন সমাস');
    expect(normalizeQuestionSegment('সিংহাসন কোন সমাস।')).toBe('সিংহাসন কোন সমাস');
  });

  it('3. preserves Bangla conjuncts and vowel marks (ক্ষ, জ্ঞ, ঞ্জ)', () => {
    expect(normalizeQuestionSegment('‘ক্ষ’ যুক্তবর্ণ ও বিজ্ঞান!')).toBe('ক্ষ যুক্তবর্ণ ও বিজ্ঞান');
  });

  it('4. normalizes Unicode NFC vs NFD strings identically', () => {
    const nfc = 'আমার সোনার বাংলা'.normalize('NFC');
    const nfd = 'আমার সোনার বাংলা'.normalize('NFD');
    expect(normalizeQuestionSegment(nfc)).toBe(normalizeQuestionSegment(nfd));
  });

  it('5. collapses extra spaces, newlines, and tabs', () => {
    expect(normalizeQuestionSegment('  বাংলা\tভাষার   ইতিহাস \n কবে  ')).toBe(
      'বাংলা ভাষার ইতিহাস কবে'
    );
  });

  it('6. lowercases English text and strips punctuation', () => {
    expect(normalizeQuestionSegment('WHO wrote "Gitanjali"?!')).toBe('who wrote gitanjali');
  });

  it('7. normalizes mixed Bangla + English strings consistently', () => {
    expect(normalizeQuestionSegment('CPU-এর পূর্ণরূপ কী? (৪টি)')).toBe('cpu এর পূর্ণরূপ কী 4টি');
  });

  it('8. generates identical SHA-256 text_hash across Bangla punctuation and digit variants', async () => {
    const hashA = await computeQuestionTextHash('‘ইত্যাদি’ শব্দের সন্ধি বিচ্ছেদ কী?', [
      'ইতি + আদি',
      'ইত + আদি',
      'ইতি + যাদি',
      'ইৎ + আদি',
    ]);
    const hashB = await computeQuestionTextHash('ইত্যাদি শব্দের সন্ধি বিচ্ছেদ কী।', [
      'ইতি আদি',
      'ইত আদি',
      'ইতি যাদি',
      'ইৎ আদি',
    ]);
    expect(hashA).toHaveLength(64);
    expect(hashA).toBe(hashB);
  });

  it('9. generates identical SHA-256 text_hash for English casing differences', async () => {
    const hashA = await computeQuestionTextHash('What is the capital of Bangladesh?', [
      'Dhaka',
      'Chattogram',
      'Khulna',
      'Sylhet',
    ]);
    const hashB = await computeQuestionTextHash('what is the capital of bangladesh', [
      'dhaka',
      'chattogram',
      'khulna',
      'sylhet',
    ]);
    expect(hashA).toBe(hashB);
  });
});

describe('question editor validation rules', () => {
  it('blocks fewer than 4 non-empty options', () => {
    expect(
      validateQuestionForSave({
        question_text: 'প্রশ্ন',
        options: ['ক', 'খ', 'গ', ''],
        correct_option: 'a',
        status: 'draft',
        answer_verified: false,
      })
    ).toContain('খালি');
  });

  it('blocks duplicate options', () => {
    expect(
      validateQuestionForSave({
        question_text: 'Capital?',
        options: ['Dhaka', 'dhaka', 'Khulna', 'Sylhet'],
        correct_option: 'a',
        status: 'draft',
        answer_verified: false,
      })
    ).toContain('স্বতন্ত্র');
  });

  it('blocks publishing without correct_option or answer_verified', () => {
    expect(
      validateQuestionForSave({
        question_text: 'প্রশ্ন',
        options: ['অপশন ১', 'অপশন ২', 'অপশন ৩', 'অপশন ৪'],
        correct_option: null,
        status: 'published',
        answer_verified: true,
      })
    ).toContain('সঠিক উত্তর');

    expect(
      validateQuestionForSave({
        question_text: 'প্রশ্ন',
        options: ['অপশন ১', 'অপশন ২', 'অপশন ৩', 'অপশন ৪'],
        correct_option: 'a',
        status: 'published',
        answer_verified: false,
      })
    ).toContain('answer_verified');
  });
});
