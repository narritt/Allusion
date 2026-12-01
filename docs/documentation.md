# Maintaining documentation

How the documentation in this fork is organized, when to update it, and what goes where. Based on Anthropic's Claude Code documentation and community experience (see [Sources](#sources)).

## Where things live

| File | Audience | In Claude's context | Contents |
|---|---|---|---|
| `README.md` | users, new contributors | no | what Allusion is, installation, quick start |
| `CLAUDE.md` | Claude Code and people | always, in full, at session start | commands, cross-file architecture, gotchas, when to update docs |
| `.claude/rules/*.md` | Claude Code | only when Claude reads or edits a file matching `paths:` | conventions for one area (backend, MobX, IPC, WASM) |
| `docs/project-status.md` | maintainers, Claude | no, read when needed | snapshot: check results, bugs, security, infrastructure, debt |
| `docs/roadmap.md` | maintainers, Claude | no | phased plan with checkboxes |
| `docs/documentation.md` | anyone editing docs | no | this guide |
| `src/backend/README.md`, `widgets/README.md`, `wasm/README.md` | contributors | no | background on a module (from upstream) |
| `CLAUDE.local.md` (in `.gitignore`) | one developer | always | personal or machine-specific notes |
| Code comments | readers of that code | — | why it was done this way; non-obvious constraints |

Claude's auto memory (`~/.claude/projects/...`) belongs to one user on one machine. Anything the team needs goes into the repository.

## When to update

**Docs change in the same commit or PR as the code that made them stale.** A PR that fixes a bug listed in `project-status.md` but leaves it listed is not finished.

| Event | What to update |
|---|---|
| Fixed a bug or security issue listed in the status file | Remove it from `project-status.md` (git history keeps the record). If that finishes a roadmap item, tick it |
| Finished a roadmap item | Tick it in `roadmap.md`. If commands or architecture changed, also update `CLAUDE.md` |
| Found a bug or debt you won't fix now | Add it to `project-status.md` with a file link and the impact. If it needs planned work, add a roadmap item |
| Changed a build, test or lint command, a tool version or the toolchain | The "Commands" section in `CLAUDE.md` and the "Stack" table in the status file |
| Changed a flow that spans several files (saving, search, IPC, location sync, image pipeline) | The matching paragraph in "Architecture" in `CLAUDE.md` |
| Changed a convention in one area of the code | The matching file in `.claude/rules/` |
| Claude made the same mistake twice, or you corrected it twice | One line in "Gotchas" in `CLAUDE.md` or in the matching rule |
| A rule must hold with no exceptions | Not docs: a hook or `permissions.deny` in `.claude/settings.json`. Docs are context; nothing enforces them |
| Re-ran the checks (tests, tsc, eslint, audit) | The results table and the date in the status file |
| A personal preference | `CLAUDE.local.md` or `~/.claude/CLAUDE.md`, not project files |

`CLAUDE.md` has a short version of this table in its "Documentation upkeep" section. When you change one, change the other.

**At the end of every roadmap phase**, re-read `CLAUDE.md` and `.claude/rules/` against the current code. Delete anything outdated or no longer needed: a `CLAUDE.md` that has drifted from reality is worse than none.

## What to write

### CLAUDE.md

**Test for every line:** could Claude learn this by reading the code, and would it actually look? If both answers are yes, the line isn't needed.

Include:
- how to verify work: exact commands, how to run one test, flags that matter;
- flows that span several files;
- places where the code is misleading: patterns not to copy, aliases that break in tests, generated output;
- decisions that aren't in the code: the fork, upstream status, where things are tracked;
- corrections you have had to make more than once.

Don't include:
- directory listings, dependency lists, anything you can see from the file tree;
- code style that Prettier or ESLint already enforces;
- generic advice like "write tests" or "handle errors";
- task lists and progress: those belong in the roadmap and status file;
- long code blocks: reference the file instead;
- secrets, tokens, personal paths.

**Size: under 200 lines.** That is Anthropic's target: longer files use more context and are followed less reliably. If a section grows, move it to a rule with `paths:` or to `docs/`.

### .claude/rules/*.md

- One topic per file. Add `paths:` frontmatter with a YAML list of globs, relative to the repository root; brace expansion is supported (`src/**/*.{ts,tsx}`).
- A rule without `paths:` loads at the start of every session, just like `CLAUDE.md`. Avoid that unless the rule really applies everywhere.
- Write for someone who is about to edit those files: invariants, step-by-step recipes ("to add an IPC channel: 1, 2, 3"), known traps.
- Keep rules short: they enter the context whenever a matching file is touched, and oversized ones get truncated.

### docs/project-status.md

- A snapshot with a date and the commit it describes.
- Facts backed by evidence: file links, numbers from real runs, how each finding was confirmed (by a test or by reading the code). Label unconfirmed findings as such.
- For each problem: location, what is wrong, what it breaks.
- Delete fixed problems instead of striking them through.

### docs/roadmap.md

- Phases in priority order. Items are checkboxes with a concrete, verifiable outcome.
- An item is done when it is merged into `master`, the checks are green and the status file is updated.
- When a phase is fully done, collapse it into one line with links to its PRs.

## How to write

- **Plain, concrete English.** Write "run `yarn test tests/x.test.ts -t name`", not "test your changes".
- **The rule plus the reason**, when the reason isn't obvious.
- **Each fact in one place.** Link instead of repeating. The only intentional copy is the "when to update" table, which also appears in short form in `CLAUDE.md`.
- **Don't inflate emphasis** (IMPORTANT, YOU MUST, all caps). Current models follow plain wording, and too much emphasis makes Claude apply a rule more widely than intended. If a rule keeps being ignored, it belongs in a hook, not in bolder text.
- **No contradictions between files.** If two instructions conflict, Claude may pick either one.
- **References.**
  - In `CLAUDE.md` and rules, name files and symbols (`FileStore.saveFilesToSave` in `src/frontend/stores/FileStore.ts`): those names survive edits.
  - Links to specific lines (`file.ts#L42`) belong only in the status file, which changes often anyway. When you edit a file the status file links to, check those links.
- **Notes for maintainers** in `CLAUDE.md` go inside HTML comments (`<!-- -->`). They are stripped before loading and cost no context.

## How Claude Code loads this (why the layout is what it is)

- **`CLAUDE.md`** at the repository root (and in parent directories) loads in full at session start. A `CLAUDE.md` in a subdirectory loads when Claude touches files in that subdirectory.
- **`@path` imports load immediately**, together with the file that imports them, so they don't save any context. That is why files in `docs/` are linked, never imported with `@`. To mention a path without importing it, write it in backticks or as a Markdown link.
- **`.claude/rules/`** files with `paths:` load when Claude reads or edits a matching file.
- **Checking what is loaded:** `/memory` shows the instruction files in use, `/context` shows how the context is being spent.

## Sources

- [Claude Code: memory and CLAUDE.md](https://code.claude.com/docs/en/memory): file locations and load order, the 200-line target, `@` imports, `.claude/rules/` and `paths:`, HTML comments.
- [Claude Code: best practices](https://code.claude.com/docs/en/best-practices): what to include and what not to, the "could Claude learn this from the code" test, emphasis versus hooks.
- [Using CLAUDE.md files](https://www.claude.com/blog/using-claude-md-files): treat CLAUDE.md as an ongoing practice, start simple, no secrets.
- [HumanLayer: Writing a good CLAUDE.md](https://ziyunli.github.io/quartz/notes/areas/ai-assisted-development/Writing-a-good-CLAUDE.md): keep it short, move details into separate files loaded on demand, let linters handle style.
