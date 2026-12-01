---
paths:
  - "src/backend/**"
  - "src/api/**"
  - "tests/backend.test.ts"
  - "tests/backup.test.ts"
---

# Backend: Dexie / IndexedDB

- **Migrations.** A new schema version is a new entry at the end of `dbConfig` (`src/backend/config.ts`), with `version` one higher. Never change existing versions: user databases already ran them. `schema` lists only indexes.
- **`upgrade` callbacks** can't await async work (see the comment at version 8), hence `fse.statSync` there.
- **Transactions.** Inside `db.transaction(...)`, `await` every Dexie call. Otherwise a single error is lost and shows up only as a failed transaction.
- **`*tags` is a multiEntry index**, one entry per tag: `where('tags')…count()` counts entries, not files. To count files, use `.distinct()` or count in JS.
- **Search operators.** When you change `filter*Where` or `filter*Lambda`, change the other too. Add the operator to the `searchFiles` cases in `tests/backend.test.ts`: they run each condition first (`where`) and not first (lambda).
- **Letter case:** `equals`, `notEqual`, `startsWith` are case-sensitive, like Dexie's `where`; `*IgnoreCase`, `contains`, `notContains`, `notStartsWith` aren't.
- **`notifyChange`.** Every write method calls `this.#notifyChange()`: auto-backups rely on it.
- **Tests:** `tests/backend.test.ts`, with `fake-indexeddb` (`tests/setup/indexeddb.js`). Each test makes its own database: `dbInit(\`Test_${n}\`)`. Backup tests (`tests/backup.test.ts`) import `tests/setup/file-reader.ts` first: dexie-export-import needs `FileReader` and `self`.
- **Replacing the database** (restore, clear): write a safety copy first (`BackupScheduler.backupBeforeReset`) and await the delete.
- **ESLint** requires explicit return types on exported functions in `src/backend/*.ts`.
