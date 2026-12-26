-- =============================================================================
-- Migration 0018: Topics for every subject, and the exams' mark shares
-- =============================================================================
-- Plan:
--   1. Only Bangla had topics, so no other question could be sorted, practised or put in a
--      plan. Every subject gets its topics, following the BCS syllabus and the way the
--      guide books are divided.
--   2. The BCS shares were the old ones and added up to 180. They now follow the syllabus
--      published for the 50th BCS (200 marks), which has two more subjects.
--   3. The SI shares follow the 2021 rules: five parts of 50 marks each. That exam is mostly
--      written, so 20 questions per part only set the mix of a mock test.
--   4. The combined bank exam is new, and Petro-Bangla gets the shares of its 2016 rules.
--
--   This also runs on an empty database, before seed.sql, so it uses the seed's ids.
--   Nothing an editor has changed by hand is overwritten.
-- =============================================================================

INSERT INTO public.subjects (id, slug, name_bn, name_en, sort_order) VALUES
  ('20000000-0000-0000-0000-000000000001', 'bangla', 'বাংলা ভাষা ও সাহিত্য', 'Bangla', 1),
  ('20000000-0000-0000-0000-000000000002', 'english', 'ইংরেজি ভাষা ও সাহিত্য', 'English', 2),
  ('20000000-0000-0000-0000-000000000003', 'math', 'গাণিতিক যুক্তি', 'Mathematics', 3),
  ('20000000-0000-0000-0000-000000000004', 'gk', 'সাধারণ জ্ঞান (বাংলাদেশ ও আন্তর্জাতিক)', 'General Knowledge', 4),
  ('20000000-0000-0000-0000-000000000005', 'science', 'সাধারণ বিজ্ঞান', 'General Science', 5),
  ('20000000-0000-0000-0000-000000000006', 'mental-ability', 'মানসিক দক্ষতা', 'Mental Ability', 6),
  ('20000000-0000-0000-0000-000000000007', 'ict', 'কম্পিউটার ও তথ্য প্রযুক্তি', 'ICT', 7),
  ('20000000-0000-0000-0000-000000000008', 'geography', 'ভূগোল, পরিবেশ ও দুর্যোগ ব্যবস্থাপনা', 'Geography, Environment and Disaster Management', 8),
  ('20000000-0000-0000-0000-000000000009', 'ethics', 'নৈতিকতা, মূল্যবোধ ও সুশাসন', 'Ethics, Values and Good Governance', 9)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.exams (id, slug, name_bn, name_en, description_bn, sort_order) VALUES
  ('10000000-0000-0000-0000-000000000001', 'bcs', 'বিসিএস (BCS)', 'BCS Preliminary', 'বাংলাদেশ সিভিল সার্ভিস প্রিলিমিনারি পরীক্ষা', 1),
  ('10000000-0000-0000-0000-000000000002', 'si', 'সাব-ইন্সপেক্টর (SI)', 'Sub-Inspector (Police)', 'বাংলাদেশ পুলিশ সাব-ইন্সপেক্টর (নিরস্ত্র) নিয়োগ পরীক্ষা', 2),
  ('10000000-0000-0000-0000-000000000003', 'petro-bangla', 'পেট্রোবাংলা (Petro-Bangla)', 'Petro-Bangla', 'বাংলাদেশ তেল, গ্যাস ও খনিজসম্পদ কর্পোরেশনের নিয়োগ পরীক্ষা', 3),
  ('10000000-0000-0000-0000-000000000004', 'bank', 'সমন্বিত ব্যাংক (Bank)', 'Combined Bank Officer', 'ব্যাংকার্স সিলেকশন কমিটির সমন্বিত ব্যাংক নিয়োগের প্রিলিমিনারি পরীক্ষা', 4)
ON CONFLICT (slug) DO NOTHING;

-- Only the seed's old numbers are replaced: any other number was typed by an editor.
INSERT INTO public.exam_syllabi AS current (exam_id, subject_id, question_count, marks, sort_order)
SELECT e.id, s.id, share.question_count, share.marks, share.sort_order
FROM (VALUES
  ('bcs', 'bangla', 30, 30, 1),
  ('bcs', 'english', 30, 30, 2),
  ('bcs', 'math', 20, 20, 3),
  ('bcs', 'gk', 50, 50, 4),
  ('bcs', 'science', 15, 15, 5),
  ('bcs', 'mental-ability', 15, 15, 6),
  ('bcs', 'ict', 15, 15, 7),
  ('bcs', 'geography', 10, 10, 8),
  ('bcs', 'ethics', 15, 15, 9),
  ('si', 'bangla', 20, 50, 1),
  ('si', 'english', 20, 50, 2),
  ('si', 'math', 20, 50, 3),
  ('si', 'gk', 20, 50, 4),
  ('si', 'mental-ability', 20, 50, 5),
  ('bank', 'bangla', 25, 25, 1),
  ('bank', 'english', 25, 25, 2),
  ('bank', 'math', 20, 20, 3),
  ('bank', 'gk', 20, 20, 4),
  ('bank', 'ict', 10, 10, 5),
  ('petro-bangla', 'bangla', 25, 25, 1),
  ('petro-bangla', 'english', 25, 25, 2),
  ('petro-bangla', 'math', 25, 25, 3),
  ('petro-bangla', 'gk', 25, 25, 4)
) AS share(exam, subject, question_count, marks, sort_order)
JOIN public.exams e ON e.slug = share.exam
JOIN public.subjects s ON s.slug = share.subject
ON CONFLICT (exam_id, subject_id) DO UPDATE
  SET question_count = EXCLUDED.question_count, marks = EXCLUDED.marks
  WHERE (
    (SELECT slug FROM public.exams WHERE id = current.exam_id),
    (SELECT slug FROM public.subjects WHERE id = current.subject_id),
    current.question_count,
    current.marks
  ) IN (
    ('bcs', 'bangla', 35, 35), ('bcs', 'english', 35, 35), ('bcs', 'math', 15, 15),
    ('si', 'bangla', 25, 25), ('si', 'english', 25, 25), ('si', 'math', 20, 20), ('si', 'gk', 30, 30)
  );

-- Subject, topic above it, Bangla name, English name, place in the list.
DO $$
BEGIN
  -- Three rounds, because topics lie up to three levels deep and need the one above first.
  FOR level IN 1..3 LOOP
    INSERT INTO public.topics (subject_id, parent_id, name_bn, name_en, sort_order)
    SELECT s.id, above.id, item.name_bn, item.name_en, item.sort_order
    FROM (VALUES
    -- বাংলা ভাষা ও সাহিত্য
    ('bangla', NULL, 'বাংলা ব্যাকরণ', 'Bangla Grammar', 1),
    ('bangla', 'বাংলা ব্যাকরণ', 'ধ্বনি পরিবর্তন', 'Sound Change', 2),
    ('bangla', 'বাংলা ব্যাকরণ', 'ণত্ব ও ষত্ব বিধান', 'Natva and Shatva Rules', 3),
    ('bangla', 'বাংলা ব্যাকরণ', 'শব্দের উৎস ও শ্রেণিবিভাগ', 'Word Origin and Classes', 5),
    ('bangla', 'বাংলা ব্যাকরণ', 'উপসর্গ', 'Prefix', 6),
    ('bangla', 'বাংলা ব্যাকরণ', 'প্রকৃতি ও প্রত্যয়', 'Root and Suffix', 7),
    ('bangla', 'বাংলা ব্যাকরণ', 'পদ প্রকরণ', 'Parts of Speech (Bangla)', 9),
    ('bangla', 'বাংলা ব্যাকরণ', 'লিঙ্গ ও বচন', 'Gender and Number (Bangla)', 10),
    ('bangla', 'বাংলা ব্যাকরণ', 'ক্রিয়ার কাল ও ভাব', 'Tense and Mood (Bangla)', 11),
    ('bangla', 'বাংলা ব্যাকরণ', 'বাক্য প্রকরণ', 'Sentence (Bangla)', 13),
    ('bangla', 'বাংলা ব্যাকরণ', 'বাচ্য ও উক্তি', 'Voice and Narration (Bangla)', 14),
    ('bangla', 'বাংলা ব্যাকরণ', 'যতিচিহ্ন', 'Punctuation (Bangla)', 15),
    ('bangla', 'বাংলা ব্যাকরণ', 'ছন্দ ও অলংকার', 'Prosody and Rhetoric', 16),
    ('bangla', NULL, 'শব্দ ও বাক্যের ব্যবহার', 'Word and Sentence Usage', 2),
    ('bangla', 'শব্দ ও বাক্যের ব্যবহার', 'বানান ও বাক্য শুদ্ধি', 'Spelling and Sentence Correction (Bangla)', 1),
    ('bangla', 'শব্দ ও বাক্যের ব্যবহার', 'সমার্থক শব্দ', 'Synonyms (Bangla)', 2),
    ('bangla', 'শব্দ ও বাক্যের ব্যবহার', 'বিপরীত শব্দ', 'Antonyms (Bangla)', 3),
    ('bangla', 'শব্দ ও বাক্যের ব্যবহার', 'এক কথায় প্রকাশ', 'One Word Expression', 4),
    ('bangla', 'শব্দ ও বাক্যের ব্যবহার', 'বাগধারা ও প্রবাদ', 'Idioms and Proverbs (Bangla)', 5),
    ('bangla', 'শব্দ ও বাক্যের ব্যবহার', 'সমোচ্চারিত ভিন্নার্থক শব্দ', 'Homophones (Bangla)', 6),
    ('bangla', 'শব্দ ও বাক্যের ব্যবহার', 'পারিভাষিক শব্দ', 'Terminology', 7),
    ('bangla', 'শব্দ ও বাক্যের ব্যবহার', 'অনুবাদ (বাংলা)', 'Translation into Bangla', 8),
    ('bangla', NULL, 'বাংলা সাহিত্য', 'Bangla Literature', 3),
    ('bangla', 'বাংলা সাহিত্য', 'চর্যাপদ ও প্রাচীন যুগ', 'Charyapada and Old Period', 1),
    ('bangla', 'বাংলা সাহিত্য', 'মধ্যযুগের সাহিত্য', 'Medieval Literature', 2),
    ('bangla', 'বাংলা সাহিত্য', 'বাংলা গদ্যের উন্মেষ', 'Rise of Bangla Prose', 3),
    ('bangla', 'বাংলা সাহিত্য', 'রবীন্দ্রনাথ ঠাকুর', 'Rabindranath Tagore', 5),
    ('bangla', 'বাংলা সাহিত্য', 'কাজী নজরুল ইসলাম', 'Kazi Nazrul Islam', 6),
    ('bangla', 'বাংলা সাহিত্য', 'আধুনিক কবি ও কবিতা', 'Modern Poets and Poems', 7),
    ('bangla', 'বাংলা সাহিত্য', 'উপন্যাস ও ছোটগল্প', 'Novels and Short Stories', 8),
    ('bangla', 'বাংলা সাহিত্য', 'নাটক ও প্রবন্ধ', 'Drama and Essays', 9),
    ('bangla', 'বাংলা সাহিত্য', 'ভাষা আন্দোলন ও মুক্তিযুদ্ধের সাহিত্য', 'Literature of 1952 and 1971', 10),
    ('bangla', 'বাংলা সাহিত্য', 'পত্রিকা ও সাময়িকী', 'Magazines and Periodicals', 11),
    ('bangla', 'বাংলা সাহিত্য', 'ছদ্মনাম, উপাধি ও পঙ্‌ক্তি', 'Pen Names, Titles and Quotations', 12),
    -- ইংরেজি ভাষা ও সাহিত্য
    ('english', NULL, 'Grammar', NULL, 1),
    ('english', 'Grammar', 'Parts of Speech', NULL, 1),
    ('english', 'Grammar', 'Number and Gender', NULL, 2),
    ('english', 'Grammar', 'Article and Determiner', NULL, 3),
    ('english', 'Grammar', 'Tense', NULL, 4),
    ('english', 'Grammar', 'Right Form of Verbs', NULL, 5),
    ('english', 'Grammar', 'Subject-Verb Agreement', NULL, 6),
    ('english', 'Grammar', 'Gerund, Participle and Infinitive', NULL, 7),
    ('english', 'Grammar', 'Appropriate Preposition', NULL, 8),
    ('english', 'Grammar', 'Voice Change', NULL, 9),
    ('english', 'Grammar', 'Narration', NULL, 10),
    ('english', 'Grammar', 'Clause and Sentence Types', NULL, 11),
    ('english', 'Grammar', 'Conditional Sentence', NULL, 12),
    ('english', 'Grammar', 'Transformation of Sentence', NULL, 13),
    ('english', 'Grammar', 'Degree of Comparison', NULL, 14),
    ('english', 'Grammar', 'Sentence Correction', NULL, 15),
    ('english', NULL, 'Vocabulary', NULL, 2),
    ('english', 'Vocabulary', 'Synonym', NULL, 1),
    ('english', 'Vocabulary', 'Antonym', NULL, 2),
    ('english', 'Vocabulary', 'Idioms and Phrases', NULL, 3),
    ('english', 'Vocabulary', 'Phrasal Verb', NULL, 4),
    ('english', 'Vocabulary', 'One Word Substitution', NULL, 5),
    ('english', 'Vocabulary', 'Spelling', NULL, 6),
    ('english', 'Vocabulary', 'Word Formation', NULL, 7),
    ('english', 'Vocabulary', 'Analogy', NULL, 8),
    ('english', NULL, 'Reading and Translation', NULL, 3),
    ('english', 'Reading and Translation', 'Reading Comprehension', NULL, 1),
    ('english', 'Reading and Translation', 'Fill in the Blanks', NULL, 2),
    ('english', 'Reading and Translation', 'Translation', NULL, 3),
    ('english', NULL, 'English Literature', NULL, 4),
    ('english', 'English Literature', 'Literary Terms', NULL, 1),
    ('english', 'English Literature', 'Literary Periods', NULL, 2),
    ('english', 'English Literature', 'Shakespeare and the Elizabethan Period', NULL, 3),
    ('english', 'English Literature', 'Romantic Period', NULL, 4),
    ('english', 'English Literature', 'Victorian Period', NULL, 5),
    ('english', 'English Literature', 'Modern and Postmodern Period', NULL, 6),
    ('english', 'English Literature', 'Quotations and Famous Works', NULL, 7),
    -- গাণিতিক যুক্তি
    ('math', NULL, 'পাটিগণিত', 'Arithmetic', 1),
    ('math', 'পাটিগণিত', 'বাস্তব সংখ্যা', 'Real Numbers', 1),
    ('math', 'পাটিগণিত', 'ল.সা.গু. ও গ.সা.গু.', 'LCM and GCD', 2),
    ('math', 'পাটিগণিত', 'ভগ্নাংশ ও দশমিক', 'Fractions and Decimals', 3),
    ('math', 'পাটিগণিত', 'গড়', 'Average', 4),
    ('math', 'পাটিগণিত', 'শতকরা', 'Percentage', 5),
    ('math', 'পাটিগণিত', 'লাভ ও ক্ষতি', 'Profit and Loss', 6),
    ('math', 'পাটিগণিত', 'সরল ও যৌগিক মুনাফা', 'Simple and Compound Interest', 7),
    ('math', 'পাটিগণিত', 'অনুপাত ও সমানুপাত', 'Ratio and Proportion', 8),
    ('math', 'পাটিগণিত', 'অংশীদারি ও মিশ্রণ', 'Partnership and Mixture', 9),
    ('math', 'পাটিগণিত', 'কাজ ও সময়', 'Work and Time', 10),
    ('math', 'পাটিগণিত', 'গতি, সময় ও দূরত্ব', 'Speed, Time and Distance', 11),
    ('math', 'পাটিগণিত', 'বয়স সংক্রান্ত সমস্যা', 'Problems on Ages', 12),
    ('math', NULL, 'বীজগণিত', 'Algebra', 2),
    ('math', 'বীজগণিত', 'বীজগাণিতিক সূত্র ও মান নির্ণয়', 'Algebraic Formulas', 1),
    ('math', 'বীজগণিত', 'উৎপাদক ও বহুপদী', 'Factors and Polynomials', 2),
    ('math', 'বীজগণিত', 'সরল ও সহসমীকরণ', 'Linear and Simultaneous Equations', 3),
    ('math', 'বীজগণিত', 'দ্বিঘাত সমীকরণ', 'Quadratic Equations', 4),
    ('math', 'বীজগণিত', 'অসমতা', 'Inequality', 5),
    ('math', 'বীজগণিত', 'সূচক ও লগারিদম', 'Indices and Logarithms', 6),
    ('math', 'বীজগণিত', 'অনুক্রম ও ধারা', 'Sequences and Series', 7),
    ('math', NULL, 'জ্যামিতি ও পরিমিতি', 'Geometry and Mensuration', 3),
    ('math', 'জ্যামিতি ও পরিমিতি', 'রেখা ও কোণ', 'Lines and Angles', 1),
    ('math', 'জ্যামিতি ও পরিমিতি', 'ত্রিভুজ', 'Triangle', 2),
    ('math', 'জ্যামিতি ও পরিমিতি', 'চতুর্ভুজ ও বহুভুজ', 'Quadrilaterals and Polygons', 3),
    ('math', 'জ্যামিতি ও পরিমিতি', 'বৃত্ত', 'Circle', 4),
    ('math', 'জ্যামিতি ও পরিমিতি', 'পরিমিতি', 'Mensuration', 5),
    ('math', 'জ্যামিতি ও পরিমিতি', 'ত্রিকোণমিতি', 'Trigonometry', 6),
    ('math', NULL, 'সেট, বিন্যাস ও সম্ভাব্যতা', 'Sets, Combinatorics and Probability', 4),
    ('math', 'সেট, বিন্যাস ও সম্ভাব্যতা', 'সেট', 'Sets', 1),
    ('math', 'সেট, বিন্যাস ও সম্ভাব্যতা', 'বিন্যাস ও সমাবেশ', 'Permutation and Combination', 2),
    ('math', 'সেট, বিন্যাস ও সম্ভাব্যতা', 'সম্ভাব্যতা', 'Probability', 3),
    ('math', 'সেট, বিন্যাস ও সম্ভাব্যতা', 'পরিসংখ্যান', 'Statistics', 4),
    -- সাধারণ জ্ঞান (বাংলাদেশ ও আন্তর্জাতিক)
    ('gk', NULL, 'বাংলাদেশ বিষয়াবলি', 'Bangladesh Affairs', 1),
    ('gk', 'বাংলাদেশ বিষয়াবলি', 'প্রাচীন ও মধ্যযুগের বাংলা', 'Ancient and Medieval Bengal', 1),
    ('gk', 'বাংলাদেশ বিষয়াবলি', 'ব্রিটিশ শাসন ও স্বাধীনতা আন্দোলন', 'British Rule', 2),
    ('gk', 'বাংলাদেশ বিষয়াবলি', 'ভাষা আন্দোলন', 'Language Movement', 3),
    ('gk', 'বাংলাদেশ বিষয়াবলি', 'পাকিস্তান আমল (১৯৪৭-১৯৭০)', 'Pakistan Period', 4),
    ('gk', 'বাংলাদেশ বিষয়াবলি', 'মুক্তিযুদ্ধ', 'Liberation War', 5),
    ('gk', 'বাংলাদেশ বিষয়াবলি', 'বাংলাদেশের সংবিধান', 'Constitution of Bangladesh', 6),
    ('gk', 'বাংলাদেশ বিষয়াবলি', 'সরকার ও প্রশাসন', 'Government and Administration', 7),
    ('gk', 'বাংলাদেশ বিষয়াবলি', 'রাজনীতি ও নির্বাচন', 'Politics and Elections', 8),
    ('gk', 'বাংলাদেশ বিষয়াবলি', 'জাতীয় প্রতীক ও দিবস', 'National Symbols and Days', 9),
    ('gk', 'বাংলাদেশ বিষয়াবলি', 'কৃষি ও খাদ্য', 'Agriculture and Food', 10),
    ('gk', 'বাংলাদেশ বিষয়াবলি', 'জনসংখ্যা ও ক্ষুদ্র নৃগোষ্ঠী', 'Population and Ethnic Groups', 11),
    ('gk', 'বাংলাদেশ বিষয়াবলি', 'অর্থনীতি ও উন্নয়ন পরিকল্পনা', 'Economy and Development', 12),
    ('gk', 'বাংলাদেশ বিষয়াবলি', 'শিল্প, বাণিজ্য ও ব্যাংকিং', 'Industry, Trade and Banking', 13),
    ('gk', 'বাংলাদেশ বিষয়াবলি', 'জ্বালানি ও খনিজ সম্পদ', 'Energy and Minerals', 14),
    ('gk', 'বাংলাদেশ বিষয়াবলি', 'যোগাযোগ ও বড় প্রকল্প', 'Transport and Major Projects', 15),
    ('gk', 'বাংলাদেশ বিষয়াবলি', 'স্থাপত্য, ঐতিহ্য ও সংস্কৃতি', 'Heritage and Culture', 16),
    ('gk', 'বাংলাদেশ বিষয়াবলি', 'বিশিষ্ট ব্যক্তি, পুরস্কার ও খেলাধুলা', 'People, Awards and Sports', 17),
    ('gk', 'বাংলাদেশ বিষয়াবলি', 'পুলিশ ও আইনশৃঙ্খলা', 'Police and Law Enforcement', 18),
    ('gk', 'বাংলাদেশ বিষয়াবলি', 'সাম্প্রতিক বাংলাদেশ', 'Current Affairs: Bangladesh', 19),
    ('gk', NULL, 'আন্তর্জাতিক বিষয়াবলি', 'International Affairs', 2),
    ('gk', 'আন্তর্জাতিক বিষয়াবলি', 'বৈশ্বিক ইতিহাস', 'World History', 1),
    ('gk', 'বৈশ্বিক ইতিহাস', 'প্রাচীন সভ্যতা', 'Ancient Civilizations', 1),
    ('gk', 'বৈশ্বিক ইতিহাস', 'গৌরবময় বিপ্লব ও সংসদীয় গণতন্ত্র', 'Glorious Revolution', 2),
    ('gk', 'বৈশ্বিক ইতিহাস', 'শিল্পবিপ্লব', 'Industrial Revolution', 3),
    ('gk', 'বৈশ্বিক ইতিহাস', 'আমেরিকার স্বাধীনতা ও সংবিধান', 'American Independence', 4),
    ('gk', 'বৈশ্বিক ইতিহাস', 'ফরাসি বিপ্লব', 'French Revolution', 5),
    ('gk', 'বৈশ্বিক ইতিহাস', 'রুশ ও চীন বিপ্লব', 'Russian and Chinese Revolutions', 6),
    ('gk', 'বৈশ্বিক ইতিহাস', 'বিশ্বযুদ্ধ', 'World Wars', 7),
    ('gk', 'বৈশ্বিক ইতিহাস', 'স্নায়ুযুদ্ধ ও আঞ্চলিক যুদ্ধ', 'Cold War and Regional Wars', 8),
    ('gk', 'আন্তর্জাতিক বিষয়াবলি', 'দেশ, রাজধানী ও মুদ্রা', 'Countries, Capitals and Currencies', 2),
    ('gk', 'আন্তর্জাতিক বিষয়াবলি', 'সীমারেখা, প্রণালি ও স্থান', 'Borders, Straits and Places', 3),
    ('gk', 'আন্তর্জাতিক বিষয়াবলি', 'ভূ-রাজনীতি ও আন্তরাষ্ট্রীয় সম্পর্ক', 'Geopolitics', 4),
    ('gk', 'আন্তর্জাতিক বিষয়াবলি', 'আন্তর্জাতিক নিরাপত্তা ও চুক্তি', 'Security and Treaties', 5),
    ('gk', 'আন্তর্জাতিক বিষয়াবলি', 'জাতিসংঘ', 'United Nations', 6),
    ('gk', 'আন্তর্জাতিক বিষয়াবলি', 'আঞ্চলিক ও অর্থনৈতিক সংগঠন', 'Regional and Economic Organizations', 7),
    ('gk', 'আন্তর্জাতিক বিষয়াবলি', 'জলবায়ু সম্মেলন ও পরিবেশ কূটনীতি', 'Climate Diplomacy', 8),
    ('gk', 'আন্তর্জাতিক বিষয়াবলি', 'বিশ্ব সাহিত্য, শিল্পকলা ও উক্তি', 'World Literature, Art and Quotes', 9),
    ('gk', 'আন্তর্জাতিক বিষয়াবলি', 'আন্তর্জাতিক দিবস, পুরস্কার ও খেলাধুলা', 'International Days, Awards and Sports', 10),
    ('gk', 'আন্তর্জাতিক বিষয়াবলি', 'সাম্প্রতিক বিশ্ব', 'Current Affairs: World', 11),
    -- সাধারণ বিজ্ঞান
    ('science', NULL, 'ভৌত বিজ্ঞান', 'Physical Science', 1),
    ('science', 'ভৌত বিজ্ঞান', 'পদার্থের অবস্থা ও পরিবর্তন', 'States of Matter', 1),
    ('science', 'ভৌত বিজ্ঞান', 'পরমাণুর গঠন', 'Structure of the Atom', 2),
    ('science', 'ভৌত বিজ্ঞান', 'এসিড, ক্ষার ও লবণ', 'Acids, Bases and Salts', 3),
    ('science', 'ভৌত বিজ্ঞান', 'ধাতু, অধাতু ও কার্বন', 'Metals, Non-metals and Carbon', 4),
    ('science', 'ভৌত বিজ্ঞান', 'ভৌত রাশি ও পরিমাপ', 'Physical Quantities and Measurement', 5),
    ('science', 'ভৌত বিজ্ঞান', 'বল, গতি ও শক্তি', 'Force, Motion and Energy', 6),
    ('science', 'ভৌত বিজ্ঞান', 'তাপ', 'Heat', 7),
    ('science', 'ভৌত বিজ্ঞান', 'আলো', 'Light', 8),
    ('science', 'ভৌত বিজ্ঞান', 'শব্দ ও তরঙ্গ', 'Sound and Waves', 9),
    ('science', 'ভৌত বিজ্ঞান', 'বিদ্যুৎ ও চুম্বক', 'Electricity and Magnetism', 10),
    ('science', 'ভৌত বিজ্ঞান', 'ইলেকট্রনিকস', 'Electronics', 11),
    ('science', 'ভৌত বিজ্ঞান', 'তেজস্ক্রিয়তা ও পারমাণবিক শক্তি', 'Radioactivity and Nuclear Energy', 12),
    ('science', NULL, 'জীববিজ্ঞান', 'Biology', 2),
    ('science', 'জীববিজ্ঞান', 'কোষ ও টিস্যু', 'Cells and Tissues', 1),
    ('science', 'জীববিজ্ঞান', 'বংশগতি ও জিনতত্ত্ব', 'Heredity and Genetics', 2),
    ('science', 'জীববিজ্ঞান', 'উদ্ভিদ', 'Plants', 3),
    ('science', 'জীববিজ্ঞান', 'প্রাণী ও জীববৈচিত্র্য', 'Animals and Biodiversity', 4),
    ('science', 'জীববিজ্ঞান', 'মানবদেহ', 'Human Body', 5),
    ('science', 'জীববিজ্ঞান', 'খাদ্য, পুষ্টি ও ভিটামিন', 'Food, Nutrition and Vitamins', 6),
    ('science', 'জীববিজ্ঞান', 'রোগ, জীবাণু ও টিকা', 'Diseases, Microbes and Vaccines', 7),
    ('science', NULL, 'আধুনিক বিজ্ঞান', 'Modern Science', 3),
    ('science', 'আধুনিক বিজ্ঞান', 'মহাকাশ ও সৌরজগৎ', 'Space and Solar System', 1),
    ('science', 'আধুনিক বিজ্ঞান', 'পৃথিবী, বায়ুমণ্ডল ও সমুদ্র', 'Earth, Atmosphere and Oceans', 2),
    ('science', 'আধুনিক বিজ্ঞান', 'আবিষ্কার ও বিজ্ঞানী', 'Inventions and Scientists', 3),
    -- মানসিক দক্ষতা
    ('mental-ability', NULL, 'ভাষাগত যৌক্তিক বিচার', 'Verbal Reasoning', 1),
    ('mental-ability', NULL, 'সাদৃশ্য ও অমিল', 'Analogy and Odd One Out', 2),
    ('mental-ability', NULL, 'বানান ও ভাষা', 'Spelling and Language', 3),
    ('mental-ability', NULL, 'কোডিং ও ডিকোডিং', 'Coding and Decoding', 4),
    ('mental-ability', NULL, 'সংখ্যা ও বর্ণের ধারা', 'Number and Letter Series', 5),
    ('mental-ability', NULL, 'সমস্যা সমাধান', 'Problem Solving', 6),
    ('mental-ability', NULL, 'সংখ্যাগত ক্ষমতা', 'Numerical Ability', 7),
    ('mental-ability', NULL, 'রক্তের সম্পর্ক', 'Blood Relations', 8),
    ('mental-ability', NULL, 'দিক ও দূরত্ব নির্ণয়', 'Direction and Distance', 9),
    ('mental-ability', NULL, 'ঘড়ি ও ক্যালেন্ডার', 'Clock and Calendar', 10),
    ('mental-ability', NULL, 'চিত্র ও স্থানাঙ্ক সম্পর্ক', 'Figures and Space Relation', 11),
    ('mental-ability', NULL, 'যান্ত্রিক দক্ষতা', 'Mechanical Reasoning', 12),
    -- কম্পিউটার ও তথ্য প্রযুক্তি
    ('ict', NULL, 'কম্পিউটার', 'Computer', 1),
    ('ict', 'কম্পিউটার', 'কম্পিউটারের ইতিহাস ও প্রকারভেদ', 'History and Types of Computers', 1),
    ('ict', 'কম্পিউটার', 'হার্ডওয়্যার ও পেরিফেরাল', 'Hardware and Peripherals', 2),
    ('ict', 'কম্পিউটার', 'মেমোরি ও স্টোরেজ', 'Memory and Storage', 3),
    ('ict', 'কম্পিউটার', 'সংখ্যা পদ্ধতি ও কোড', 'Number Systems and Codes', 4),
    ('ict', 'কম্পিউটার', 'লজিক গেট', 'Logic Gates', 5),
    ('ict', 'কম্পিউটার', 'অপারেটিং সিস্টেম', 'Operating Systems', 6),
    ('ict', 'কম্পিউটার', 'সফটওয়্যার ও অফিস প্রোগ্রাম', 'Software and Office Programs', 7),
    ('ict', 'কম্পিউটার', 'প্রোগ্রামিং', 'Programming', 8),
    ('ict', 'কম্পিউটার', 'ডেটাবেস', 'Database', 9),
    ('ict', 'কম্পিউটার', 'ভাইরাস ও কম্পিউটার নিরাপত্তা', 'Viruses and Computer Security', 10),
    ('ict', NULL, 'তথ্যপ্রযুক্তি', 'Information Technology', 2),
    ('ict', 'তথ্যপ্রযুক্তি', 'কম্পিউটার নেটওয়ার্ক', 'Computer Networks', 1),
    ('ict', 'তথ্যপ্রযুক্তি', 'ইন্টারনেট, ওয়েব ও ই-মেইল', 'Internet, Web and Email', 2),
    ('ict', 'তথ্যপ্রযুক্তি', 'মোবাইল ও তারবিহীন যোগাযোগ', 'Mobile and Wireless Communication', 3),
    ('ict', 'তথ্যপ্রযুক্তি', 'ক্লাউড কম্পিউটিং', 'Cloud Computing', 4),
    ('ict', 'তথ্যপ্রযুক্তি', 'ই-কমার্স ও সামাজিক মাধ্যম', 'E-commerce and Social Media', 5),
    ('ict', 'তথ্যপ্রযুক্তি', 'কৃত্রিম বুদ্ধিমত্তা ও রোবটিকস', 'AI and Robotics', 6),
    ('ict', 'তথ্যপ্রযুক্তি', 'সাইবার অপরাধ ও আইন', 'Cyber Crime and Law', 7),
    ('ict', 'তথ্যপ্রযুক্তি', 'তথ্যপ্রযুক্তি প্রতিষ্ঠান ও ব্যক্তি', 'IT Companies and People', 8),
    -- ভূগোল, পরিবেশ ও দুর্যোগ ব্যবস্থাপনা
    ('geography', NULL, 'বাংলাদেশের অবস্থান ও সীমানা', 'Location and Borders of Bangladesh', 1),
    ('geography', NULL, 'ভূপ্রকৃতি ও নদ-নদী', 'Landforms and Rivers', 2),
    ('geography', NULL, 'বনভূমি ও প্রাকৃতিক সম্পদ', 'Forests and Natural Resources', 3),
    ('geography', NULL, 'আবহাওয়া ও জলবায়ু', 'Weather and Climate', 4),
    ('geography', NULL, 'পরিবেশ দূষণ ও জলবায়ু পরিবর্তন', 'Pollution and Climate Change', 5),
    ('geography', NULL, 'প্রাকৃতিক দুর্যোগ', 'Natural Disasters', 6),
    ('geography', NULL, 'দুর্যোগ ব্যবস্থাপনা', 'Disaster Management', 7),
    ('geography', NULL, 'বিশ্বের ভূগোল', 'World Geography', 8),
    -- নৈতিকতা, মূল্যবোধ ও সুশাসন
    ('ethics', NULL, 'নৈতিকতা ও নীতিশাস্ত্র', 'Ethics', 1),
    ('ethics', NULL, 'মূল্যবোধ', 'Values', 2),
    ('ethics', NULL, 'সুশাসনের ধারণা ও উপাদান', 'Good Governance', 3),
    ('ethics', NULL, 'মূল্যবোধ ও সুশাসনের সম্পর্ক', 'Values and Good Governance', 4),
    ('ethics', NULL, 'জাতীয় উন্নয়নে সুশাসন', 'Governance in National Development', 5),
    ('ethics', NULL, 'নাগরিকের অধিকার ও কর্তব্য', 'Rights and Duties of Citizens', 6),
    ('ethics', NULL, 'দুর্নীতি প্রতিরোধ ও শুদ্ধাচার', 'Integrity and Anti-corruption', 7),
    ('ethics', NULL, 'দার্শনিক ও মতবাদ', 'Philosophers and Theories', 8)
    ) AS item(subject, above, name_bn, name_en, sort_order)
    JOIN public.subjects s ON s.slug = item.subject
    LEFT JOIN public.topics above ON above.subject_id = s.id AND above.name_bn = item.above
    WHERE item.above IS NULL OR above.id IS NOT NULL
    ON CONFLICT DO NOTHING;
  END LOOP;
END $$;

-- The five topics that existed before keep their questions and move under their headings.
INSERT INTO public.topics AS topic (id, subject_id, parent_id, name_bn, name_en, sort_order)
SELECT item.id::uuid, s.id, above.id, item.name_bn, item.name_en, item.sort_order
FROM (VALUES
  ('30000000-0000-0000-0000-000000000001', 'ধ্বনি ও বর্ণ', 'Phonetics and Alphabet', 'বাংলা ব্যাকরণ', 1),
  ('30000000-0000-0000-0000-000000000002', 'সন্ধি', 'Sandhi', 'বাংলা ব্যাকরণ', 4),
  ('30000000-0000-0000-0000-000000000003', 'সমাস', 'Samas (Compound Words)', 'বাংলা ব্যাকরণ', 8),
  ('30000000-0000-0000-0000-000000000004', 'কারক ও বিভক্তি', 'Case and Inflection', 'বাংলা ব্যাকরণ', 12),
  ('30000000-0000-0000-0000-000000000005', 'বাংলা সাহিত্যের ইতিহাস ও সাহিত্যিক', 'History of Bangla Literature', 'বাংলা সাহিত্য', 4)
) AS item(id, name_bn, name_en, above, sort_order)
JOIN public.subjects s ON s.slug = 'bangla'
JOIN public.topics above ON above.subject_id = s.id AND above.name_bn = item.above
ON CONFLICT (id) DO UPDATE
  SET parent_id = EXCLUDED.parent_id, sort_order = EXCLUDED.sort_order
  WHERE topic.parent_id IS NULL;
