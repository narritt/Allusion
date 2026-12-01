---
paths:
  - "src/backend/**"
  - "src/api/**"
  - "tests/backend.test.ts"
---

# Backend: Dexie / IndexedDB

- **Migrations.** A new schema version is a new entry at the end of `dbConfig` (`src/backend/config.ts`), with `version` one higher. Never change existing versions: user databases already ran them. `schema` lists only indexes.
- **`upgrade` callbacks** can't await async work (see the comment at version 8), hence `fse.statSync` there.
- **Transactions.** Inside `db.transaction(...)`, `await` every Dexie call. Otherwise a single error is lost and shows up only as a failed transaction.
- **`*tags` is a multiEntry index**, one entry per tag: `where('tags')…count()` counts entries, not files. To count files, use `.distinct()` or count in JS.
- **Search operators.** When you change `filter*Where` or `filter*Lambda`, change the other too. Test with the condition not first: only then the lambda runs. Today the pairs disagree (letter case, "date equals"); see `docs/project-status.md`.
- **`notifyChange`.** Every write method calls `this.#notifyChange()`: auto-backups rely on it.
- **Tests:** `tests/backend.test.ts`, with `fake-indexeddb` (`setupFiles` in `jest.config.js`). Each test makes its own database: `dbInit(\`Test_${n}\`)`.
- **ESLint** requires explicit return types on exported functions in `src/backend/*.ts`.
