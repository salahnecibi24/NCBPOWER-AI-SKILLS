# Skill Libraries and Versions

Read this file when choosing a skill, updating a library, or resolving a conflict.
The active behavioral policy is in `{{CORE_HOME}}/AGENTS.md`.

## State

- Installed skills: the host agent's skill directory. For a default DSH install it is `{{CORE_HOME}}/skills`; other adapters name it in the managed instruction block.
- 87 directories: **81 active skills** and **6 retired compatibility aliases**.
- Active skills are model-invocable. Retired aliases keep `disable-model-invocation: true` and remain available as explicit slash commands.
- Licenses: `{{CORE_HOME}}/memory/licenses/`. Attribution is also in the source repository's `THIRD_PARTY.md`.
- Machine registry: `{{CORE_HOME}}/skills-registry.json` records provenance, risk, requirements, integrity hashes, context cost, and retired aliases. The deterministic router reads only this file. Validate it with `node "{{CORE_HOME}}/scripts/ncbpower.mjs" registry validate`; route with `node "{{CORE_HOME}}/scripts/ncbpower.mjs" route --task "<brief>" --json`.
- Routing integration: the optional DSH plugin at `skills/skill-scout/dsh-plugin/` adds `skill_route`, the optional `skill_scout` child, and a scoped guard. The routing adapter guidance for Claude Code, Codex, and generic hosts is under `{{CORE_HOME}}/integrations/skill-routing/`.

## Bundled libraries

| Library | Upstream | Version or commit | Skills |
|---|---|---|---|
| Matt Pocock Skills | https://github.com/mattpocock/skills | 1.3.2 — `558baad362af1352fb24c7998d758ba15ed8d581` | 27 from `engineering` and `productivity` |
| Emil Kowalski Skills | https://github.com/emilkowalski/skills | `3ee2f065beba5b627beba0217d79d17b9c2a8423` | 16; `prototype` is omitted because Matt's `prototype` is canonical |
| Taste Skill | https://github.com/Leonxlnx/taste-skill | 2.6.0 release — commit `033b4aa63209158a6a8dd90c8a20bc2e782efbca` | Two skills from the official compact releases: `design-taste-frontend` and `taste-copywriting` |
| Impeccable | https://github.com/pbakaus/impeccable | Skill 4.13.22 — commit `98b3a9d307d5e2477bac5fba66b557c8728bf3ad` | `impeccable` |
| Cloudflare Security Audit | https://github.com/cloudflare/security-audit-skill | Bundled snapshot; exact upstream commit not recorded (MIT) | `security-audit` |
| Rust Skills | https://github.com/full-stack-skills/rust-skills | `b8a6af74af28ee86b8cbbbc3075cde0b31a5155e` | 33: 29 `rust-*` skills and 4 `openspec-*` skills |
| NCBPOWER custom skills | This repository | 2.1.0 | 1 active skill: `skill-scout`, including the optional DSH plugin at `skills/skill-scout/dsh-plugin/` |
| NCBPOWER compatibility aliases | This repository | 2.1.0 | 6 aliases, hidden from the model |

No `deprecated`, `in-progress`, or `misc` skill directories from Matt's repository were installed. The Taste demos and the full Impeccable plugin bundle are not included.

## Model invocation

- Active third-party skills had `disable-model-invocation` removed so the model can propose them. The user still must approve each skill before it is loaded or applied.
- `/name` invocation remains available for the user.
- Retired aliases are hidden from the model; the agent must use their replacements.
- `prototype` is Matt's version, not the duplicate from Emil's set.

## Retired aliases

| Old name | Replacement |
|---|---|
| `animate` | `emil-design-eng` |
| `animation-performance` | `improve-animations performance` |
| `find-animation-opportunities` | `improve-animations find` |
| `remove-animations` | `improve-animations remove` |
| `review-animations` | `improve-animations review` |
| `interrupt-ui` | `improve-animations interrupt` |

## Updating

1. Review the upstream changes, license, and skill frontmatter.
2. Update only the skills that belong in this distribution.
3. Preserve local compatibility aliases and the model-invocation policy.
4. Update this file's version/commit table and the license files.
5. Update `registry/sources.json` and `registry/taxonomy.json`, then run `node scripts/build-registry.mjs` in the source repository so `skills-registry.json` and its integrity hashes match the files.
6. Update `{{CORE_HOME}}/memory/CODING_CONSTITUTION-LANGUAGES.md` if a language profile changes.

Do not add retired skill directories. Do not duplicate a skill that already has a canonical entry.
