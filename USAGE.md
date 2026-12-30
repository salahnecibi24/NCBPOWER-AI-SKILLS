# Usage

NCBPOWER AI SKILLS is designed to be used from ordinary DSH conversation. You do not call an API or start a service. The value comes from the instructions the agent loads, the project files it creates, and the skill approval gate.

## The operating contract

The installed global constitution tells the agent, in order:

1. Follow the user's direct request.
2. Follow the project's instructions, without weakening the Global Design and Coding Constitution.
3. Follow the global DSH constitution.
4. Follow the selected skill.

A project can make the design and coding rules stricter. It cannot weaken the floor without your direct request. System and developer instructions always sit above the user-level files.

## New project

When you start real work in a project that has no `AGENTS.md` and no `CLAUDE.md`:

1. The agent runs `~/.dsh/scripts/bootstrap-project.mjs` automatically.
2. The script creates `AGENTS.md` and `docs/agents/` with issue-tracker, triage, domain, design, programming, and skill instructions.
3. The agent reads the generated files and reports what it created.
4. The agent proceeds with the task, proposing any skill it needs.

The bootstrap is structural setup. It is explicitly allowed to run without the skill approval gate. It never changes application code.

Example:

> User: "Create a small Tauri app for tracking reading lists."

The agent sees no project instructions, bootstraps the project, detects Tauri, verifies the generated commands, and then starts work.

## Existing project

When you work on a project that already has files or instructions, the agent first explores read-only. If your request does not make the work type clear, it asks one question and allows more than one answer:

- Design / interface
- Modification or new feature
- Bug fix
- Security / privacy / sensitive data
- Review / quality
- Performance
- Restructuring / refactoring
- Documentation / setup / migration
- Research / inspection only
- Unsure / other

After your answer, the agent proposes a primary skill and any supporting skills, explains them, and waits for approval.

Example:

> User: "Let's work on this project."

The agent asks the work-type question because the request does not say what to do.

Example:

> User: "Fix the duplicate-notification bug in the settings screen."

The work type is already clear (bug fix), so the agent does not ask the work-type question. It may still propose `diagnosing-bugs` and wait for approval before loading it.

The full intake rules and skill map are in `dsh/memory/EXISTING_PROJECT_CONSTITUTION.md`.

## The skill approval gate

Before loading a skill, the agent shows:

1. The skill name.
2. What it does.
3. Why it fits this task.
4. Its scope.
5. The expected output.
6. A nearby or overlapping skill and why it chose this one.

Then it waits. This is deliberate. Skills are powerful because they change the agent's process; the gate keeps that change visible.

No approval gate is needed when you type `/skill-name` directly, explicitly request the skill, explicitly say "automatic" or "no questions" for a task, or when a sub-skill belongs to a primary skill you already approved. The bootstrap script is also exempt because it is project setup, not a work skill.

Examples of direct requests:

```text
/tdd
/security-audit
Use the design-taste-frontend skill for this new landing page.
```

Examples that still need a proposal:

```text
Improve the design of the settings page.
Review this branch for quality.
Audit the project for security issues.
```

The agent will first propose `impeccable`, `code-review`, or `security-audit` respectively, rather than silently loading one.

## Design work

- New public site, page, or visual identity: `design-taste-frontend` is the primary proposal.
- Existing product UI, critique, audit, or polish: `impeccable` is the primary proposal.
- Motion: `emil-design-eng` for new motion, `improve-animations` for review or repair.
- Copy: `taste-copywriting`.
- The two design primaries are never stacked in the same pass.

The design instructions and the Global Design and Coding Constitution prohibit automatic redesign, generic AI styling, and decorative motion that hurts responsiveness. They also require visual verification on real viewports.

## Engineering work

For small tasks, direct work is fine. For larger tasks, the agent may propose:

```text
grill-with-docs or grill-me
    -> to-spec
    -> to-tickets
    -> implement or implement-spec
    -> tdd
    -> code-review
```

For hard bugs: `diagnosing-bugs`, then `tdd`, then `code-review`.

For architecture: `improve-codebase-architecture` or `codebase-design`, with `domain-modeling` when terms or ADRs are needed.

For security: `security-audit` with a limited scope by default. A full six-phase audit is not started unless you ask for it.

## The design and coding constitution

Before design or coding work, the agent reads:

- `~/.dsh/memory/CODING_CONSTITUTION.md`
- `~/.dsh/memory/CODING_CONSTITUTION-LANGUAGES.md`, only the section for the project's language.

The core rules are:

- Design without duplication: one source of truth for data, state, text, tokens, and documentation.
- Sensitive data protection: minimum collection, least privilege, secrets outside source, safe logging, safe tests, safe backups.
- Code protection: preserve existing behavior, avoid unnecessary rewrites, secure boundaries, review dependencies and licenses.
- Deliberate design and programming: understand first, compare options, define failure paths, verify with tests or real checks.
- Lightweight, fast, and reliable: fewer dependencies and layers, measured performance, no security shortcuts.
- Beyond clichés: avoid automatic blue-purple gradients, generic marketing copy, boilerplate code, and unnecessary layers.

Language-specific rules cover JavaScript/TypeScript, Rust/Tauri, Python, Go, C#/.NET, Java/Kotlin, Swift, PHP, C/C++, SQL, Shell/PowerShell, and an explicit path for other languages.

## Memory

The installed memory files are plain Markdown:

- `PREFERENCES.md`: defaults for communication, skills, automation, releases, and data.
- `SKILL_LIBRARIES.md`: sources, versions, licenses, and retired aliases.
- `PROJECTS.md`: automatic bootstrap history.
- `CODING_CONSTITUTION.md`, `CODING_CONSTITUTION-LANGUAGES.md`, and `EXISTING_PROJECT_CONSTITUTION.md`: the governing rules.

The agent maintains administrative memory and the project log. An inferred preference is shown before it is added. An explicit preference is recorded.

To customize the system, edit `~/.dsh/memory/PREFERENCES.md` and the relevant constitution. Keep one source of truth: do not copy long rules into every project.

## Language

The repository is English. The installed instructions tell the assistant to reply in the user's language. To change the default, edit the communication line in `~/.dsh/AGENTS.md` and `~/.dsh/memory/PREFERENCES.md`.

Interface direction follows the project's locale. RTL is a supported design requirement, not an Arabic-only one.

## Adding your own skills

1. Create `skills/<name>/SKILL.md` with a clear description and frontmatter:
   ```yaml
   ---
   name: my-skill
   description: When and why to use this skill.
   ---
   ```
2. Add real instructions, scripts, and references inside the skill directory.
3. Record its source and license in `THIRD_PARTY.md` and, if installed as part of this package, in `dsh/memory/SKILL_LIBRARIES.md`.
4. Add it to the routing references if it has a distinct role.
5. Run `npm test` and verify the skill count in the test if it is part of the bundled set.

For a private skill, keep it in `~/.dsh/skills` and document that it is local rather than adding it to this public repository.

## What "automatic" does not mean

- It does not mean a skill runs without approval. The gate still applies, except for explicit user invocations.
- It does not mean the model is locked to the policy. It is a written contract, not a sandbox.
- It does not mean new project bootstrap is a background watcher. The agent runs it when it first enters the project.
- It does not mean the agent makes design, security, or restructuring decisions for you. Existing projects start with a work-type question.

## Quick reference

| Goal | Prompt |
|---|---|
| Work in a new app | "Create a new Tauri app..." |
| Ask what to do in an existing project | "Let's work on this project." |
| Fix a bug | "Fix the bug in..." |
| Review a change | "Review this branch." |
| Audit security | "Audit this repository for security issues." |
| Ask for a skill directly | "/tdd" or "Use the security-audit skill." |
| Preview installation | `node scripts/install.mjs --dry-run` |
| Update with backup | `node scripts/install.mjs --force` |
