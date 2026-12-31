# Usage

NCBPOWER AI SKILLS is used from an ordinary agent conversation. You do not call an API or start a service. The value comes from the instructions the agent loads, the project files it creates, and the skill approval gate. The same behavior is available in DSH, Claude Code, Codex, and any host that can load the installed core and read `SKILL.md` files.

## The operating contract

The installed Global Agent Constitution tells the agent, in order:

1. Follow the user's direct request.
2. Follow the project's instructions, without weakening the Global Design and Coding Constitution.
3. Follow the Global Agent Constitution.
4. Follow the selected skill.

The project instructions item includes an explicit portability rule: at the start of work, the agent reads `AGENTS.md` and `CLAUDE.md` when they exist, even if its host normally loads a different project instruction filename.

A project can make the design and coding rules stricter. It cannot weaken the floor without your direct request. System and developer instructions always sit above the user-level files.

## New project

When you start real work in a project that has no `AGENTS.md` and no `CLAUDE.md`:

1. The agent runs the installed bootstrap automatically. The path is in the global instruction block: `<core>/scripts/bootstrap-project.mjs`.
2. The script detects the language stack, common frameworks, and workspace layout, then creates `AGENTS.md` and `docs/agents/` with issue-tracker, triage, domain, design, programming, and skill instructions. Detection is manifest/name-based; verify any command before relying on it.
3. The agent reads the generated files and reports what it created.
4. The agent proceeds with the task, proposing any skill it needs.

For a default DSH install, `<core>` is `~/.dsh`. For Claude Code, Codex, and generic installs, the default is `~/.ncbpower`. The installer writes the exact path into the native instruction file.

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

After your answer, the root agent runs the host's deterministic `skill_route` tool when available, then optionally `skill_scout`, or uses the CLI on hosts without a hook. It explains the resulting shortlist and waits for approval.

Example:

> User: "Let's work on this project."

The agent asks the work-type question because the request does not say what to do.

Example:

> User: "Fix the duplicate-notification bug in the settings screen."

The work type is already clear (bug fix), so the agent does not ask the work-type question. It may still propose `diagnosing-bugs` and wait for approval before loading it.

The full intake rules and skill map are in [core/memory/EXISTING_PROJECT_CONSTITUTION.md](core/memory/EXISTING_PROJECT_CONSTITUTION.md).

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

A skill is a folder with a `SKILL.md` file. If your host has no native skill command or tool, the agent can read the chosen `SKILL.md` and its references after you approve it. The global instruction block names the installed skill directory.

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

## Deterministic routing and the dedicated skill scout

The core includes a deterministic metadata router. It reads `<core>/skills-registry.json`, returns one primary skill plus at most two supporting skills, and reports confidence, uncertainty, overlap/conflict data, cache status, and `skillBodiesLoaded: 0`. It never reads a `SKILL.md` body. The approval gate still follows it.

```powershell
node "<core>/scripts/ncbpower.mjs" route --task "Review this Rust code for unsafe" --json
```

The optional DSH plugin in `skills/skill-scout/dsh-plugin/` adds a `skill_route` tool for the root, an optional `skill_scout` routing child, and a scoped guard. The child has the catalog and router but cannot call other tools; skill-body `/name` injections are removed from its pre-step messages. Enable it from DSH **Plugins** if you want this path. The user can explicitly skip routing, and hosts without the plugin use the CLI or the normal proposal gate.

The router selects from registry metadata only. It cannot verify the local project's actual stack or files, so the root should still apply its own project reading before the final proposal.

## Progressive skill context

After approval, do not load every reference file. Start with the skill body, then add only task-relevant references:

```powershell
node "<core>/scripts/ncbpower.mjs" context load --skill tdd --level 1 --task "write tests first" --json
node "<core>/scripts/ncbpower.mjs" context load --skill improve-animations --level 2 --task "animation stutters"
```

| Level | Meaning |
|---|---|
| 0 | Registry metadata only; no file is read from the skill folder |
| 1 | The `SKILL.md` body |
| 2 | The body plus task-relevant references |
| 3 | The body plus all references that fit the budget |

The default budget is 12,000 estimated tokens. The result reports used and remaining tokens, omitted references with reasons, body integrity, and a stable metadata/body prefix hash. A body that does not fit fails; raise the budget explicitly instead of truncating it. The loader is local and does not grant approval.

Duplicate instructions can be checked with:

```powershell
node "<core>/scripts/ncbpower.mjs" context duplicates --files "AGENTS.md,docs/agents/skills.md"
```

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

- `<core>/memory/CODING_CONSTITUTION.md`
- `<core>/memory/CODING_CONSTITUTION-LANGUAGES.md`, only the section for the project's language.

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

They live under `<core>/memory/`. The agent maintains administrative memory and the project log. An inferred preference is shown before it is added. An explicit preference is recorded.

Memory 2.0 keeps global and project layers separate and adds local tools:

```powershell
node "<core>/scripts/ncbpower.mjs" memory layers --project <project>
node "<core>/scripts/ncbpower.mjs" memory search --query "skill approval"
node "<core>/scripts/ncbpower.mjs" memory scan
node "<core>/scripts/ncbpower.mjs" memory manifest --out "<core>/memory/manifest.json"
node "<core>/scripts/ncbpower.mjs" memory verify
node "<core>/scripts/ncbpower.mjs" memory migrate
```

`memory scan` reports duplicate blocks, opposite-polarity conflicts, and credential-shaped content with redacted previews. `memory manifest`/`verify` track file hashes. `memory migrate` is a dry run unless `--apply` is given; apply backs up files and refuses when secrets are found. See [MEMORY.md](MEMORY.md).

To customize the system, edit `<core>/memory/PREFERENCES.md` and the relevant constitution. Keep one source of truth: do not copy long rules into every project. `PREFERENCES.md` and `PROJECTS.md` are protected from forced updates; other core files can be replaced by `--force`, so back up local edits to those files before updating. The installation manifest lets `--upgrade` replace unchanged managed files while preserving files you edited; `--verify` reports any difference between the manifest and the installed files.

## Governance and approvals

The optional `ncbpower` engine evaluates tool calls and skill loads against a local policy. It is advisory unless a host hook calls it. DSH has an optional Host plugin that does this for its tool pipeline; the installer copies the plugin but does not enable it.

```powershell
node core/scripts/ncbpower.mjs policy validate
node core/scripts/ncbpower.mjs evaluate --operation operation.json --project .
node core/scripts/ncbpower.mjs approve --scope session --value <id> --target operation --target-value file.write
node core/scripts/ncbpower.mjs audit verify
```

The default mode is `balanced`: ordinary low-risk project operations proceed, while sensitive, destructive, out-of-scope, tool-policy, and high-risk operations still require approval. Use `strict` if every mutation should ask. `autonomous` and `custom` modes are configured in `<core-home>/config/governance.policy.json`. High-risk and destructive operations always require approval; tool and skill deny lists cannot be overridden by an approval. The audit log is redacted and hash-chained, but it is not a sandbox or a tamper-proof remote ledger. See [GOVERNANCE.md](GOVERNANCE.md).

## Language

The repository is English. The installed instructions tell the assistant to reply in the user's language. To change the default, edit the communication line in `<core>/AGENTS.md` and `<core>/memory/PREFERENCES.md`.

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
3. Record its source and license in [THIRD_PARTY.md](THIRD_PARTY.md) and, if installed as part of this package, in [core/memory/SKILL_LIBRARIES.md](core/memory/SKILL_LIBRARIES.md).
4. Add it to [registry/sources.json](registry/sources.json) and [registry/taxonomy.json](registry/taxonomy.json), then run `node scripts/build-registry.mjs`.
5. Add it to the routing references if it has a distinct role.
6. Run `node scripts/build-registry.mjs --check`, `node core/scripts/ncbpower.mjs registry validate`, and `npm test`; update the catalog counts if it is part of the bundled set.

For a private skill, keep it in the host's skill directory (for example `~/.dsh/skills` or `~/.claude/skills`) and document that it is local rather than adding it to this public repository. The Agent Skills CLI uses the same `skills/<name>/SKILL.md` convention.

## Skills-only installation

If you only need the skills and your host does not need this governance core, install them with the Agent Skills CLI:

```powershell
npx skills add salahnecibi24/NCBPOWER-AI-SKILLS -g -a '*' --copy
```

This route does not install the approval-gate constitution, the bootstrap, or the memory files. The full installer is required for the behavior described in this document.

## What "automatic" does not mean

- It does not mean a skill runs without approval. The gate still applies, except for explicit user invocations.
- It does not mean the model is locked to the policy. The constitution is a written contract, not a sandbox. The optional DSH governance plugin adds a tool-path check when installed, but it is still not a sandbox.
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
| Preview DSH installation | `node scripts/install.mjs --dry-run` |
| Preview a Claude Code install | `node scripts/install.mjs --agent claude-code --dry-run` |
| Verify an installation | `node scripts/install.mjs --verify` |
| Upgrade managed files safely | `node scripts/install.mjs --upgrade` |
| Roll back the latest transaction | `node scripts/install.mjs --rollback` |
| Uninstall NCBPOWER files | `node scripts/install.mjs --uninstall` |
| Update with backup (explicit replace) | `node scripts/install.mjs --force` |
| Validate governance policy | `node core/scripts/ncbpower.mjs policy validate` |
| Validate the skill registry | `node core/scripts/ncbpower.mjs registry validate` |
| Route a task deterministically | `node core/scripts/ncbpower.mjs route --task "<brief>" --json` |
| Load skill context progressively | `node core/scripts/ncbpower.mjs context load --skill tdd --level 1 --task "<brief>" --json` |
| Search memory lexically | `node core/scripts/ncbpower.mjs memory search --query "<text>"` |
| Scan memory for conflicts/secrets | `node core/scripts/ncbpower.mjs memory scan` |
| Check governance audit | `node core/scripts/ncbpower.mjs audit verify` |
| Grant a scoped approval | `node core/scripts/ncbpower.mjs approve --scope session --value <id> --target operation --target-value file.write` |
