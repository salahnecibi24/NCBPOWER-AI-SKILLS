# Skill registry

The machine-readable skill registry is [core/skills-registry.json](core/skills-registry.json). It is generated from two reviewed inputs and the actual skill directories:

| Input | Purpose |
|---|---|
| [registry/sources.json](registry/sources.json) | Source, upstream URL, version/commit, license, and the skill names owned by each source |
| [registry/taxonomy.json](registry/taxonomy.json) | Domains, task types, stack, routing keywords, risk, requirements, retired-alias metadata, and editorially assigned conflict/overlap groups |
| `skills/*/SKILL.md` and the rest of each skill folder | Description and integrity/content-cost facts |

Do not edit the generated JSON by hand. Change the source or taxonomy file, then run:

```powershell
node scripts/build-registry.mjs
node scripts/build-registry.mjs --check
node core/scripts/ncbpower.mjs registry validate
node core/scripts/ncbpower.mjs registry verify --skills-dir skills
```

## Current counts

| Fact | Value |
|---|---:|
| Skill directories | 87 |
| Active skills | 81 |
| Retired compatibility aliases | 6 |
| Model-invocable / user-only | 81 / 6 |
| Sources | 7 |
| Routing-eligible entries | 79 |
| Risk: low / medium / high / critical | 78 / 6 / 3 / 0 |

The two active entries excluded from automatic routing are `ask-matt` and `ask-emil`; they are router helpers and would otherwise compete with a concrete skill. The six retired aliases are also excluded.

## Top-level fields

| Field | Meaning |
|---|---|
| `schemaVersion` | Registry schema version (`1`). |
| `generator` | The repository script that produced the file. |
| `generatedFrom` | Source and taxonomy input paths. |
| `integrityAlgorithm` | Contents hash algorithm (`sha256`). |
| `contextCostMethod` | The token estimate method; it is an estimate, not a tokenizer count. |
| `registryHash` | SHA-256 of the canonical JSON content with `registryHash` omitted. |
| `sources` | Source records keyed by source id, each with upstream, ref/commit, license paths, provenance, and `skillCount`. |
| `vocabulary` | Controlled vocabulary for domains, task types, and stack values. |
| `routing` | Scoring thresholds, conflict pairs, and overlap groups used by the deterministic router. |
| `aliases` | Retired-name map with replacement skill and optional mode. |
| `counts` | Total/active/retired/model/user/routing and risk counts. |
| `skills` | Sorted metadata entries for all 87 skill directories. |

## Skill entry fields

| Field | Meaning |
|---|---|
| `id`, `name` | Directory name and Agent Skills name; they must match. |
| `description` | Normalized description from the `SKILL.md` frontmatter. |
| `status` | `active` or `retired`. |
| `activation` | `model` or `user`; retired aliases are user-only. |
| `path` | Repository path, `skills/<id>`. |
| `sourceId` | Key into `sources`. |
| `domains`, `taskTypes`, `stack`, `keywords` | Routing metadata. |
| `risk` | `{ classification, reasons }` with low, medium, high, or critical. |
| `routingEligible` | Whether the deterministic router may select the entry. |
| `replacement`, `mode` | Retired-alias target and optional mode. |
| `overlapGroup`, `conflicts` | Editorially assigned overlap and hard-conflict data. |
| `requires` | `network`, `scripts`, and required `tools` flags. |
| `contextCost` | `SKILL.md` bytes, estimated tokens, total bytes/files, reference counts, and script counts. |
| `integrity` | `SKILL.md` SHA-256, tree SHA-256, and file count. |
| `references` | Markdown reference files with relative paths and byte counts. |
| `scripts` | Script-file paths under `scripts/` and top-level script files. |

The tree hash covers every file in the skill folder, including `SKILL.md`, references, assets, and scripts. It is computed from the sorted relative paths and each file's SHA-256. It is a local integrity check, not a signature or a statement that upstream code is safe.

`ncbpower registry verify --skills-dir <dir>` recomputes the `SKILL.md` hash, file count, and tree hash for every registry entry against the selected skill directory and exits non-zero on a missing, linked, changed, or extra file. For DSH the default is `<core-home>/skills`; for Codex or Claude Code pass `--skills-dir ~/.agents/skills` or `--skills-dir ~/.claude/skills`. It does not reject unrelated user skill directories. The repository-level `node scripts/audit-supply-chain.mjs` additionally checks registry freshness, package manifests, source license/provenance pins, and static capability signals in third-party scripts.

The context-cost estimate is `ceil(SKILL.md UTF-8 bytes / 4)`. The registry lists reference files so the progressive context loader can select task-relevant references deliberately rather than loading the whole skill folder; see [CONTEXT.md](CONTEXT.md).

## Risk classification

Risk describes the operational surface of applying the skill, based on the skill's bundled files and workflow:

- **low** — pure instruction content with no bundled script files.
- **medium** — bundled scripts, local browser automation, network-backed evaluation, or host-integration instructions.
- **high** — broad migration or security workflows with a large potential blast radius.
- **critical** — reserved for future use; none currently.

The current medium entries are `design-taste-frontend`, `diagnosing-bugs`, `impeccable`, `rust-crate-discovery`, `skill-scout`, and `wizard`. The high entries are `rust-java-migration`, `rust-java-migration-testing`, and `security-audit`. A skill with bundled scripts must be classified at least medium; the generator enforces that rule.

The classification is author-assigned metadata, not a vulnerability verdict. The governance engine uses it as one input when a skill load is evaluated. `strict` still asks for every skill. `balanced` allows only explicitly allowed low-risk skills; `autonomous` allows allowed low/medium-risk skills; high-risk loads still require approval.

## Provenance

Source commits, licenses, and license files are recorded in `sources` and preserved in [THIRD_PARTY.md](THIRD_PARTY.md) and [licenses/](licenses/). `licenseFile` is the repository-relative license path; `installedLicenseFile` is the path inside an installed core, where the installer places the same texts under `memory/licenses/`. The Cloudflare Security Audit snapshot remains unpinned because its exact upstream commit was not recorded at acquisition; the registry marks it `provenance: "bundled-snapshot"` with `commit: null` rather than inventing a pin.

## Install and update

The installer copies `core/` as payload, so an installed core contains `skills-registry.json`, `lib/registry/`, the governance CLI, and the license texts under `memory/licenses/`. The source records point to both the repository license file and the installed license file. The registry is generated before release; `npm test` fails when [core/skills-registry.json](core/skills-registry.json) is stale. The installer's `--verify` checks the installed core and the current host file hashes; use `registry verify --skills-dir <dir>` to cross-check the shared registry against a host's skill tree.

`registryHash` detects accidental edits or an out-of-date generation. It does not authenticate the registry against a malicious editor; use a trusted distribution channel and the repository commit history for that guarantee.

## Adding or changing a skill

1. Add or update `skills/<name>/SKILL.md` and its files.
2. Assign the skill to a source in [registry/sources.json](registry/sources.json) (or update the source's skill list).
3. Add or update its entry in [registry/taxonomy.json](registry/taxonomy.json).
4. Run `node scripts/build-registry.mjs`.
5. Run `node scripts/build-registry.mjs --check` and `node core/scripts/ncbpower.mjs registry validate`.
6. Run `npm test`.
7. Update the counts in this file, [SKILLS.md](SKILLS.md), and the relevant documentation when the catalog changes.

The routing rules that consume this registry are documented in [ROUTING.md](ROUTING.md).
