# NCBPOWER AI SKILLS

**A reusable, approval-first skill and governance system for DeepSeek Harness (DSH).**

NCBPOWER AI SKILLS is not a hosted service or a framework. It is a set of local instruction files, a deterministic project bootstrap, a safe installer, and a curated skill catalog. It gives DSH a written operating system for design and programming work without adding a runtime service or database. Node.js is required for the installer and bootstrap.

The repository contains **80 active skills**, **6 retired compatibility aliases**, the global DSH constitution, a design and coding constitution, a dedicated workflow for existing projects, memory templates, and documentation. All NCBPOWER-authored documentation and instructions are in English; a small number of upstream reference and test files include non-English Unicode examples to exercise internationalization. The installed assistant still replies in the user's language.

## Contents

- [Why this exists](#why-this-exists)
- [At a glance](#at-a-glance)
- [Quick start](#quick-start)
- [What gets installed](#what-gets-installed)
- [How a session runs](#how-a-session-runs)
- [Included skills](#included-skills)
- [Documentation](#documentation)
- [Design choices](#design-choices)
- [Limitations](#limitations)
- [Testing](#testing)
- [License](#license)
- [Repository layout](#repository-layout)

## Why this exists

Agent systems fail in predictable ways: skills load when they do not fit, new projects get inconsistent instructions, existing projects get redesigned without being asked, and code grows without a shared standard. NCBPOWER AI SKILLS makes those decisions explicit:

- Skills are proposed and explained before use.
- New projects receive instruction files automatically.
- Existing projects use a short work-type intake before a skill is chosen.
- Design and code follow one written floor, including language-specific rules.
- Memory is plain Markdown with one source of truth.

## At a glance

| Part | What it does |
|---|---|
| Global DSH constitution | Priority, skill approval gate, automatic bootstrap, routing, memory, safety, existing-project intake |
| Design and Coding Constitution | Duplication, sensitive data, code protection, deliberate design, performance, resistance to AI clichés |
| Language appendix | 11 language/framework profiles and a rule for other languages |
| Existing-project constitution | Asks what kind of work is needed, then maps the answer to a skill |
| Bootstrap script | Creates `AGENTS.md` and `docs/agents/` in a new project |
| Installer | Installs the payload into a DSH home with safe merge, dry-run, and backups |
| Skill catalog | Matt Pocock, Emil Kowalski, Taste, Impeccable, Cloudflare Security Audit, Rust/OpenSpec |
| Tests | Exercises the installer, safe merge, force backup, bootstrap, and generated files |

## Quick start

Requirements: Node.js 18 or newer and a DeepSeek Harness installation.

```powershell
git clone https://github.com/salahnecibi24/NCBPOWER-AI-SKILLS.git
cd NCBPOWER-AI-SKILLS
node scripts/install.mjs --dry-run
node scripts/install.mjs
```

Start a new DSH session after installation so the new `~/.dsh/AGENTS.md` is loaded.

The default install is a **safe merge**: missing files and skills are added, while existing files are left untouched. To replace existing files, use `--force`; it backs them up first under `~/.dsh/.ncbpower-backups/`. Use `--dsh-home` for a custom location:

```powershell
node scripts/install.mjs --dsh-home "D:\dsh-home"
node scripts/install.mjs --dsh-home "D:\dsh-home" --force
node scripts/install.mjs --help
```

## What gets installed

- `~/.dsh/AGENTS.md` — the global DSH constitution.
- `~/.dsh/memory/` — user preferences, constitutions, the existing-project system, project log, skill sources, and licenses.
- `~/.dsh/bootstrap/` — English project instruction templates.
- `~/.dsh/scripts/bootstrap-project.mjs` — the deterministic project bootstrap.
- `~/.dsh/skills/` — 86 skill directories: 80 active skills and 6 retired aliases.

See [INSTALL.md](INSTALL.md) for the full installation, update, verification, and rollback instructions.

## How a session runs

1. DSH loads the global `AGENTS.md` before project instructions.
2. In a new project with no `AGENTS.md` or `CLAUDE.md`, the agent runs the bootstrap automatically and creates the project instructions.
3. In an existing project, the agent reads the project first. If the request does not state what kind of work is needed, it asks one multi-select question: design, modification, bug fix, security, review, performance, restructuring, documentation/setup, research, or unsure.
4. After the work type is known, the agent proposes the primary and supporting skill, explains them, and waits for approval.
5. Work follows the Global Design and Coding Constitution, the project instructions, and the relevant language profile.

The skill approval gate applies unless the user typed a skill name directly, explicitly requested the skill or automatic mode, or a sub-skill belongs to an approved primary skill. The agent must explain any deviation.

## Included skills

The package contains:

| Source | Skills | License |
|---|---:|---|
| Matt Pocock Skills 1.3.2 | 27 | MIT |
| Emil Kowalski Skills | 16 | MIT |
| Taste Skill 2.6.0 | 2 | MIT |
| Impeccable 4.13.22 | 1 | Apache-2.0 |
| Cloudflare Security Audit | 1 | MIT |
| Rust Skills / OpenSpec | 33 | Apache-2.0 |
| NCBPOWER compatibility aliases | 6 | MIT |

The full list, retired-name map, and source commits are in [SKILLS.md](SKILLS.md) and [dsh/memory/SKILL_LIBRARIES.md](dsh/memory/SKILL_LIBRARIES.md). Third-party attribution and license texts are in [THIRD_PARTY.md](THIRD_PARTY.md) and [licenses/](licenses/).

## Documentation

- [INSTALL.md](INSTALL.md) — setup, safe merge, force and backups, custom DSH home, verification, rollback.
- [USAGE.md](USAGE.md) — how the approval gate, bootstrap, existing-project intake, and skill routing work in practice.
- [ARCHITECTURE.md](ARCHITECTURE.md) — layers, execution flow, design decisions, and limitations.
- [SKILLS.md](SKILLS.md) — bundled skill catalog and retired aliases.
- [CONTRIBUTING.md](CONTRIBUTING.md) — adding skills, updating libraries, and validating changes.
- [SECURITY.md](SECURITY.md) — reporting and scope.
- [THIRD_PARTY.md](THIRD_PARTY.md) — upstream sources, versions, licenses, and modifications.
- [CHANGELOG.md](CHANGELOG.md) — release history.

## Design choices

- **Local by default.** No server, database, hosted control plane, or telemetry.
- **Safe install.** Existing instruction files and skills are preserved unless the user explicitly asks to replace them.
- **Explicit approval.** The model can discover all active skills but must explain and request approval before loading one.
- **One primary skill per stage.** Overlapping design or engineering skills are not stacked.
- **A written floor.** Project files may make the design/coding rules stricter, not weaker.
- **Human-readable source.** Constitutions, memory, and templates are Markdown; the scripts are plain Node.js.
- **English repository, user's language at runtime.** Documentation and custom instructions are English; the installed agent follows the user's language.

## Limitations

- The system is built for DSH. The skill files follow Agent Skills conventions, but the governance layer is DSH-specific.
- The approval gate is a written policy, not an operating-system sandbox or a hard technical lock. It reduces variance; it is not a security boundary.
- Automatic project bootstrap is triggered by agent instructions, not by a background filesystem watcher.
- Upstream Impeccable/Taste hooks and provider plugins are not installed or activated. Their skill files are included, and some skill folders may contain upstream plugin files; follow each upstream README for optional integration.
- Third-party skills keep their own scripts, dependencies, and behaviors. Review a skill before using it on sensitive work.
- The bundled upstream tests under `skills/security-audit` are not part of this repository's test command; `npm test` runs the installer and bootstrap tests only. Some upstream test fixtures and reference examples intentionally include non-English Unicode data for internationalization checks.

## Testing

```powershell
npm test
```

The test command runs [tests/install.test.mjs](tests/install.test.mjs), which checks help, dry-run, default installation, safe merge, force backups, the bootstrap, and generated project files. It does not need network access.

## License

Custom NCBPOWER content is MIT licensed; see [LICENSE](LICENSE). Bundled third-party skills remain under their upstream licenses; see [THIRD_PARTY.md](THIRD_PARTY.md). NCBPOWER is not affiliated with DeepSeek, Matt Pocock, Emil Kowalski, Taste Skill, Impeccable, Cloudflare, or the Rust Skills maintainers.

## Repository layout

```text
.
├─ README.md
├─ INSTALL.md, USAGE.md, ARCHITECTURE.md, SKILLS.md
├─ CONTRIBUTING.md, SECURITY.md, THIRD_PARTY.md, CHANGELOG.md
├─ LICENSE, package.json, .gitignore
├─ dsh/
│  ├─ AGENTS.md
│  ├─ memory/
│  ├─ bootstrap/templates/
│  └─ scripts/bootstrap-project.mjs
├─ skills/       # 80 active skills + 6 retired aliases
├─ licenses/     # third-party license texts
├─ scripts/install.mjs
├─ tests/install.test.mjs
└─ .github/workflows/ci.yml
```
