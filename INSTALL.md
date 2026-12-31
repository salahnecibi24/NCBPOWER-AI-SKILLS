# Installation

## Requirements

- Node.js **18 or newer**.
- Git to clone this repository.
- A supported agent host for the runtime behavior. The installer itself does not need DSH, Claude Code, or Codex to be running.
- Network access only to clone the repository or to run the Agent Skills CLI. The installer and bootstrap do not use the network, do not run package managers, and do not install global npm packages.

## Install routes

1. **Full governed install** — use `scripts/install.mjs`. It installs the core and skills and connects them to the agent's global instruction file.
2. **Skills only** — use the official Agent Skills CLI when the agent already has its own governance or you only want the skill catalog.

```powershell
npx skills add salahnecibi24/NCBPOWER-AI-SKILLS -g -a '*' --copy
```

The skills-only route does not install the NCBPOWER core, project bootstrap, memory, or managed instruction block. See [COMPATIBILITY.md](COMPATIBILITY.md) for the tradeoffs.

## Built-in profiles

| Profile | Core | Global instruction integration | Skills |
|---|---|---|---|
| `dsh` (default) | `~/.dsh` | `~/.dsh/AGENTS.md` is the global instruction file | `~/.dsh/skills` |
| `claude-code` | `~/.ncbpower` | managed block in `~/.claude/CLAUDE.md` | `~/.claude/skills` |
| `codex` | `~/.ncbpower` | managed block in `~/.codex/AGENTS.md` | `~/.agents/skills` |
| `generic` | `--core-home` or `~/.ncbpower` | managed block in `--instructions-file` | `--skills-dir` |

Notes:

- DSH keeps the v1 layout by default. `--dsh-home` and the `DSH_HOME` environment variable still work.
- Claude Code and Codex share `~/.ncbpower` by default, so their memory has one source.
- The generic profile requires both `--instructions-file` and `--skills-dir`.
- `--home` overrides the user home that the defaults are resolved from. It is mainly for tests and portable workspaces.

## Quick start

Clone and preview first:

```powershell
git clone https://github.com/salahnecibi24/NCBPOWER-AI-SKILLS.git
cd NCBPOWER-AI-SKILLS
node scripts/install.mjs --dry-run
```

DSH (the existing default):

```powershell
node scripts/install.mjs
```

Claude Code:

```powershell
node scripts/install.mjs --agent claude-code --dry-run
node scripts/install.mjs --agent claude-code
```

Codex:

```powershell
node scripts/install.mjs --agent codex --dry-run
node scripts/install.mjs --agent codex
```

Another agent with a known instruction file and skill directory:

```powershell
node scripts/install.mjs --agent generic `
  --instructions-file "$HOME\.my-agent\GLOBAL.md" `
  --skills-dir "$HOME\.my-agent\skills"
```

Start a new agent session after installation so the instruction file is reloaded.

After installation, the shared core manifest at `<core-home>/.ncbpower-install.json` and one host manifest under `<core-home>/.ncbpower-install.hosts/` power maintenance. Use the same profile and core-home flags as the original install:

```powershell
node scripts/install.mjs --verify
node scripts/install.mjs --upgrade
node scripts/install.mjs --list-transactions
node scripts/install.mjs --rollback
node scripts/install.mjs --uninstall
```

`--verify` checks the shared core and the current host's managed file hashes and instruction-block hash. `--upgrade` replaces only managed files that are unchanged from the manifests and preserves modified files. `--rollback` restores the latest matching transaction; `--recover` restores the newest interrupted one. `--uninstall` removes managed targets while preserving protected user data and, without `--force`, modified managed files. See [Modes](#modes), [Updating](#updating), and [Rollback and uninstall](#rollback-and-uninstall).

### Custom DSH home

```powershell
node scripts/install.mjs --dsh-home "D:\dsh-home"
node scripts/install.mjs --dsh-home "D:\dsh-home" --force
```

`--dsh-home` is only valid with `--agent dsh`. Use `--core-home` to separate a shared core from the DSH home; the installer then writes a managed block into `~/.dsh/AGENTS.md` instead of treating the core as the DSH global instruction file.

## What is installed

The core contains:

- `AGENTS.md` — the Global Agent Constitution.
- `memory/PREFERENCES.md` — default user preferences.
- `memory/SKILL_LIBRARIES.md` — source, version, license, and retired-alias record.
- `memory/CODING_CONSTITUTION.md` — global design and coding rules.
- `memory/CODING_CONSTITUTION-LANGUAGES.md` — language profiles.
- `memory/EXISTING_PROJECT_CONSTITUTION.md` — task intake and skill selection for existing projects.
- `memory/PROJECTS.md` — project setup log template.
- `memory/licenses/` — third-party license texts and the custom MIT license.
- `bootstrap/templates/` — English project instruction templates.
- `scripts/bootstrap-project.mjs` — deterministic project bootstrap.
- `scripts/ncbpower.mjs` — local governance, registry, and routing CLI.
- `lib/governance/` — policy, risk, approval, audit, and engine modules.
- `lib/registry/` — registry validation, skill-tree integrity verification, deterministic router, and host adapter formatters.
- `lib/context/` — progressive context loader, budgets, and duplicate-instruction detection.
- `lib/memory/` — memory layers, manifests, retrieval, conflicts, secret scanning, and migration.
- `lib/text.mjs` — shared tokenization and stemming.
- `skills-registry.json` — generated machine-readable skill registry with provenance, risk, context cost, and integrity hashes.
- `config/governance.policy.json` — default governance policy.
- `integrations/dsh-governance/` — optional DSH Host plugin; copied but not enabled.
- `integrations/skill-routing/` — routing adapter guidance for DSH, Claude Code, Codex, and generic hosts.

The installer also maintains records under the core home:

- `.ncbpower-install.json` — the shared **core** manifest: schema version, package version, roots, components, registry hash, and every managed core file with its SHA-256 and source path;
- `.ncbpower-install.hosts/host-<instruction-hash>.json` — one **host** manifest per agent instruction file: agent profile, roots, components, instruction metadata including the managed-block SHA-256, and every managed skill file;
- `.ncbpower-transactions/core/<id>/` and `.ncbpower-transactions/hosts/<host-id>/<id>/` — a transaction header, append-only event log, manifest snapshot, and uninstall snapshots.

The shared core is recorded once. Codex and Claude Code can both install against the same `<core-home>` without sharing a manifest, skill directory, or transaction history. Uninstalling or rolling back one host keeps the core while another host manifest still references it; an explicit `--component core` uninstall or a core rollback is refused in that state. A combined schema-1 manifest from an earlier release is split on the next mutating operation, with the original kept as `<core-home>/.ncbpower-install.legacy-v1.json`.

The skill directory contains **87 skill directories**: **81 active skills** and **6 retired compatibility aliases**. The optional DSH plugin inside `skills/skill-scout/dsh-plugin/` is copied with its skill but is not enabled by this installer; enable it separately from DSH **Plugins**.

All `{{CORE_HOME}}` placeholders in the installed core are replaced with the chosen core path. Project placeholders such as `{{PROJECT_NAME}}` remain until the bootstrap creates a project.

### Managed instruction block

For Claude Code, Codex, and generic installs, the installer adds this block to the existing native instruction file:

```text
<!-- NCBPOWER-AI-SKILLS:START -->
## NCBPOWER AI SKILLS

Read and follow the NCBPOWER core at the start of any project work:
- Core instructions: `<core>/AGENTS.md`
...
- Skills: `<skills-dir>`
<!-- NCBPOWER-AI-SKILLS:END -->
```

The block points to the absolute core path, the project bootstrap, and the active skill directory. For these profiles, the installer never replaces the whole instruction file. If the file already contains a block, it skips it unless `--force` or `--upgrade` is used. Both refresh only the block and preserve the content outside it.

DSH's default install does not use a managed block; its core `AGENTS.md` is the native global instruction file. If you use `--core-home` with DSH and the core is elsewhere, the installer adds the managed block to `~/.dsh/AGENTS.md`.

### Backups

- Payload and skill backups: `<core-home>/.ncbpower-backups/<timestamp>/`.
- Instruction-file backups: `<instruction-file>.ncbpower-backup-<timestamp>`.
- Core manifest: `<core-home>/.ncbpower-install.json`.
- Host manifests: `<core-home>/.ncbpower-install.hosts/host-<id>.json`.
- Transaction records: `<core-home>/.ncbpower-transactions/core/<id>/` and `<core-home>/.ncbpower-transactions/hosts/<host-id>/<id>/`.

The installer applies the same safe-merge rules to existing payload files and skill directories. Existing skill directories are skipped unless `--force` or `--upgrade` applies; existing instruction content outside the managed block is never removed. `memory/PREFERENCES.md`, `memory/PROJECTS.md`, and `config/governance.policy.json` are protected user data or configuration: they are never replaced, including under `--force`, and are therefore not part of the forced backup set.

## Modes

### Safe merge (default)

- Missing payload files and skills are installed.
- Existing payload files and skill directories are **skipped**.
- Existing `memory/PREFERENCES.md`, `memory/PROJECTS.md`, and `config/governance.policy.json` are protected and are never replaced.
- An existing native instruction file is preserved. The installer appends the managed block when it is absent and skips it when it is present.
- Any existing instruction file that is changed is backed up first.
- The output lists every action and prints a summary.

This is the right default for a machine that already has agent configuration. Review skipped files before switching to `--force`.

### Dry run

```powershell
node scripts/install.mjs --agent codex --dry-run
node scripts/install.mjs --dsh-home "D:\dsh-home" --dry-run
```

Shows the planned actions and summary without writing anything. Use it before a first install or a forced update.

### Force

```powershell
node scripts/install.mjs --agent claude-code --force
```

Replaces existing payload targets and skill directories, except `memory/PREFERENCES.md`, `memory/PROJECTS.md`, and `config/governance.policy.json`, which are always preserved. Before replacing, each existing file or skill directory is copied to:

```text
<core-home>/.ncbpower-backups/<timestamp>/
```

An existing instruction block is refreshed, and the instruction file is backed up next to itself. Core payload file writes and instruction writes are atomic, skill-directory replacement is a recorded transaction operation, and the installer checks target paths for symbolic links before writing. Only use `--force` after reviewing the existing instructions and the backup location.

### Upgrade

```powershell
node scripts/install.mjs --agent claude-code --upgrade --dry-run
node scripts/install.mjs --agent claude-code --upgrade
```

`--upgrade` uses the manifest to distinguish a managed file that is unchanged from one the user edited:

- an unchanged managed file is replaced with the current package content and backed up;
- a modified managed file is preserved and reported;
- a missing managed file is installed;
- a managed file no longer present in the package is removed only in upgrade mode when it is unchanged; a modified orphan is preserved and relinquished;
- legacy `{{CORE_HOME}}` and `{{DSH_HOME}}` tokens in installed core files and memory are migrated, with backups, before the update;
- the managed instruction block is refreshed.

If no manifest exists, `--upgrade` adopts an existing installation: matching files are recorded in the applicable core or host manifest and differing files are preserved. Review the output and run `--upgrade` again, or use `--force`, to replace the differing files. When manifests exist, `--upgrade` defaults to the components recorded in them; `--component` and `--skill` restrict an upgrade to selected components or skills, and can also add a component that was not installed before. A host upgrade changes its own manifest and, when needed, the shared core; it does not rewrite another host's instruction file or skill directory.

### Selective install and update

```powershell
node scripts/install.mjs --component core
node scripts/install.mjs --component skills --skill tdd
node scripts/install.mjs --upgrade --component core
node scripts/install.mjs --uninstall --skill tdd
```

The components are `core`, `skills`, and `instructions`. `--component` accepts a repeated or comma-separated list. `--skill` accepts repeated or comma-separated skill ids. When `--skill` is given without `--component`, only the skills component is selected. Each maintenance action uses the core manifest and the current host manifest to find the other paths, so the same `--agent`, `--home`, or `--core-home` that located the installation is enough. For the DSH direct profile, the instruction file is the core `AGENTS.md`; use `--component core` rather than `--component instructions`.

### Transactions and recovery

Every managed target operation is appended to the relevant `<core-home>/.ncbpower-transactions/core/<id>/events.jsonl` or `<core-home>/.ncbpower-transactions/hosts/<host-id>/<id>/events.jsonl` before the target is changed. The transaction header records the scope, operation id, agent/host id, action, status, package version, roots, event-log name, and a manifest snapshot. A handled error rolls the transaction back. If the process is interrupted, the next install or uninstall refuses to continue until you run:

```powershell
node scripts/install.mjs --recover
node scripts/install.mjs --rollback --transaction-id <id>
```

`--recover` rolls back the newest transaction in `in-progress` or `rollback-failed` state. `--rollback` targets the latest transaction for the current host that is not already rolled back; use `--transaction-id` for a specific one, and add `--force` before rolling back an older transaction while newer ones are active. When another host manifest still references the shared core, rolling back a host transaction leaves the core in place; rolling back a core transaction is refused. Backups and transaction records are retained after rollback and uninstall so the action can be reversed. They are local recovery evidence, not signatures.

## Custom paths and shared cores

| Option | Effect |
|---|---|
| `--agent <name>` | Selects `dsh`, `claude-code`, `codex`, or `generic`. |
| `--home <path>` | Overrides the user home for default path resolution. |
| `--core-home <path>` | Places the core at a custom path. Default: `~/.dsh` for DSH, `~/.ncbpower` for other profiles. |
| `--dsh-home <path>` | Selects a custom DSH home. Ignored as an error for other profiles. |
| `--skills-dir <path>` | Overrides the skill directory. |
| `--instructions-file <path>` | Overrides the native instruction file. Required for generic. |
| `--component <list>` | Selects `core`, `skills`, and/or `instructions` for install, upgrade, or uninstall. |
| `--skill <list>` | Selects one or more skill ids for install, upgrade, or uninstall. |
| `--transaction-id <id>` | Selects a specific transaction for `--rollback`. |

Claude Code and Codex share `~/.ncbpower` by default. To share a core between DSH and another profile, use the same `--core-home` for both. For DSH, the installer writes the managed block into its instruction file when the core is elsewhere. If `~/.dsh/AGENTS.md` already contains an older full NCBPOWER constitution, back it up and remove the old full copy before switching layout, or those rules will remain next to the managed block.

A host manifest is bound to the `coreHome`, `skillsDir`, and `instructionFile` paths it records, and the core manifest is bound to `coreHome`. Installation and upgrade refuse a different target layout for the same core home or instruction file. Two instruction files cannot claim the same skill directory; use separate skill directories, a different core home, or review and remove the conflicting manifest before deliberately relocating the installation.

The generic profile is the extension point for other agents. The installer validates that the instruction file is a file and that the skill directory is a directory (or absent). It then installs the core and skills and updates the instruction file.

## Safety checks

The installer refuses to write directly into:

- the user's home directory;
- a filesystem root;
- the source repository itself or a directory inside it.

It also refuses a core home and skill directory that are the same path, refuses to write through symbolic links below the core, skill, or instruction roots, and rejects a linked transaction root or malformed manifest. It does not use the network. It writes only the selected core, skill directory, instruction file, manifest, and transaction records. Review `--dry-run` before installing into an existing agent home, and review the managed-block diff in the instruction file after installation.

## Verify the installation

Run the manifest check first. It compares every non-protected managed file in the shared core and the current host with its recorded SHA-256 and compares the managed instruction block with its recorded block hash; it exits non-zero on drift.

```powershell
node scripts/install.mjs --verify
node scripts/install.mjs --agent claude-code --verify
node scripts/install.mjs --list-transactions
```

Use `--verify` for a changed or missing file report. To inspect the action history, use `--list-transactions`; each line shows the transaction id, status, action, scope/agent, timestamp, operation count, and package version.

1. Confirm the files exist. For DSH:

```powershell
Get-ChildItem "$HOME\.dsh\AGENTS.md", "$HOME\.dsh\memory", "$HOME\.dsh\scripts", "$HOME\.dsh\skills"
```

For Claude Code:

```powershell
Get-ChildItem "$HOME\.ncbpower\AGENTS.md", "$HOME\.claude\CLAUDE.md", "$HOME\.claude\skills"
```

For Codex:

```powershell
Get-ChildItem "$HOME\.ncbpower\AGENTS.md", "$HOME\.codex\AGENTS.md", "$HOME\.agents\skills"
```

2. Confirm the skill count. The package installs 87 directories under the selected skill directory (81 active and 6 aliases), unless some were skipped.
3. Check the instruction file:
   - DSH: open `~/.dsh/AGENTS.md` and check that the paths point to the actual core.
   - Other profiles: open the native file and check the managed block between the `NCBPOWER-AI-SKILLS` markers. It should list the core and the skill directory.
4. Run the repository tests:

```powershell
npm test
```

5. Start a new agent session. The host must reload its instruction file.

## Optional DSH governance plugin

The installer copies the governance engine and the optional DSH Host plugin, but it does not enable the plugin. To use host-level tool enforcement:

1. Confirm that `<core-home>/lib/governance/` and `<core-home>/config/governance.policy.json` exist.
2. Validate the policy:

```powershell
node "$HOME\.dsh\scripts\ncbpower.mjs" policy validate
```

3. In DSH, open **Plugins**, choose **Add plugin**, and select `<core-home>/integrations/dsh-governance`.
4. Confirm the `ncbpower-governance` row is enabled.
5. Start a new session and review `<core-home>/state/audit.jsonl` after a few tool calls.

The plugin imports the shared engine from `<core-home>/lib/governance`, so install it in place rather than copying only the plugin directory. The approval gate in the constitution remains advisory; the plugin adds a tool-path check for DSH. See [GOVERNANCE.md](GOVERNANCE.md) for modes, risk levels, approvals, audit verification, and limits.

## Optional DSH Skill Scout plugin

The installer copies the `skill-scout` skill and registry/router, but it does not enable the routing plugin. To use the deterministic `skill_route` tool and the optional `skill_scout` child:

1. Confirm that `<core-home>/skills-registry.json` and `<core-home>/lib/registry/` exist.
2. Validate the registry:

```powershell
node "<core-home>\scripts\ncbpower.mjs" registry validate
```

3. In DSH, open **Plugins**, choose **Add plugin**, and select `<core-home>/skills/skill-scout/dsh-plugin`.
4. Confirm that the `tool-skill-route`, `preset-skill-scout`, and `tool-skill-scout` rows are enabled and that `skill_route` and `skill_scout` are visible to the root agent.
5. Start a new session. A simple task can use `skill_route` directly; the optional `skill_scout` child has a scoped guard and only `skill_route` may be called there.

The bundle resolves the core from its config, `NCBPOWER_CORE_HOME`, `DSH_HOME`, or its installed location. It is not enabled by the installer and has not been live-enabled in a DSH profile by this repository's tests. Claude Code, Codex, and generic hosts use the instruction+CLI adapter in `<core-home>/integrations/skill-routing/`; no non-DSH hook is installed. See [ROUTING.md](ROUTING.md) and [REGISTRY.md](REGISTRY.md).

## Manual bootstrap use

The agent normally runs the bootstrap automatically. The bootstrap path is in the managed instruction block. You can also run it yourself.

For DSH:

```powershell
node "$HOME\.dsh\scripts\bootstrap-project.mjs" --root "."
```

For another profile, use `<core-home>` printed by the installer:

```powershell
node "<core-home>\scripts\bootstrap-project.mjs" --root "."
```

The script:

- finds the project root (nearest `.git` directory, otherwise the given directory);
- skips the home directory, a drive root, and NCBPOWER core directories;
- creates `AGENTS.md` and `docs/agents/`;
- logs the project in `<core-home>/memory/PROJECTS.md`;
- skips a project that already has `AGENTS.md` or `CLAUDE.md`;
- is idempotent.

## Updating

```powershell
git pull
node scripts/install.mjs --agent claude-code --dry-run
node scripts/install.mjs --agent claude-code --upgrade
```

Review the dry-run and the manifest before updating. `--upgrade` replaces managed files that are unchanged since the last install, preserves modified managed files, refreshes the managed instruction block, and runs the legacy-token migration over core files and memory. Every overwrite is backed up under `<core-home>/.ncbpower-backups/<timestamp>/`; the instruction file is backed up next to itself. `memory/PREFERENCES.md`, `memory/PROJECTS.md`, and `config/governance.policy.json` remain protected.

For an installation created before the manifest existed, `--upgrade` adopts matching files and preserves differing files. Review the output, then use `--force` if you intentionally want to replace the differing files. `--force` remains available for a complete replacement after review, but it does not preserve modified non-protected files the way `--upgrade` does.

Selective updates:

```powershell
node scripts/install.mjs --core-home "D:\shared-core" --upgrade --component core
node scripts/install.mjs --upgrade --component skills --skill tdd
```

Third-party skills are copied as bundled. To update one, follow its upstream repository and update the version record in [core/memory/SKILL_LIBRARIES.md](core/memory/SKILL_LIBRARIES.md) and [THIRD_PARTY.md](THIRD_PARTY.md) (see [CONTRIBUTING.md](CONTRIBUTING.md)).

## Rollback and uninstall

```powershell
node scripts/install.mjs --list-transactions
node scripts/install.mjs --rollback
node scripts/install.mjs --rollback --transaction-id 2026-01-01T12-00-00-000Z-1234
node scripts/install.mjs --recover
node scripts/install.mjs --uninstall
node scripts/install.mjs --uninstall --component core
node scripts/install.mjs --uninstall --skill tdd
```

- `--rollback` restores the latest transaction for the current host that is not already rolled back. `--transaction-id` selects a specific transaction; rolling back an older transaction while newer ones are active requires `--force`. A host rollback leaves the shared core in place while another host references it; a core rollback is refused in that state.
- `--recover` restores the newest transaction left in `in-progress` or `rollback-failed` state.
- `--uninstall` removes only files recorded in the core and current host manifests. Protected user data (`memory/PREFERENCES.md`, `memory/PROJECTS.md`, and `config/governance.policy.json`) is preserved. A managed file that differs from its manifest hash is preserved unless `--force` is passed. The shared core is kept while any other host manifest still exists; an explicit `--component core` uninstall is refused.
- The managed instruction block is removed from a host instruction file while content outside the block is preserved. A file created only for the managed block is deleted when it becomes empty. The core `AGENTS.md` of the DSH direct profile is a core file and follows core-file rules.
- `--component` and `--skill` restrict removal. The manifests keep entries for components or hosts that were not selected for removal.
- Backups, transaction journals, the manifests used for rollback, and uninstall snapshots remain after uninstall. A later `--rollback` can restore the uninstalled state.
- Start a new agent session after a rollback or uninstall.

If you need to restore an individual file by hand, the backups are in `<core-home>/.ncbpower-backups/<timestamp>/`; a host instruction file backup is next to the file as `<instruction-file>.ncbpower-backup-<timestamp>`.

## Manual installation alternative

Using `scripts/install.mjs` is recommended because it merges safely, renders `{{CORE_HOME}}`, and manages instruction blocks. If you must install the DSH profile by hand:

- Copy `core/AGENTS.md` to `~/.dsh/AGENTS.md`.
- Copy `core/memory/` to `~/.dsh/memory/`.
- Copy `core/bootstrap/` to `~/.dsh/bootstrap/`.
- Copy `core/scripts/` to `~/.dsh/scripts/`.
- Copy `skills/` to `~/.dsh/skills/`.
- Copy `licenses/` to `~/.dsh/memory/licenses/` and copy the root `LICENSE` there as `NCBPOWER-AI-SKILLS-MIT.txt`.
- Replace every `{{CORE_HOME}}` with your actual DSH home path in the installed files.

For other profiles, the instruction block and shared-core paths are easier to get wrong by hand; use the installer or the generic profile.

## Troubleshooting

- **The agent does not follow the global rules.** Check that the native instruction file exists, contains the managed block or (for DSH) the core, and that you started a new agent session. Some hosts cache instructions until restart.
- **A native instruction file was not changed.** It may already contain the managed block. Use `--force` or `--upgrade` after reviewing it to refresh the block.
- **The installer reports an incomplete NCBPOWER block.** The instruction file has a start marker without an end marker, or more than one block. Repair the markers after backing up the file, then rerun.
- **The global DSH `AGENTS.md` was skipped.** The file already existed. Review it, then use a controlled merge or `--force` after checking the backup.
- **A skill was skipped.** The skill directory already exists. Use `--force` or `--upgrade` only after reviewing it.
- **A protected memory file or the governance policy was not updated.** `memory/PREFERENCES.md`, `memory/PROJECTS.md`, and `config/governance.policy.json` are never replaced. Edit them manually if the new defaults are wanted.
- **The installer refuses to continue after an interrupted run.** A transaction is still `in-progress` or `rollback-failed`. Run `node scripts/install.mjs --recover` (or `--rollback --transaction-id <id>`), then rerun the original command.
- **A locally edited managed file was not updated by `--upgrade`.** The manifest shows it as modified, so `--upgrade` preserved it. Review the file; use `--force` only if you intend to replace it with the package version.
- **`--verify` reports changed files.** Either a managed file was edited, or an update was interrupted before the manifest was updated. Compare with the backups and transaction record; use `--rollback`, `--recover`, or `--force` as appropriate.
- **`--uninstall` kept a file.** It was protected user data or a modified managed file. Both are intentional; use `--force` only for modified managed files.
- **`--rollback` refuses an older transaction.** Newer active transactions exist. Roll them back first, or pass `--force` if you intentionally want to restore an older state.
- **The installer refuses a symbolic link.** Replace the linked target with a real directory or file, or run the installer against a different path.
- **The DSH governance plugin does nothing.** Confirm the `ncbpower-governance` row is enabled, that `<core-home>/lib/governance` exists beside the integration, and that a new session was started. The plugin is copied but not enabled by the installer.
- **The DSH skill routing plugin does nothing.** Confirm `tool-skill-route`, `preset-skill-scout`, and `tool-skill-scout` are enabled, that `<core-home>/skills-registry.json` and `<core-home>/lib/registry` exist, and that a new session was started. The bundle is copied with the skill but is not enabled by the installer.
- **`skill_route` reports a missing registry.** Run `node "<core-home>/scripts/ncbpower.mjs" registry validate`; point the plugin's `coreHome` config or `NCBPOWER_CORE_HOME` at the installed core.
- **A skill body does not fit the context budget.** Raise `--budget` explicitly. The loader does not silently truncate a body; it reports the required and remaining tokens.
- **Memory migration is blocked.** Run `memory scan` and resolve the reported credential-shaped content first. `--allow-secrets` is an explicit override, not a fix.
- **Memory manifest verification fails after editing memory.** That is expected drift; review the changed files and regenerate the manifest with `memory manifest --out "<core-home>/memory/manifest.json"`.
- **A generic install says a path is required.** `--agent generic` requires both `--instructions-file` and `--skills-dir`.
- **An agent has no global instruction file.** Use a local reference file with the generic profile to install the core and skills, then paste the generated block into the host's custom-instructions field. See [COMPATIBILITY.md](COMPATIBILITY.md).
- **A path contains spaces.** Quote it in PowerShell and in the installer options.
- **A Node version error appears.** Use Node.js 18 or newer.
- **The bootstrap runs but records no project.** It may have found an existing `AGENTS.md`/`CLAUDE.md`, or the path may be home, a drive root, or inside a NCBPOWER core directory.
- **Skills appear twice.** Both the full installer and the Agent Skills CLI may have installed the same skill directory. Keep one source per host.
