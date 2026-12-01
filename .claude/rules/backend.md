---
paths:
  - "src/backend/**"
  - "src/api/**"
  - "tests/backend.test.ts"
---

# Backend: Dexie / IndexedDB

- **Migrations.** A new schema version is a new entry at the end of `dbConfig` (`src/backend/config.ts`), with `version` one higher than the last. Never change existing versions: users' databases have already applied them. `schema` lists only the indexes, not every field.
- **Dexie `upgrade` callbacks** can't wait on async operations (see the comment at version 8). That is why `fse.statSync` is used there.
- **Transactions.** Inside `db.transaction(...)`, always `await` Dexie operations. Without `await`, an error in a single operation is lost and only shows up as a failure of the whole transaction.
- **The `*tags` index is multiEntry.** `where('tags')…count()` counts index entries, and there is one entry per tag. To count files, use `.distinct()` or count in JS.
- **Search operator pairs.** Every operator has two implementations: `filter*Where` and `filter*Lambda`. Change one, change the other. Add a test where the condition is not first: only then does the lambda run.
  - The two implementations currently disagree. Some ignore letter case, and the "date equals" lambda matches every file. Details are in `docs/project-status.md`.
- **`notifyChange`.** Every write method must call `this.#notifyChange()`: auto-backups depend on it.
- **Tests** live in `tests/backend.test.ts`. IndexedDB is replaced by `fake-indexeddb` (via `setupFiles` in `jest.config.js`). Each test creates its own database: `dbInit(\`Test_${n}\`)`.
- **ESLint** requires explicit return types on exported functions in `src/backend/*.ts`.
