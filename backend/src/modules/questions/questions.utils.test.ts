import { describe, expect, it } from 'vitest';
import {
  computeQuestionTextHash,
  normalizeQuestionSegment,
  validateQuestionBusinessRules,
} from './questions.utils.js';

describe('question text normalization and hashing (Bangla & English)', () => {
  it('1. converts Bangla digits (০-৯) to English digits (0-9)', () => {
    expect(normalizeQuestionSegment('১৯৭১ সালের ২৬শে মার্চ')).toBe('1971 সালের 26শে মার্চ');
    expect(normalizeQuestionSegment('৪৫তম বিসিএস প্রশ্ন ১২')).toBe('45তম বিসিএস প্রশ্ন 12');
  });

  it('2. strips Bangla dari (।), curly quotes, and punctuation while preserving conjuncts', () => {
    const a = normalizeQuestionSegment('‘ইত্যাদি’ শব্দের সঠিক সন্ধি বিচ্ছেদ কোনটি?');
    const b = normalizeQuestionSegment('ইত্যাদি শব্দের সঠিক সন্ধি বিচ্ছেদ কোনটি।');
    expect(a).toBe('ইত্যাদি শব্দের সঠিক সন্ধি বিচ্ছেদ কোনটি');
    expect(a).toBe(b);
  });

  it('3. preserves Bangla vowel signs and conjuncts (ক্ষ, জ্ঞ, ঞ্জ, ত্র)', () => {
    expect(normalizeQuestionSegment('‘ক্ষ’ ও ‘জ্ঞ’ যুক্তবর্ণ ও সংস্কৃতি!')).toBe(
      'ক্ষ ও জ্ঞ যুক্তবর্ণ ও সংস্কৃতি'
    );
  });

  it('4. normalizes Unicode NFD decomposed characters into NFC', () => {
    const nfc = 'বাংলাদেশ ও স্বাধীনতা'.normalize('NFC');
    const nfd = 'বাংলাদেশ ও স্বাধীনতা'.normalize('NFD');
    expect(normalizeQuestionSegment(nfc)).toBe(normalizeQuestionSegment(nfd));
  });

  it('5. collapses extra spaces, tabs, and newlines', () => {
    expect(normalizeQuestionSegment('  রবীন্দ্রনাথ\n\tঠাকুর   কত  সালে  ')).toBe(
      'রবীন্দ্রনাথ ঠাকুর কত সালে'
    );
  });

  it('6. lowercases English words and strips English punctuation', () => {
    expect(normalizeQuestionSegment('What is the CAPITAL of Bangladesh?! (Choose one.)')).toBe(
      'what is the capital of bangladesh choose one'
    );
  });

  it('7. handles mixed Bangla-English technical/ICT strings consistently', () => {
    const a = normalizeQuestionSegment('HTTP-এর পূর্ণরূপ কী? (Port: ৮০)');
    const b = normalizeQuestionSegment('http এর পূর্ণরূপ কী Port 80');
    expect(normalizeQuestionSegment(a)).toBe(normalizeQuestionSegment(b));
  });

  it('8. produces identical SHA-256 text_hash for punctuation/digit/case variants', () => {
    const hash1 = computeQuestionTextHash('‘বাংলাদেশ’ স্বাধীন হয় কত সালে?', [
      '১৯৭১ সালে',
      '১৯৫২ সালে',
      '১৯৬৯ সালে',
      '১৯৭০ সালে',
    ]);
    const hash2 = computeQuestionTextHash('বাংলাদেশ স্বাধীন হয় কত সালে।', [
      '1971 সালে!',
      '1952 সালে',
      '1969 সালে',
      '1970 সালে',
    ]);
    expect(hash1).toHaveLength(64);
    expect(hash1).toBe(hash2);
  });

  it('9. produces different SHA-256 text_hash when option text changes', () => {
    const hash1 = computeQuestionTextHash('Select the synonym of Vivid:', [
      'Clear',
      'Dull',
      'Weak',
      'Silent',
    ]);
    const hash2 = computeQuestionTextHash('Select the synonym of Vivid:', [
      'Bright',
      'Dull',
      'Weak',
      'Silent',
    ]);
    expect(hash1).not.toBe(hash2);
  });
});

describe('question validation rules', () => {

  it('blocks duplicate options (even with casing/whitespace differences)', () => {
    expect(() =>
      validateQuestionBusinessRules({
        question_text: 'Capital of Bangladesh?',
        options: ['Dhaka', 'dhaka ', 'Khulna', 'Sylhet'],
        correct_option: 'a',
        status: 'draft',
        answer_verified: false,
      })
    ).toThrowError(/আলাদা হতে হবে/);
  });

  it('blocks publishing without correct_option', () => {
    expect(() =>
      validateQuestionBusinessRules({
        question_text: 'Capital of Bangladesh?',
        options: ['Dhaka', 'Rajshahi', 'Khulna', 'Sylhet'],
        correct_option: null,
        status: 'published',
        answer_verified: true,
      })
    ).toThrowError(/সঠিক উত্তর/);
  });

  it('blocks publishing when answer_verified is false', () => {
    expect(() =>
      validateQuestionBusinessRules({
        question_text: 'Capital of Bangladesh?',
        options: ['Dhaka', 'Rajshahi', 'Khulna', 'Sylhet'],
        correct_option: 'a',
        status: 'published',
        answer_verified: false,
      })
    ).toThrowError(/answer_verified/);
  });
});
