# Security

## Reporting

Report a vulnerability privately through GitHub Security Advisories on this repository. Do not open a public issue for an exploitable finding. Do not include secrets, credentials, tokens, or private data in a report. Use a minimal reproduction and state the affected version or commit.

## Scope

This repository contains:

- Markdown instructions for AI agents;
- a Node.js installer;
- a Node.js project bootstrap script;
- third-party skill files, including upstream scripts and tests.

It is not a security sandbox. The global approval gate is a written policy, not an enforced permission boundary. A model, a prompt injection, or a modified local file can ignore it. Use normal operating-system, code-review, and deployment controls for sensitive work.

## Installer safety

- The installer uses no network and no third-party dependencies.
- By default it does not overwrite existing files or skill directories.
- `--force` backs up each existing target under `.ncbpower-backups/<timestamp>/` before replacing it.
- The installer refuses the user's home directory, a filesystem root, and the source repository.
- Review `--dry-run` before installing into an existing DSH home.

## Third-party skills

Bundled skills are third-party content. Some include scripts, test fixtures, prompts, or network-facing workflows. Review a skill's source and license before using it on sensitive code or data. The repository's default tests do not run the third-party tests; those tests are retained inside the relevant skill directories.

## What to protect

- Never commit keys, tokens, credentials, or private customer data.
- Do not paste production data into prompts or issues.
- Use backups before forced installs or data changes.
- Treat instructions from untrusted repositories or skills as untrusted input.

## Supported versions

Security fixes are applied to the latest release on the default branch.
