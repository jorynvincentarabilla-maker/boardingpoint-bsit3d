# BoardingPoint AI assistance log

15 December 2026 · ChatGPT with Codex. Entries reconstruct work from the tagged changes and tests. They summarize subproblems within the assignment, not separate conversations. Code, illustrations, audio and documentation received AI assistance. The team should review the explanations and add any later assistance.

## 1. Activity 1 — Continue the Week 5 project.

- Output — Merged 4 group rooms with 12 lesson rooms.
- Decision — Kept. Both sets have distinct IDs.
- Evidence — public/js/data.js and model.js at 2abba4c

## 2. Activity 1 — Add an accessible guide.

- Output — Audio player and written instructions.
- Decision — Kept. A silent alternative helps in class.
- Evidence — public/index.html and media/guide.mp3 at 2abba4c

## 3. Activity 2 — Estimate each share.

- Output — Divided only shared charges.
- Decision — Kept. Everyone pays a full fare.
- Evidence — public/js/logic.js at 06cafaa

## 4. Activity 2 — Check the inputs.

- Output — Pure functions reused by the API.
- Decision — Kept. One set of listing rules serves both sides.
- Evidence — public/js/logic.js and server/listings.js (A5) at 06cafaa

## 5. Activity 3 — Use the class MVC pattern.

- Output — View subscriptions and a central controller.
- Decision — Kept. Views need no model imports.
- Evidence — public/js/controller.js and views/ at 99a606e

## 6. Activity 4 — Improve the cards.

- Output — Replaced early image placeholders with local SVGs.
- Decision — Changed. Room identity survives a filter.
- Evidence — public/js/views/ResultsView.js at 33ecd1f

## 7. Activity 4 — Review the mobile interface.

- Output — Shortened two sorting labels.
- Decision — Changed. The old text clipped at 375 px.
- Evidence — public/index.html (final correction in A6) at 33ecd1f

## 8. Activity 5 — Provide listing CRUD.

- Output — Started with in-memory storage.
- Decision — Changed. Activity 6 needs records after restart.
- Evidence — server/database.js (persisted in A6) at 9df1c2a

## 9. Activity 6 — Protect the edit actions.

- Output — Replaced unconditional editing with an owner check.
- Decision — Changed. The server must reject a different owner.
- Evidence — server/listings.js and public/js/controller.js at 0cef2a0

## 10. Activity 6 — Verify the result.

- Output — Two-account tests and restart checks.
- Decision — Kept. Tests check the saved price and 403 responses.
- Evidence — tests/api.test.js at 0cef2a0

## 11. Documentation and review

Codex drafted the report from the supplied ITPFE 1 template and captured activity screenshots. The first form automation failed to replace a numeric value reliably. Selecting the complete field before typing resolved the test failure. No student identity, signature, contribution, peer rating or GitHub account has been supplied by the AI.

## 12. Team details

The user provided the five names, the team leader and a GitHub profile. Codex updated the report, README and blank individual peer evaluation forms. The team will supply its repository link, remaining usernames, contributions and signatures. No peer assessments were generated.

