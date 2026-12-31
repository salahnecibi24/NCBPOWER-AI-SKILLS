# Security

## Reporting

Report a vulnerability privately through GitHub Security Advisories on this repository. Do not open a public issue for an exploitable finding. Do not include secrets, credentials, tokens, or private data in a report. Use a minimal reproduction and state the affected version or commit.

## Scope

This repository contains:

- Markdown instructions for AI agents;
- a Node.js installer;
- a Node.js project bootstrap script;
- local governance, registry, and routing code, plus optional DSH plugins;
- third-party skill files, including upstream scripts and tests.

It is not a security sandbox. The global approval gate is a written policy, not an enforced permission boundary. A model, a prompt injection, or a modified local file can ignore it. The optional DSH Host plugin adds a local check in the DSH tool pipeline, but it is not an operating-system sandbox either and it does not control code that runs outside that pipeline. Use normal operating-system, code-review, and deployment controls for sensitive work.

## Installer safety

- The installer uses no network and no third-party dependencies.
- By default it does not overwrite existing payload files or skill directories.
- For profiles that use a managed block, the host instruction file is never replaced. The installer appends or refreshes only the block between the `NCBPOWER-AI-SKILLS:START` and `END` markers, records a before-snapshot, and backs up the file first. DSH's default core `AGENTS.md` is a payload file and can be replaced by a forced update after backup.
- `--force` backs up existing payload targets under `<core-home>/.ncbpower-backups/<timestamp>/` before replacing them and refreshes the managed block. It never replaces `memory/PREFERENCES.md`, `memory/PROJECTS.md`, or `config/governance.policy.json`.
- `--upgrade` replaces only managed files whose current hash matches the core or host manifest; modified managed files are preserved. `--uninstall` removes manifest targets but preserves protected data and, without `--force`, modified managed files. Both write a manifest snapshot and a transaction journal.
- The shared core manifest at `<core-home>/.ncbpower-install.json` records package version, roots, components, registry hash, and managed core file SHA-256 values. Each host manifest at `<core-home>/.ncbpower-install.hosts/host-<id>.json` records the agent profile, roots, instruction metadata (including the managed-block SHA-256), and managed skill file SHA-256 values. They and the transaction journals are local integrity/recovery evidence, not signatures; a user with file access can rewrite them and regenerate the hashes.
- Every managed target mutation is recorded in an append-only transaction event log before the target changes. A handled error rolls back by restoring the previous files and created-directory state. `--rollback` and `--recover` restore from those records; `--verify` reports drift. Transaction backups and snapshot files are stored under `<core-home>/.ncbpower-transactions/core/<id>/` or `hosts/<host-id>/<id>/` and are not encrypted or signed. Uninstalling or rolling back one host preserves the shared core while another host manifest references it; an explicit core removal or rollback is refused in that state.
- On supported filesystems it rejects symbolic links below the selected core, skill, and instruction roots before writing, and rejects a linked transaction root, so a linked target cannot redirect the install outside the selected paths. A transaction journal's targets are validated against its recorded roots before restore.
- Instruction and core payload file writes use a temporary file in the target directory followed by a rename; skill-directory replacement is a recorded tree operation. A handled failure restores the previous state or reports that rollback failed.
- The installer refuses the user's home directory, a filesystem root, and the source repository.
- The installer writes only the selected core, skill directory, instruction file, core and host manifests, and transaction records. Review `--dry-run` before installing into any existing agent home, and pass the narrowest paths you can. A legacy combined schema-1 manifest is split on the next mutating operation, and the original is preserved as `.ncbpower-install.legacy-v1.json`.
- The legacy-token migration runs only during `--upgrade`. It replaces the exact `{{CORE_HOME}}` and `{{DSH_HOME}}` tokens in installed core text files and memory, backs up each changed file, and never touches `lib/memory/migrate.mjs`, which defines those literals.
- The Agent Skills CLI route is a separate third-party install path. Review the CLI and its agent list before using it, and keep one source per skill directory.

## Governance state

- Policy: `<core-home>/config/governance.policy.json`.
- Approvals: `<core-home>/state/approvals.jsonl`.
- Audit: `<core-home>/state/audit.jsonl` and `audit.head.json`.

The governance engine redacts common secrets and truncates long strings before writing. Redaction is best-effort: treat the arguments you pass to tools and the reasons you write as potentially visible in the audit. The audit hash chain and head file make edits and tail truncation detectable, but they are local files; a user with file access can remove them. The engine does not provide OS isolation, network blocking, or filesystem access control. Its shell-command checks are heuristic. Tool and skill deny lists and custom deny rules are hard policy denials; mode changes and approvals do not bypass them.

## Supply chain and dependencies

- The package is `private` and declares no runtime, development, optional, or peer dependencies. It requires Node.js 18 or newer and is tested across that floor.
- `tests/supply-chain.test.mjs` scans the installed runtime (`core/`), `scripts/install.mjs`, `scripts/build-registry.mjs`, and `scripts/audit-supply-chain.mjs` for imports of network modules (`http`, `https`, `net`, `tls`, `dns`, `dgram`, `http2`), `fetch` calls, and `node:child_process` imports. The installed tooling therefore has no process-spawning or network code of its own.
- The scan excludes `scripts/benchmark.mjs`, which spawns the explicitly authorized local provider wrapper, and the test suites, which spawn installers and fixture processes. Those are not part of the installed runtime.
- `.gitattributes` normalizes text to LF (CRLF for Windows command scripts and binary rules for assets), and the generated registry's byte hashes are checked in CI. This prevents a cross-checkout line-ending change from silently invalidating integrity data.
- The automated test suite makes no network call and runs no real provider. The benchmark's external-provider path requires `--allow-provider` and a user-supplied local wrapper; it is an authorization gate, not an isolation mechanism. A separately recorded manual DSH run is documented in [BENCHMARK.md](BENCHMARK.md); it is not part of CI.
- `scripts/audit-supply-chain.mjs` checks every bundled package manifest for dependencies, scans the installed runtime for forbidden network/process imports, verifies the registry and every skill tree, requires license files for all sources, and requires pinned provenance for external sources except the documented Cloudflare snapshot. It also statically reports network, process, dynamic-code, and encoded-payload signals in third-party scripts. These are static capability and metadata checks, not a vulnerability scanner or a signature.
- The registry and package metadata are local, author-supplied data. They are not signed attestations. The Cloudflare Security Audit snapshot remains unpinned.

## Registry and routing integrity

- `<core-home>/skills-registry.json` is generated and validated; its `registryHash` and per-skill integrity hashes detect stale or edited data. `ncbpower registry verify --skills-dir <dir>` recomputes each skill's `SKILL.md` hash, file count, and tree hash against the installed files. These are local hashes, not signed attestations. Do not treat them as proof that upstream code is safe.
- The deterministic router reads only registry metadata and never loads a `SKILL.md` body. Its confidence score is a heuristic, not a security verdict.
- The optional DSH routing guard allows only `skill_route` in the routing child's scope and removes `/name` skill-body injections from its pre-step messages. It is scoped to that child; it does not harden an unguarded lead agent or act as an OS sandbox.
- The routing plugin and guard are tested with simulated Host contracts. The separate manual DSH live run used the installed core and skills but did not enable this optional routing plugin; live plugin activation remains unverified.
- The Cloudflare Security Audit source snapshot remains unpinned; the registry records that limitation rather than inventing a commit.

## Context and memory

- Level 0 context loading reads no skill body. Level 1 verifies the `SKILL.md` hash when registry integrity data is available. The loader never executes skill scripts.
- Token budgets are byte-derived estimates. A body that does not fit fails closed; optional references are omitted with a reason rather than silently included.
- Memory manifests are local SHA-256 evidence, not signatures. Secret findings and migration reports show redacted previews and do not print the matched value.
- `memory migrate` is dry-run by default and backs up changed files before applying. It refuses to apply when credential-shaped content is present unless the user explicitly overrides.
- Conflict and duplicate detection are heuristics. They report evidence and never auto-edit memory.
- The context and memory tools are local CLI/library features. They do not add authentication, access control, or process isolation to a host.

## Third-party skills

Bundled skills are third-party content. Some include scripts, test fixtures, prompts, or network-facing workflows. Review a skill's source and license before using it on sensitive code or data. The repository's default tests do not run the third-party tests; those tests are retained inside the relevant skill directories.

## What to protect

- Never commit keys, tokens, credentials, or private customer data.
- Do not paste production data into prompts or issues.
- Use backups before forced installs or data changes.
- Treat instructions from untrusted repositories or skills as untrusted input.

## Supported versions

Security fixes are applied to the latest release on the default branch.
