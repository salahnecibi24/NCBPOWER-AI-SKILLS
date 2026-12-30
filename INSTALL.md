# Installation

## Requirements

- Node.js **18 or newer**.
- DeepSeek Harness (DSH) installed if you want the runtime behavior.
- Git to clone this repository.

The installer itself does not use the network, does not run package managers, and does not install global npm packages.

## Quick install

```powershell
git clone https://github.com/salahnecibi24/NCBPOWER-AI-SKILLS.git
cd NCBPOWER-AI-SKILLS
node scripts/install.mjs --dry-run
node scripts/install.mjs
```

Then start a new DSH session so the new global instructions are loaded.

Default target:

- Windows: `%USERPROFILE%\.dsh`
- macOS and Linux: `~/.dsh`

Override it with `--dsh-home` or the `DSH_HOME` environment variable.

```powershell
node scripts/install.mjs --dsh-home "D:\dsh-home"
```

## What is installed

Under the target DSH home:

- `AGENTS.md` — the global DSH constitution.
- `memory/PREFERENCES.md` — default user preferences.
- `memory/SKILL_LIBRARIES.md` — source, version, license, and retired-alias record.
- `memory/CODING_CONSTITUTION.md` — global design and coding rules.
- `memory/CODING_CONSTITUTION-LANGUAGES.md` — language profiles.
- `memory/EXISTING_PROJECT_CONSTITUTION.md` — task intake and skill selection for existing projects.
- `memory/PROJECTS.md` — project setup log template.
- `memory/licenses/` — third-party license texts and the custom MIT license.
- `bootstrap/templates/` — English project instruction templates.
- `scripts/bootstrap-project.mjs` — deterministic project bootstrap.
- `skills/` — 86 skill directories: 80 active skills and 6 retired compatibility aliases.

All `{{DSH_HOME}}` placeholders in the installed governance and template files are replaced with the chosen target. Project placeholders such as `{{PROJECT_NAME}}` remain until the bootstrap creates a project.

## Modes

### Safe merge (default)

- Missing files and skills are installed.
- Existing files and skill directories are **skipped**.
- Nothing existing is deleted or overwritten.
- The output lists every skipped item and prints a summary.

This is the right default for a machine that already has DSH configuration. It may leave an old `AGENTS.md` in place; review the skip messages.

### Dry run

```powershell
node scripts/install.mjs --dry-run
```

Shows the planned actions and summary without writing anything. Use it before a first install or a forced update.

### Force

```powershell
node scripts/install.mjs --force
```

Replaces existing targets. Before replacing, each existing file or skill directory is copied to:

```text
<dsh-home>/.ncbpower-backups/<timestamp>/
```

The backup preserves the relative path, so you can restore any file. Only use `--force` after reviewing the existing global instructions and the backup location.

## Safety checks

The installer refuses to write directly into:

- the user's home directory;
- a filesystem root;
- the source repository itself or a directory inside it.

The installer does not create or modify anything outside the selected DSH home.

## Verify the installation

1. Confirm that the files exist:

```powershell
Get-ChildItem "$HOME\.dsh\AGENTS.md", "$HOME\.dsh\memory", "$HOME\.dsh\scripts", "$HOME\.dsh\skills"
```

2. Confirm the skill count. The package installs 86 directories under `skills` (80 active and 6 aliases), unless some were skipped.
3. Open `~/.dsh/AGENTS.md` and check that the paths point to your actual DSH home.
4. Run the repository tests:

```powershell
npm test
```

5. Start a new DSH session. The global instructions are read at session start.

## Manual bootstrap use

The agent normally runs the bootstrap automatically. You can also run it yourself:

```powershell
node "$HOME\.dsh\scripts\bootstrap-project.mjs" --root "."
```

On Windows, quote paths that contain spaces. The script:

- finds the project root (nearest `.git` directory, otherwise the given directory);
- skips the home directory, a drive root, and DSH directories;
- creates `AGENTS.md` and `docs/agents/`;
- logs the project in `~/.dsh/memory/PROJECTS.md`;
- skips a project that already has `AGENTS.md` or `CLAUDE.md`;
- is idempotent.

## Updating

```powershell
git pull
node scripts/install.mjs --dry-run
node scripts/install.mjs --force
```

Review the diff and the dry-run output first. Forced updates back up existing files and skills. Preserve any local customization in `~/.dsh/memory/PREFERENCES.md` or in your own skill files before overwriting.

Third-party skills are copied as bundled. To update one, follow its upstream repository and update the version record in `dsh/memory/SKILL_LIBRARIES.md` and `THIRD_PARTY.md` (see [CONTRIBUTING.md](CONTRIBUTING.md)).

## Rollback

The installer does not have an automatic uninstall command. To undo a forced update:

1. Open the backup path printed by the installer:
   `<dsh-home>/.ncbpower-backups/<timestamp>/`.
2. Copy the previous `AGENTS.md`, `memory/`, `bootstrap/`, `scripts/`, or `skills/` entries back.
3. Restore individual files if you only need one.
4. Start a new DSH session.

For a fresh install, remove the files that the repository installed only after confirming they were not there before. Keep your own data and backups.

## Manual installation alternative

Using `scripts/install.mjs` is recommended because it merges safely and replaces `{{DSH_HOME}}` placeholders. If you must copy manually:

- Copy `dsh/AGENTS.md` to `~/.dsh/AGENTS.md`.
- Copy `dsh/memory/` to `~/.dsh/memory/`.
- Copy `dsh/bootstrap/` to `~/.dsh/bootstrap/`.
- Copy `dsh/scripts/` to `~/.dsh/scripts/`.
- Copy `skills/` to `~/.dsh/skills/`.
- Copy `licenses/` to `~/.dsh/memory/licenses/` and copy the root `LICENSE` there as `NCBPOWER-AI-SKILLS-MIT.txt`.
- Replace every `{{DSH_HOME}}` with your actual DSH home path in the installed files.

## Troubleshooting

- **The agent does not follow the global rules.** Check that `~/.dsh/AGENTS.md` exists and that you started a new session.
- **The global `AGENTS.md` was skipped.** Your file already existed. Review it, then use a controlled merge or `--force` after checking the backup.
- **A skill was skipped.** The skill directory already exists. Use `--force` only after reviewing it.
- **A path contains spaces.** Quote it in PowerShell or in `--dsh-home`.
- **A node version error appears.** Use Node.js 18 or newer.
- **The bootstrap runs but records no project.** It may have found an existing `AGENTS.md`/`CLAUDE.md`, or the path may be home, a drive root, or inside the DSH directory.
