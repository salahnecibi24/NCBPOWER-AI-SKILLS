# Contributing

Thanks for improving NCBPOWER AI SKILLS.

## Repository rules

- Documentation, custom instructions, and new comments are written in English. Keep new prose and templates English. Upstream Unicode test fixtures may contain non-English sample data by design.
- Do not add personal paths, names, credentials, session data, customer data, or production project files.
- Custom content is MIT licensed. By contributing, you agree that your custom contribution can be released under the same license.
- Third-party skills keep their own licenses. Do not relicense or remove their attribution.
- Keep changes focused. A new skill, an installer fix, and a documentation rewrite belong in separate changes when possible.

## Adding or updating a skill

1. Put the skill under `skills/<name>/` with `SKILL.md` and its resources.
2. Use clear frontmatter:
   ```yaml
   ---
   name: my-skill
   description: When and why to use this skill.
   ---
   ```
3. Keep the instructions deterministic: state what the skill does, its scope, its completion criteria, and its limits.
4. Confirm the license. Add the license text to `licenses/` if it is new, and record the source in [THIRD_PARTY.md](THIRD_PARTY.md).
5. Update [core/memory/SKILL_LIBRARIES.md](core/memory/SKILL_LIBRARIES.md) and [SKILLS.md](SKILLS.md).
6. Add the skill to [registry/sources.json](registry/sources.json) and [registry/taxonomy.json](registry/taxonomy.json), then regenerate [core/skills-registry.json](core/skills-registry.json) with `node scripts/build-registry.mjs`.
7. If the skill has a routing role, add it to the relevant global or project instructions.
8. Run:
   ```powershell
   node scripts/build-registry.mjs --check
   node core/scripts/ncbpower.mjs registry validate
   npm test
   ```
9. If the skill is part of the bundled set, update the expected counts in the tests and docs.

Do not add a retired name as a new skill. Use the active skill and keep compatibility aliases in the alias table.

## Line endings and registry integrity

- Text files are checked out as LF through [.gitattributes](.gitattributes). `*.cmd`, `*.bat`, and `*.ps1` are the deliberate CRLF exceptions; binary assets are marked `binary`.
- The registry hashes file bytes. Do not regenerate [core/skills-registry.json](core/skills-registry.json) from a working tree with different line endings; align the checkout with `.gitattributes` first, then run `node scripts/build-registry.mjs`.
- The test suite recomputes the registry from the working tree, so a line-ending mismatch appears as `core/skills-registry.json is stale`. Update the file with the generator instead of editing hashes by hand.

## Modifying the installer or bootstrap

- Use only Node.js built-in modules. Do not add runtime dependencies for the core scripts.
- Keep `scripts/install.mjs` safe by default: skip existing payload files and skill directories unless `--force` or `--upgrade`; back up before overwriting; never replace a separate host instruction file, only add or refresh the managed block; refuse home, filesystem root, and the source repository. Maintain the installation manifest, append-only transaction journal, rollback/recovery, verify, and uninstall behavior, and add tests for every new mutation path. The test-only `NCBPOWER_INSTALL_TEST_FAIL_AFTER` environment variable injects a failure after that many file operations so rollback can be tested; do not use it in normal installation commands.
- Keep all built-in profiles working: `dsh`, `claude-code`, `codex`, and `generic`. Do not hardcode a host path in the `core/` content; use `{{CORE_HOME}}` or an adapter path.
- Keep `core/scripts/bootstrap-project.mjs` deterministic and non-destructive. It must never overwrite an existing `AGENTS.md` or `CLAUDE.md`. Framework and workspace detection is manifest/name-based; do not make it read arbitrary source files or claim toolchain validation.
- Keep path handling cross-platform. Do not hardcode `C:\Users\...` in the public source. Canonicalize project roots, cwd values, roots, and approval project paths through existing symlinks before policy comparisons; macOS temp roots and linked TEMP directories otherwise look outside the project.
- Do not add runtime or development dependencies. `tests/supply-chain.test.mjs` guards the dependency manifest and the installed runtime's imports; keep network modules, `fetch`, and `node:child_process` out of the installed surface.
- Keep skills host-neutral. Use the skill's own relative paths or `<skill-base-dir>` for bundled scripts and references instead of one host's skills directory.
- Run:
  ```powershell
  npm test
  node scripts/benchmark.mjs
  node scripts/benchmark.mjs --provider mock
  ```
  The test command must not recurse into third-party skill tests. The third-party tests under `skills/security-audit` are upstream material and are not part of the repository's default test command. The suite currently has **96 tests**.

## Benchmarks

- The benchmark fixtures live in `benchmarks/`; see [BENCHMARK.md](BENCHMARK.md) for commands, protocol, and limits.
- The deterministic gate must stay green. Do not weaken a fixture to hide a router or governance regression; fix the behavior or document a real intentional change.
- The recorded mock provider is fixture data, not a model. If you change its responses, say which differences are intentional.
- Do not add a real-provider call to tests or CI. The external-provider path requires `--allow-provider` and a user-supplied local wrapper; any manual run must record the provider name, model, and redacted config, never raw secrets or task text.
- Benchmark tests must stay deterministic and offline. Supply-chain tests must fail when a dependency or a network/process import appears in the installed surface.

## Documentation

- Keep the [README](README.md) accurate on counts, installation, and scope.
- Update [INSTALL.md](INSTALL.md) if the installer options or target layout change.
- Update [USAGE.md](USAGE.md) if the approval gate, bootstrap, or intake behavior changes.
- Update [ARCHITECTURE.md](ARCHITECTURE.md) for structural changes.
- Update [SKILLS.md](SKILLS.md), [THIRD_PARTY.md](THIRD_PARTY.md), and [core/memory/SKILL_LIBRARIES.md](core/memory/SKILL_LIBRARIES.md) when content changes.
- Update [REGISTRY.md](REGISTRY.md) and [ROUTING.md](ROUTING.md) when registry fields, risk rules, scoring, confidence, or adapters change.
- Update [CONTEXT.md](CONTEXT.md) and [MEMORY.md](MEMORY.md) when context levels, budgets, reference ranking, memory layers, manifests, retrieval, conflict rules, secret patterns, or migration behavior change.
- Update [COMPATIBILITY.md](COMPATIBILITY.md) when a profile, native path, or install route changes.
- Update [BENCHMARK.md](BENCHMARK.md) when fixtures, metrics, provider protocol, or recorded results change.
- Update [CHANGELOG.md](CHANGELOG.md) for user-visible changes and keep the package/core version and [THIRD_PARTY.md](THIRD_PARTY.md) version in sync.

## What not to do

- Do not add a new hosted service, telemetry, or outbound network call to the installer or bootstrap.
- Do not copy personal global instructions into the repository.
- Do not claim that the approval gate is a hard security boundary; it is a policy.
- Do not modify upstream skill semantics without documenting the change and keeping the license.

## Pull requests

Include:

- the change and why it is needed;
- the affected files;
- how it was tested (`npm test` and any manual check);
- any license or attribution change;
- any count or catalog update.

For security issues, follow [SECURITY.md](SECURITY.md) instead of opening a public issue.
