---
paths:
  - "src/frontend/stores/**"
  - "src/frontend/entities/**"
  - "src/renderer.tsx"
---

# MobX: stores and entities

- **Style:** legacy decorators (`experimentalDecorators`): `@observable`, `@computed`, `@action` / `@action.bound`, and `makeObservable(this)` in the constructor. No `makeAutoObservable`, no TS 5 decorators.
- **Stores link through `rootStore`:** `FileStore` changes `uiStore.searchCriteriaList`, `UiStore` calls `fileStore.fetch*`. `UiStore` is overloaded; don't add domain logic to it.
- **`ClientFile` autosave:** `reaction` in the constructor (no `delay`) → `fileStore.save()` → 100 ms debounce → `FileStore.flushSaves` → `backend.saveFiles`. Saves run one at a time; a failed batch stays pending. Call `dispose()` when an entity is no longer needed: it removes the reaction.
- **`FileStore.fetch*`** take a number from `lastFetch` and drop their result if a newer fetch has started. New fetch methods must do the same.
- **`numUntaggedFiles` and `numMissingFiles`** are updated step by step in `ClientFile.addTag` / `removeTag` and recomputed in `FileStore.updateFileListState`. `decrementNumUntaggedFiles` throws at 0.
- **Settings that survive a restart:** add the field to `getPersistentPreferences()` and restore it in `recoverPersistentPreferences()`. A `reaction` in `src/renderer.tsx` saves it to `localStorage`.
- **ESLint** requires explicit return types on exported functions in `src/frontend/stores/*.ts` and `src/frontend/entities/*.ts`.
