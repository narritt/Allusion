# Maintaining documentation

How the docs are organized, when to update them and what goes where. Based on Anthropic's Claude Code docs and community experience ([Sources](#sources)).

## Where things live

| File | For | Loaded into Claude's context | Contents |
|---|---|---|---|
| `README.md` | users, new contributors | no | what Allusion is, install, quick start |
| `CLAUDE.md` | Claude and people | always, in full | commands, cross-file architecture, gotchas, doc upkeep |
| `.claude/rules/*.md` | Claude | when Claude reads or edits a file matching `paths:` | conventions for one area (backend, MobX, IPC, WASM) |
| `docs/project-status.md` | maintainers, Claude | no | snapshot: checks, bugs, security, infrastructure, debt |
| `docs/roadmap.md` | maintainers, Claude | no | phased plan with checkboxes |
| `docs/documentation.md` | anyone editing docs | no | this guide |
| `README.md` in `src/backend`, `src/clipper`, `widgets`, `wasm`, `wasm/masonry` | contributors | no | module background (from upstream) |
| `CLAUDE.local.md` (gitignored) | one developer | always | personal or machine-specific notes |
| Code comments | readers of the code | — | why the code is this way; hidden constraints |

Claude's auto memory (`~/.claude/projects/...`) belongs to one user on one machine. What the team needs goes into the repo.

## When to update

**Docs change in the same commit or PR as the code.** A PR that fixes a listed bug but leaves it in `project-status.md` is not done.

| Event | Update |
|---|---|
| Fixed a bug or security issue from the status file | Delete it from `project-status.md` (git keeps the history). Tick the roadmap item if it is now done |
| Finished a roadmap item | Tick it in `roadmap.md`. If commands or architecture changed, update `CLAUDE.md` |
| Found a bug or debt you won't fix now | Add it to `project-status.md` with a file link and the impact. Add a roadmap item if it needs planned work |
| Changed a command, tool version or toolchain | "Commands" in `CLAUDE.md` and "Stack" in the status file |
| Changed a flow across several files (saving, search, IPC, location sync, images) | Its paragraph in "Architecture" in `CLAUDE.md` |
| Changed a convention in one area | Its file in `.claude/rules/` |
| Claude made the same mistake twice, or you corrected it twice | One line in "Gotchas" in `CLAUDE.md` or in the matching rule |
| A rule must never be broken | Not docs: a hook or `permissions.deny` in `.claude/settings.json`. Docs are context; nothing enforces them |
| Re-ran the checks (tests, tsc, eslint, audit) | Results table and date in the status file |
| A personal preference | `CLAUDE.local.md` or `~/.claude/CLAUDE.md`, not project files |

`CLAUDE.md` has a short copy of this table in "Documentation upkeep". Change both together.

**At the end of each roadmap phase,** check `CLAUDE.md` and `.claude/rules/` against the code and delete what is outdated. A `CLAUDE.md` that has drifted from reality is worse than none.

## What to write

### CLAUDE.md

**Test each line:** could Claude learn this from the code, and would it look? If both answers are yes, drop the line.

Include:
- how to verify work: exact commands, how to run one test, flags that matter;
- flows across several files;
- where the code misleads: patterns not to copy, aliases that break in tests, generated output;
- decisions not in the code: the fork, upstream status, where things are tracked;
- corrections you had to repeat.

Leave out:
- directory and dependency listings, anything visible in the file tree;
- style that Prettier or ESLint enforce;
- generic advice ("write tests", "handle errors");
- tasks and progress: they go in the roadmap and status file;
- long code blocks: link the file;
- secrets, tokens, personal paths.

**Under 200 lines** (Anthropic's target). Longer files cost more context and are followed less reliably. If a section grows, move it to a rule with `paths:` or to `docs/`.

### .claude/rules/*.md

- One topic per file, with `paths:` frontmatter: a YAML list of globs from the repo root. Braces work (`src/**/*.{ts,tsx}`).
- A rule without `paths:` loads every session, like `CLAUDE.md`. Avoid that unless it applies everywhere.
- Write for someone about to edit those files: invariants, step-by-step recipes, known traps.
- Keep rules short: they load whenever a matching file is touched, and long ones get truncated.

### docs/project-status.md

- A snapshot with a date and the commit it describes.
- Facts with evidence: file links, numbers from real runs, how each finding was confirmed (test or code reading). Mark unconfirmed findings.
- For each problem: where, what is wrong, what it breaks.
- Delete fixed problems; don't strike them through.

### docs/roadmap.md

- Phases in priority order. Items are checkboxes with a concrete, checkable result.
- An item is done when it is merged into `master`, the checks are green and the status file is updated.
- A finished phase collapses into one line with links to its PRs.

## How to write

- **As short as possible, in plain English.** Simple words, short sentences. Cut every word the reader doesn't need. Be concrete: "run `yarn test tests/x.test.ts -t name`", not "test your changes".
- **Rule plus reason,** when the reason isn't obvious.
- **Each fact in one place.** Link instead of repeating. Intentional copies: the "when to update" table and the "as short as possible" rule, both also in short form in `CLAUDE.md`.
- **No inflated emphasis** (IMPORTANT, YOU MUST, all caps). Current models follow plain wording, and too much emphasis makes Claude apply a rule too widely. If a rule keeps being ignored, use a hook, not bolder text.
- **No contradictions between files.** Claude may follow either side.
- **References.** In `CLAUDE.md` and rules, name files and symbols (`FileStore.saveFilesToSave` in `src/frontend/stores/FileStore.ts`): names survive edits. Line links (`file.ts#L42`) go only in the status file; when you edit a file it links to, check those links.
- **Maintainer notes** in `CLAUDE.md` go in HTML comments (`<!-- -->`). They are stripped before loading and cost no context.

## How Claude Code loads this

- **`CLAUDE.md`** at the repo root (and in parent folders) loads in full at session start. A `CLAUDE.md` in a subfolder loads when Claude touches files there.
- **`@path` imports load immediately** with the importing file, so they save no context. That is why `docs/` files are linked, never `@`-imported. To mention a path without importing it, use backticks or a Markdown link.
- **`.claude/rules/`** files with `paths:` load when Claude reads or edits a matching file.
- **What is loaded:** `/memory` lists the instruction files, `/context` shows context usage.

## Sources

- [Claude Code: memory and CLAUDE.md](https://code.claude.com/docs/en/memory): file locations, load order, the 200-line target, `@` imports, `.claude/rules/` and `paths:`, HTML comments.
- [Claude Code: best practices](https://code.claude.com/docs/en/best-practices): what to include and leave out, the "could Claude learn this from the code" test, emphasis versus hooks.
- [Using CLAUDE.md files](https://www.claude.com/blog/using-claude-md-files): CLAUDE.md is ongoing work; start simple; no secrets.
- [HumanLayer: Writing a good CLAUDE.md](https://ziyunli.github.io/quartz/notes/areas/ai-assisted-development/Writing-a-good-CLAUDE.md): keep it short, load details on demand, let linters handle style.
