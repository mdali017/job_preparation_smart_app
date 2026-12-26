# Extraction benchmark

Measures how well the AI reads your photos, against questions typed by hand.

1. Put the photo in `benchmark/fixtures/`, for example `paper-1.jpg` (JPG or PNG).
2. Beside it, add `paper-1.json` with the questions exactly as printed:

```json
{
  "image": "paper-1.jpg",
  "kind": "phone",
  "source_type": "question_paper",
  "questions": [
    {
      "q_no": 1,
      "question_text": "বাংলাদেশের জাতীয় ফুল কোনটি?",
      "options": ["গোলাপ", "শাপলা", "জবা", "বেলি"],
      "correct_option": "b"
    }
  ]
}
```

- `kind`: `clean` (clear PDF page), `phone` (phone photo) or `scan`.
- `source_type`: `question_paper` or `book_page`.
- `correct_option`: the answer printed on the page, or `null` when none is printed.
- Type every question on the page. A question left out is not checked.

3. Run `npm run benchmark` in `backend/`. It sends one request per photo to Gemini, never
   touches the database, and writes `benchmark/report.md`.

Targets for clean pages: at least 90% of questions found and 95% of options right.
Aim for 60 questions: 20 clean, 20 phone, 20 scan.
