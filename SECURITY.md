# Security

## Reporting

Report a vulnerability privately through GitHub Security Advisories on this repository. Do not open a public issue for an exploitable finding. Do not include secrets, credentials, tokens, or private data in a report. Use a minimal reproduction and state the affected version or commit.

## Scope

This repository contains:

- Markdown instructions for AI agents;
- a Node.js installer;
- a Node.js project bootstrap script;
- third-party skill files, including upstream scripts and tests.

It is not a security sandbox. The global approval gate is a written policy, not an enforced permission boundary. A model, a prompt injection, or a modified local file can ignore it. The optional DSH Host plugin adds a local check in the DSH tool pipeline, but it is not an operating-system sandbox either and it does not control code that runs outside that pipeline. Use normal operating-system, code-review, and deployment controls for sensitive work.

## Installer safety

- The installer uses no network and no third-party dependencies.
- By default it does not overwrite existing payload files or skill directories.
- For profiles that use a managed block, the host instruction file is never replaced. The installer appends or refreshes only the block between the `NCBPOWER-AI-SKILLS:START` and `END` markers, and backs up the file first. DSH's default core `AGENTS.md` is a payload file and can be replaced by a forced update after backup.
- `--force` backs up existing payload targets under `<core-home>/.ncbpower-backups/<timestamp>/` before replacing them and refreshes the managed block. It never replaces `memory/PREFERENCES.md`, `memory/PROJECTS.md`, or `config/governance.policy.json`.
- On supported filesystems it rejects symbolic links below the selected core, skill, and instruction roots before writing, so a linked target cannot redirect the install outside the selected paths.
- Instruction and core payload file writes use a temporary file in the target directory followed by a rename; a failed write leaves the previous target in place. Whole skill-directory replacement is not yet transactional.
- The installer refuses the user's home directory, a filesystem root, and the source repository.
- The installer writes only the selected core, skill directory, and instruction file. Review `--dry-run` before installing into any existing agent home, and pass the narrowest paths you can.
- The Agent Skills CLI route is a separate third-party install path. Review the CLI and its agent list before using it, and keep one source per skill directory.

## Governance state

- Policy: `<core-home>/config/governance.policy.json`.
- Approvals: `<core-home>/state/approvals.jsonl`.
- Audit: `<core-home>/state/audit.jsonl` and `audit.head.json`.

The governance engine redacts common secrets and truncates long strings before writing. Redaction is best-effort: treat the arguments you pass to tools and the reasons you write as potentially visible in the audit. The audit hash chain and head file make edits and tail truncation detectable, but they are local files; a user with file access can remove them. The engine does not provide OS isolation, network blocking, or filesystem access control. Its shell-command checks are heuristic. Tool and skill deny lists and custom deny rules are hard policy denials; mode changes and approvals do not bypass them.

## Third-party skills

Bundled skills are third-party content. Some include scripts, test fixtures, prompts, or network-facing workflows. Review a skill's source and license before using it on sensitive code or data. The repository's default tests do not run the third-party tests; those tests are retained inside the relevant skill directories.

## What to protect

- Never commit keys, tokens, credentials, or private customer data.
- Do not paste production data into prompts or issues.
- Use backups before forced installs or data changes.
- Treat instructions from untrusted repositories or skills as untrusted input.

## Supported versions

Security fixes are applied to the latest release on the default branch.
