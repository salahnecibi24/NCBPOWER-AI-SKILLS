# Memory 2.0

Memory stays plain Markdown. Memory 2.0 adds separated layers, versioned evidence, local retrieval, duplicate/conflict detection, secret scanning, and a safe migration path. There is no database, vector store, daemon, or hosted service.

The implementation is under [core/lib/memory/](core/lib/memory/layers.mjs). These tools report evidence; they do not silently rewrite memory or resolve policy conflicts.

## Layers

| Scope | Layer id | Paths |
|---|---|---|
| global | `preferences` | `memory/PREFERENCES.md` |
| global | `constitution` | `AGENTS.md` |
| global | `coding-constitution` | `memory/CODING_CONSTITUTION.md`, `memory/CODING_CONSTITUTION-LANGUAGES.md` |
| global | `existing-project` | `memory/EXISTING_PROJECT_CONSTITUTION.md` |
| global | `skill-sources` | `memory/SKILL_LIBRARIES.md` |
| global | `project-log` | `memory/PROJECTS.md` |
| project | `project-instructions` | `AGENTS.md`, `CLAUDE.md` |
| project | `project-domain` | `GLOSSARY.md`, `docs/adr/**/*.md`, `docs/agents/**/*.md` |
| project | `project-product` | `PRODUCT.md`, `DESIGN.md` |

Global memory is read from the core home. Project memory is read from the project root and is never copied into global memory. Symbolic links in memory paths are skipped with a warning. The layer definitions are in [core/lib/memory/layers.mjs](core/lib/memory/layers.mjs).

```powershell
node "<core-home>/scripts/ncbpower.mjs" memory layers --project <project>
```

## Manifest versioning

`memory manifest` records schema version `1`, the layer list, and each file's scope, relative path, byte count, and SHA-256. The default installed path is `<core-home>/memory/manifest.json`; the command prints JSON unless `--out` is supplied. `memory verify` compares the manifest with the current files and reports missing, changed, and extra files. A mismatch exits non-zero.

```powershell
node "<core-home>/scripts/ncbpower.mjs" memory manifest --out "<core-home>/memory/manifest.json"
node "<core-home>/scripts/ncbpower.mjs" memory verify
```

The manifest is a local integrity record, not a signature. It does not prevent a user with file access from rewriting files and regenerating the manifest. It makes drift visible and gives later installer work a stable versioned artifact.

## Lexical retrieval

`memory search` splits Markdown into heading sections (and bounded paragraph chunks) and ranks them with a deterministic BM25-style lexical score. It uses the shared Unicode tokenizer and Arabic/French/English concept aliases, so queries and matching memory text can use any of those languages or a mix. Results include the layer, path, heading, start/end lines, score, matched terms, and chunk text. There is no embedding model and no network call.

```powershell
node "<core-home>/scripts/ncbpower.mjs" memory search --query "skill approval" --limit 5
node "<core-home>/scripts/ncbpower.mjs" memory search --query "authentication" --project <project> --json
```

## Duplicate and conflict evidence

`memory scan` reports three evidence sets:

- **Duplicate blocks:** repeated normalized blocks of consecutive non-empty lines, with source paths and line ranges. The detector is shared with [CONTEXT.md](CONTEXT.md).
- **Instruction conflicts:** same-topic lines with opposite polarity, for example a line saying to always ask and another saying to never ask. The similarity and shared tokens are reported. This is a heuristic, not a semantic proof.
- **Credential-shaped content:** secret patterns from the governance redactor, reported by kind, path, line, and a redacted preview. Raw matched values are not included.

`memory scan` exits non-zero when secrets or conflicts are found. Duplicate counts are reported but do not by themselves fail the command. It never edits memory.

```powershell
node "<core-home>/scripts/ncbpower.mjs" memory scan
node "<core-home>/scripts/ncbpower.mjs" memory scan --project <project> --json
```

Conflicts are not resolved automatically. The user's direct instruction and project instructions have priority, the design/coding constitution remains a floor, and the files are the source of truth when memory disagrees with them.

## Secret protection

Secret scanning reuses the same credential patterns as the governance redactor: private keys, bearer/basic tokens, provider keys, GitHub/Slack tokens, AWS and Google keys, JWTs, URL credentials, and credential assignments. Findings show a redacted line preview. Memory commands do not print the matched secret value.

`memory migrate` refuses to apply when secrets are present, unless `--allow-secrets` is explicitly supplied. That flag does not make the content safe; it only acknowledges the user's decision to proceed. Do not place credentials in memory.

## Safe migration

`memory migrate` handles legacy installed memory:

- It is a **dry run by default**.
- It reports files that contain legacy core-home or DSH-home placeholder tokens.
- On `--apply`, it backs up every changed file and an existing manifest under `<core-home>/.ncbpower-backups/memory-<timestamp>/`.
- It replaces the legacy tokens with the current core home, writes files through a temporary file plus rename, and creates the manifest.
- It scans for secrets first and refuses by default.
- It reports changes, replacements, backups, and manifest state.
- A second run with no changes and an existing manifest returns `nothing-to-do` without rewriting.

```powershell
node "<core-home>/scripts/ncbpower.mjs" memory migrate --core-home "<core-home>"
node "<core-home>/scripts/ncbpower.mjs" memory migrate --core-home "<core-home>" --apply
node "<core-home>/scripts/ncbpower.mjs" memory migrate --core-home "<core-home>" --apply --json
```

Migration is scoped to global memory in this release; it does not rewrite project files.

## Verification

The memory suite in [tests/memory.test.mjs](tests/memory.test.mjs) verifies:

- global and project layers stay separated and project documents are discovered;
- manifest hashes validate and report changed, missing, and extra files;
- opposite-polarity conflicts report both sources and line numbers while same-polarity duplicates do not;
- secret findings use redacted previews and do not expose the secret;
- lexical retrieval returns the expected chunk with line evidence;
- migration is dry-run by default, backs up the originals, replaces tokens, writes a manifest, and refuses on secrets;
- the memory scan combines conflicts and secrets, and the CLI lists layers and searches.

Limits:

- Conflict detection is a lexical polarity heuristic; review the evidence before changing text.
- Retrieval is lexical, not semantic; synonyms not present in the text may not match.
- The manifest is local integrity evidence, not a signature or an append-only ledger.
- Memory files are read as UTF-8 Markdown; there is no database query layer.
- No benchmark or real-provider measurement is claimed.
