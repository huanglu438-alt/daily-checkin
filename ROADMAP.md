# My IELTS Journey — upgrade plan

The existing GitHub Pages PWA remains the front end and keeps the warm cream/peach visual style.

## Modules
1. Daily check-in: existing calendar, task completion, streaks, flower growth and weekly summaries.
2. Vocabulary studio: upload handwritten notebook photos, OCR draft extraction, user review/confirmation, per-user duplicate detection, spaced repetition and progress counts.
3. Speaking studio: IELTS Part 1/2/3 topic bank grouped by question-season, audio uploads, speech transcription, four-criterion feedback (fluency/coherence, lexical resource, grammatical range/accuracy, pronunciation), revision notes and reusable story/material bank.
4. Listening & reading tests: record Cambridge/test source, correct answers, estimated band, duration and whether completed under timed conditions; plot trends.
5. Study journal: private photo archive for handwritten notes, writing feedback and error screenshots.
6. Insights: weekly/monthly reports, vocabulary growth, review accuracy, practice trends and streak milestones.

## Cloud architecture
- Supabase Auth: account sign-in and cross-device identity.
- Supabase Postgres: tables and row-level security in `schema.sql`.
- Supabase Storage: private buckets for vocabulary photos, speaking recordings and study photos.
- OCR/transcription/AI feedback: server-side Edge Functions; provider keys must be stored as server secrets, never in browser JavaScript or committed to GitHub.

## Setup status
- [x] Initial PWA and GitHub Pages deployment.
- [x] Database schema draft and private storage policies.
- [ ] Create Supabase project and configure Auth.
- [ ] Add Supabase URL and anon key to the PWA build configuration (anon key is public by design; service-role key is never exposed).
- [ ] Implement sign-in and sync.
- [ ] Implement vocabulary photo OCR review flow and spaced repetition.
- [ ] Implement speaking audio upload, transcription and AI feedback.
- [ ] Implement test score entry and charts.
- [ ] Implement photo journal and weekly/monthly insights.

## Important data notes
- The current deployed PWA stores check-ins locally in the browser. Cloud sync is not active yet.
- Before enabling sync, implement a one-time migration of local check-ins and a backup/export path.
- IELTS speaking band estimates from AI are practice feedback, not official IELTS scores.
- OCR output must be reviewed by the user before saving; handwritten recognition can be imperfect.
