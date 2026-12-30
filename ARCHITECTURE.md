# Architecture

## Purpose

NCBPOWER AI SKILLS packages a local governance layer for DeepSeek Harness. It has four jobs:

1. Decide when a skill may be used.
2. Create project instructions for new projects.
3. Ask the right question when work starts on an existing project.
4. Keep design and programming rules visible across projects and languages.

It is intentionally file-based. There is no runtime server, database, account, or dashboard.

## Layers

```text
Built-in DSH behavior
        |
User-level global constitution (AGENTS.md)
        |
Project instructions (AGENTS.md / CLAUDE.md / docs/agents)
        |
Global design and coding constitution
        |
Selected skill content
```

The user's direct request is above all of these. System and developer instructions are above the user-level files. The Global Design and Coding Constitution is a floor: a project can add to it but cannot weaken it without the user's direct request.

## Installable payload

The installer copies the `dsh/` directory and the `skills/` directory into a DSH home.

| Repository source | Installed path | Role |
|---|---|---|
| `dsh/AGENTS.md` | `<dsh-home>/AGENTS.md` | Global DSH constitution |
| `dsh/memory/` | `<dsh-home>/memory/` | Preferences, skill metadata, project log, constitutions |
| `dsh/bootstrap/` | `<dsh-home>/bootstrap/` | Project instruction templates |
| `dsh/scripts/bootstrap-project.mjs` | `<dsh-home>/scripts/bootstrap-project.mjs` | Project bootstrap |
| `skills/` | `<dsh-home>/skills/` | 80 active skills + 6 retired aliases |
| `licenses/` | `<dsh-home>/memory/licenses/` | Third-party license texts |
| `LICENSE` | `<dsh-home>/memory/licenses/NCBPOWER-AI-SKILLS-MIT.txt` | Custom MIT license |

## Path tokens

Governance files and project templates are distributed with `{{DSH_HOME}}` placeholders. The installer replaces them with the absolute target path when copying.

Project templates contain two kinds of placeholders:

- `{{DSH_HOME}}`: rendered by the installer.
- `{{PROJECT_NAME}}`, `{{DATE}}`, `{{ROOT}}`, `{{STACK}}`, `{{COMMANDS}}`, `{{TRACKER_NAME}}`, and `{{TRACKER_SUMMARY}}`: rendered by the project bootstrap.

The bootstrap script can also substitute `{{DSH_HOME}}` itself, so it works if the templates are read directly from the source tree. In the installed copy the token is already resolved.

## Session flow

1. DSH loads `<dsh-home>/AGENTS.md`.
2. The agent reads project instructions when a project is present.
3. New project without `AGENTS.md`/`CLAUDE.md`: the agent runs the bootstrap.
4. Existing project: the agent performs a read-only exploration and, if the requested work type is unclear, asks one multi-select intake question.
5. The agent proposes the primary and supporting skill and waits for approval.
6. On approval, it loads the skill and works under the project instructions and the design/coding constitution.
7. At the end, it records work and updates the project docs or memory when required.

## Skill catalog

The `skills/` directory contains 86 skill directories. Each uses the Agent Skills convention of a `SKILL.md` file with frontmatter.

Active skills are model-invocable. There are no `disable-model-invocation` flags on active skills, so the agent may propose any of them, but the approval gate still applies.

Six retired aliases keep `disable-model-invocation: true`. They are user-invocable compatibility shims for old animation skill names. They redirect to `emil-design-eng` or `improve-animations` modes.

Retired alias map:

| Alias | Replacement |
|---|---|
| `animate` | `emil-design-eng` |
| `animation-performance` | `improve-animations performance` |
| `find-animation-opportunities` | `improve-animations find` |
| `remove-animations` | `improve-animations remove` |
| `review-animations` | `improve-animations review` |
| `interrupt-ui` | `improve-animations interrupt` |

## Project bootstrap

`bootstrap-project.mjs` is a single-file Node script. It:

- resolves a project root from the nearest `.git` directory or the supplied directory;
- refuses to treat the home directory, a drive root, or a DSH directory as a project root;
- detects Node.js/TypeScript, Tauri, Rust, Python, Go, PHP, Ruby, Flutter/Dart, and .NET;
- reads package scripts and package-manager lockfiles to suggest commands;
- writes `AGENTS.md` and six `docs/agents/` files;
- skips a project that already has `AGENTS.md` or `CLAUDE.md`;
- appends the project to `memory/PROJECTS.md` without duplicating a path;
- never writes application code.

The bootstrap is the only instruction-writing action allowed without the skill approval gate.

## Existing-project intake

The existing-project workflow is a global behavior. It is triggered at the start of work on a project with existing files or instructions. It does not replace the design/coding constitution; it runs before it.

- If the work type is clear, the agent classifies it and moves to skill proposal.
- If the work type is unclear, the agent asks one multi-select question.
- If a choice has branches (for example existing product UI vs a new page), the agent may ask one follow-up or infer the branch from the request.
- A work-type choice is not skill approval.
- The agent does not assume a redesign, audit, or restructuring because the project exists.

The detailed workflow and skill map live in `dsh/memory/EXISTING_PROJECT_CONSTITUTION.md`.

## Memory model

Memory is split by scope:

- **Global:** user preferences, the global constitution, the design/coding constitution, existing-project rules, skill metadata, and installation records.
- **Project:** `AGENTS.md`, `docs/agents/`, ADRs, glossary, product/design docs, and the project's own files.

Project memory is not copied into global memory. Administrative records are updated automatically; explicit user preferences are recorded immediately, while inferred preferences are shown first.

## Installer

`scripts/install.mjs` is a cross-platform Node.js script with no third-party dependencies.

- Default target: `DSH_HOME` or `~/.dsh`.
- Default behavior: safe merge. Existing files and existing skill directories are skipped.
- `--force`: backs up the target to `<dsh-home>/.ncbpower-backups/<timestamp>/` before replacing it.
- `--dry-run`: prints what would happen without writing.
- `--dsh-home`: selects a non-default DSH home.

The installer refuses the user's home directory, a filesystem root, and the source repository itself. It does not write outside the selected target.

## Tests

`tests/install.test.mjs` uses Node's built-in test runner and only Node APIs. It covers:

- help and dry-run;
- default installation and file/token checks;
- safe merge and skip behavior;
- force-mode backups and replacement;
- the installed bootstrap and its generated project files.

The command is:

```powershell
npm test
```

The third-party test files inside `skills/security-audit` are upstream tests and are intentionally not part of this repository's test command. They exercise the bundled security-audit skill itself and depend on upstream tooling.

## Design decisions

- **Instructions over a plugin.** The system uses Markdown and a small bootstrap script, so it can be audited and changed without a plugin build. The trade-off is that the approval gate is a policy, not a technical lock.
- **English repository, user-language runtime.** Documentation and custom instructions are English; upstream test fixtures may include non-English Unicode sample data. The installed agent responds in the user's language.
- **One primary skill per stage.** This prevents conflicting design and engineering processes from being stacked.
- **No mandatory network.** The installer and bootstrap do not require network access. Some individual skills may fetch data when used; review them before use.
- **No duplicate production data.** Project data and personal paths are excluded from this repository.
- **Third-party content stays attributed.** Active third-party skills are bundled as-is except for the model-invocation flag change and the English translation of Chinese reference documentation in three Rust skills; licenses remain in `licenses/`.

## Deliberate scope limits

This repository bundles the curated core and the Rust/OpenSpec bundle. It does not include the old duplicate copies, the HyperFrames video bundle, GitNexus, or the Vercel `find-skills` utility. Those were outside the approved package scope. The governance layer still allows installing them separately if a project needs them.

The installer does not include an uninstall command. Rollback uses the backup directory and manual restore.

Upstream hooks and provider plugins are not installed. The skill files are present, but optional integrations must be configured from their upstream documentation.
