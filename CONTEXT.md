# Context management

Context management keeps skill loading proportional to the task. The router works from registry metadata, and the context loader then reads only the selected skill material that the approved work needs. No runtime server, vector database, or hosted service is involved.

The implementation is under [core/lib/context/](core/lib/context/loader.mjs). It is a local library and CLI, not a host hook. It does **not** grant skill approval; the normal approval gate still comes first.

## Levels

| Level | What it includes | What it reads |
|---|---|---|
| 0 | Registry metadata: name, description, domains, risk, requirements, context cost, integrity hashes, reference count | Nothing from the skill folder |
| 1 | Level 0 plus the `SKILL.md` body | `SKILL.md`; verifies its registry hash when available |
| 2 | Level 1 plus task-relevant references | Reference prefixes for ranking; full text for selected references |
| 3 | Level 1 plus all references that fit the budget | Reference prefixes for ordering; full text for selected references |

Level 0 never reads a skill body. That is the routing-time path used by Skill Scout. Level 1 adds the body only. Level 2 scores references against the task and loads only relevant ones (three by default). Level 3 considers every reference, in relevance order, within the budget.

A reference that is missing produces a clear read error rather than a silent omission. The loader never executes a script; script paths are metadata only.

## Budgets

The default budget is **12,000 estimated tokens** for one skill context bundle. The estimator is `ceil(UTF-8 bytes / 4)`, the same method documented in [REGISTRY.md](REGISTRY.md). It is an estimate, not a tokenizer count.

- The metadata and body are mandatory for levels 1–3.
- If the body does not fit, loading fails with a `ContextBudgetError` and reports the required and remaining tokens. The caller must raise the budget explicitly; the body is never silently truncated.
- Optional references are added only when they fit. The result reports each omitted reference and why: `not-relevant`, `limit`, or `budget`.
- Every result reports `limitTokens`, `usedTokens`, `remainingTokens`, `metadataTokens`, `bodyTokens`, and `referenceTokens`.

This makes a budget failure visible and testable rather than producing a quietly incomplete skill.

## Reference ranking

For levels 2 and 3, every reference is assigned a deterministic lexical score from:

- token overlap between the task and the reference path;
- token overlap between the task and the first 8 KiB of the reference content;
- a path-overlap bonus.

The ranking uses the shared Unicode tokenizer and multilingual concept aliases in [core/lib/text.mjs](core/lib/text.mjs). It is local and deterministic; no model call is made. English, Arabic, French, and mixed task text use the same ranking path. When no task text is supplied, level 2 selects a bounded reference set in path order and level 3 still considers every reference.

## Ordering and cache friendliness

Included blocks are emitted in this stable order:

```text
metadata -> skill body -> references (relevance, then path)
```

The result exposes `cache.order`, `cache.prefixHash`, `cache.contextHash`, and `cache.stablePrefixBlocks`. The metadata/body prefix hash stays the same across different task-specific reference choices, so a host can keep a stable prompt prefix and append the selected references after it. The loader does not itself store a cache; it gives a host the hashes and ordering needed for one.

## Duplicate instruction detection

`findDuplicateBlocks` in [core/lib/context/dedupe.mjs](core/lib/context/dedupe.mjs) finds repeated normalized blocks of consecutive non-empty lines. It reports the groups, duplicate occurrence count, duplicate characters, source paths, line ranges, and a redacted preview. It does not delete or rewrite anything.

This is used by the memory scan and is available directly:

```powershell
node "<core-home>/scripts/ncbpower.mjs" context duplicates --files "AGENTS.md,docs/agents/skills.md"
```

## CLI

```powershell
node "<core-home>/scripts/ncbpower.mjs" context load --skill tdd --level 1 --task "write tests first" --json
node "<core-home>/scripts/ncbpower.mjs" context load --skill improve-animations --level 2 --task "animation stutters" --budget 12000
node "<core-home>/scripts/ncbpower.mjs" context load --skill tdd --level 2 --max-refs 2 --json
node "<core-home>/scripts/ncbpower.mjs" context duplicates --files "one.md,two.md" --json
```

The full JSON result includes `metadata`, `body` (when loaded), `references` with content, `omittedReferences`, block descriptors, integrity evidence, read file list, and budget/cache reports. Text output is a compact summary; `--json` is the machine-readable form.

Do not include raw task text in exports. The result contains `taskHash`, not the task itself.

## Recorded measurements

The following estimates were recorded with the registry at hash `ca298278abf4fc1dd13ef8faee8cdc0927062cd6843bda70c56a08334bea64df`, using the default 12,000-token budget:

| Skill | Task | Level 0 | Level 1 | Level 2 | Level 3 |
|---|---|---:|---:|---:|---:|
| `tdd` | write tests first | 222 | 1,204 | 2,129 | 2,129 |
| `improve-animations` | animation stutters and drops frames | 329 | 1,493 | 9,917 | 11,860 |

At level 3 for `improve-animations`, four references fit and four were omitted by the budget. These are byte-derived estimates from this repository's files, not benchmark timings or tokenizer counts. Re-run the CLI to measure a changed registry or skill.

## Verification and limits

The context suite in [tests/context.test.mjs](tests/context.test.mjs) verifies:

- level 0 never calls a file reader;
- levels 1–3 include progressively more material;
- a body that does not fit fails closed, and optional references are omitted when they do not fit;
- the metadata/body prefix hash stays stable when references change;
- duplicate blocks report source paths and line ranges;
- the CLI loads a real skill with a budget.

Limits:

- The token estimate is approximate.
- Lexical reference ranking is heuristic and does not understand code semantics.
- The loader is a CLI/library; it is not automatically wired into the DSH tool pipeline in this release.
- It reads local files only. It is not an operating-system sandbox.
- The deterministic benchmark records these context-cost counts; no speed or reliability timing is claimed from them.
