---
paths:
  - "src/frontend/stores/**"
  - "src/frontend/entities/**"
  - "src/renderer.tsx"
---

# MobX: stores and entities

- **Style.** The code uses legacy decorators (`experimentalDecorators`): `@observable`, `@computed`, `@action` / `@action.bound`, and `makeObservable(this)` in the constructor. Write new code the same way, without `makeAutoObservable` or standard TS 5 decorators.
- **Reading observables.** `RootStore.ts` sets `configure({ observableRequiresReaction, reactionRequiresObservable })`, so reading an observable outside a reaction or action produces a warning. In async functions and event handlers, read through `runInAction`.
- **Links between stores.** Stores are linked through `rootStore`: `FileStore` changes `uiStore.searchCriteriaList`, and `UiStore` calls `fileStore.fetch*`. `UiStore` is already overloaded, so don't add new domain logic to it.
- **`ClientFile` autosave** works like this: a `reaction` in the constructor → `fileStore.save()` → 100 ms debounce → `backend.saveFiles`. When an entity is no longer needed, call `dispose()`: it removes the reaction.
  - Known issue: `FileStore.saveFilesToSave` has a race (see `docs/project-status.md`).
- **The `numUntaggedFiles` and `numMissingFiles` counters.**
  - They are updated step by step in `ClientFile.addTag` and `ClientFile.removeTag`.
  - They are fully recomputed in `FileStore.updateFileListState`.
  - `decrementNumUntaggedFiles` throws if the counter is already 0.
- **Settings that survive a restart.** Add the field to `getPersistentPreferences()` and restore it in `recoverPersistentPreferences()`. A `reaction` in `src/renderer.tsx` writes it to `localStorage`.
- **ESLint** requires explicit return types on exported functions in `src/frontend/stores/*.ts` and `src/frontend/entities/*.ts`.
