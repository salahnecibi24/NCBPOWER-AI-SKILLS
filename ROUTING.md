# Skill routing

The router turns a task brief into a small, explainable skill shortlist without loading a skill body. It is deterministic by default, runs locally, and uses only [core/skills-registry.json](core/skills-registry.json). The optional DSH plugin adds a `skill_route` tool and an optional routing child; other hosts use the CLI or call the same modules.

The approval gate is unchanged: the router proposes, the user approves, and only then may the agent load an approved skill.

## Design

```text
task brief + optional hints
        |
        v
normalize text, detect task types / stack / complexity
        |
        v
score every active, routing-eligible registry entry
        |
        v
primary + distinct supporting skills
        |
        v
confidence, uncertainty, conflict/overlap, delegation, cache metadata
```

The router never reads a `SKILL.md` body, never opens a reference file, and never launches a process. It reports `metadataOnly: true` and `skillBodiesLoaded: 0`.

## Signals

Task signals come from deterministic regexes for plan, specify, implement, review, debug, test, design, motion, copywriting, research, migrate, security, performance, architecture, release, operations, setup, handoff, retro, teach, prototype, triage, discover, docs, audit, learn, explore, and route.

Stack detection covers Rust/Cargo, Java/Maven/Gradle, React Native/Expo, React, Swift/iOS, Android/Kotlin, macOS, web/frontend, mobile, CLI, database, embedded, HTTP/network, API, FFI, DSH, OpenSpec, and Apple. The task type and stack can be overridden or extended with CLI or tool hints.

## Multilingual processing

Text is normalized with Unicode NFKD, combining marks removed, Arabic letter variants unified (`أ/إ/آ` → `ا`, `ة` → `ه`, `ى` → `ي`), French accents stripped, and `œ/æ` expanded. Tokens are split on any non-letter/number boundary, so Arabic, French, English, and mixed briefs share the same path.

- Arabic definite/conjunction prefixes and common case endings are handled so inflected words share a concept bridge; French plural and verb forms are normalized.
- An explicit, reviewed alias map connects common Arabic and French task terms to the English concepts the router rules and skill metadata use. It is a bridge, not a translation model.
- Phrase aliases (for example landing-page, pull-request, accessibility, and animation-term phrases) are preserved as phrases for keyword matching.
- English-only briefs do not receive Arabic/French alias expansion, so the original English behavior is unchanged.
- The same tokenizer, concept aliases, and language gating are used by routing, memory retrieval, and context reference ranking.

The multilingual behavior is covered by router, memory, and context tests and by the `routing-extended.json` benchmark fixture. The fixed benchmark currently records 24/24 recommendations and 4/4 no-match on that fixture.

Complexity is derived from the raw brief length and number of detected task types:

- `trivial`: four words or fewer and no task type;
- `simple`: twelve words or fewer and at most two task types;
- `complex`: more than 45 words or four or more task types;
- `moderate`: everything else.

A `complexity` hint overrides the result.

## Scoring

For each active, routing-eligible entry:

- exact registered name: +22;
- name-term overlap: +4 per distinct term, capped at +12;
- task-type overlap: +5 per matched detected type;
- domain overlap: +2 per matched domain, capped at +6;
- stack overlap: +3 per matched stack, capped at +9;
- a -3 stack-mismatch penalty when the query has stack signals but the skill's stack does not overlap;
- routing keywords: +8 for a single-term match, and `8 + min(3, term count)` for a multi-term phrase, capped at +18 per skill;
- description-token overlap: +0.5 per matched stem, capped at +4.

A retired alias explicitly requested as `/name` or as `name skill` adds +20 to its replacement and resolves the alias. The replacement becomes the primary when it is active. The router records the alias and its mode; it does not perform the mode itself.

The primary is the highest-scoring eligible entry above the configured threshold (`5` by default). On ties the skill id is the deterministic tie-breaker. An explicitly named skill is selected even if another entry has a slightly higher lexical score.

Supporting skills are deliberately conservative:

- at most two, configured by `routing.maxSupporting`;
- score at least `max(4, primary score * 0.5)`;
- never a hard conflict or a member of the primary's overlap group;
- the candidate must add either a new task type with an overlapping stack signal, or a strong keyword signal with a new stack or an uncovered task type;
- a task type already covered by the primary or an earlier supporting skill is not recounted.

Hard conflicts are declared in [registry/taxonomy.json](registry/taxonomy.json). The current pair is `design-taste-frontend` / `impeccable`; the two design primaries are never stacked.

## Confidence and uncertainty

The result carries a score, a margin over the next candidate, and a confidence level:

- high: score at least 10 and margin at least 4;
- medium: score at least 6 and margin at least 2;
- low: otherwise.

The confidence is a transparent heuristic, not a probability. Uncertainty reasons include a missing qualifying primary, a margin below the high-confidence threshold, close top-two scores, an explicit alias resolution, an explicit skill name, and a very short brief. `no-match` means no eligible skill reached the primary threshold; the agent should use direct work or ask a clarifying question rather than force a skill.

## Delegation and cache

`delegation.subagent` is `skip` or `optional`; it is never required:

- `skip` for trivial/simple tasks and for a clear high- or medium-confidence deterministic result;
- `optional` for a low-confidence or no-match result that may benefit from interpretation by the optional routing child.

The in-memory cache key is a SHA-256 of the registry hash, normalized task signal, and sorted hints. A registry change invalidates it because the hash changes. The result contains only `task.textHash`, never the raw task text, so the cache is safe to reuse across sessions while the registry generation is unchanged. The default capacity is 100 entries per router instance.

## CLI

```powershell
node "<core-home>/scripts/ncbpower.mjs" registry validate
node "<core-home>/scripts/ncbpower.mjs" registry info
node "<core-home>/scripts/ncbpower.mjs" route --task "Review this Rust code for unsafe" --json
node "<core-home>/scripts/ncbpower.mjs" route --task-file brief.txt --host claude-code
node "<core-home>/scripts/ncbpower.mjs" route --task "Review this" --task-type review --stack rust
```

`--task -` reads the brief from stdin. `--json` returns the full result. `--host` selects a text formatter for `dsh`, `claude-code`, `codex`, or `generic`. The formatter is presentation only; it does not install a host hook.

## Host adapters

| Host | Implemented mechanism | Verification |
|---|---|---|
| DSH | optional Host plugin: `skill_route` tool, optional `skill_scout` child, scoped guard | simulated Host contracts in tests; not enabled in a live profile by this repository |
| Claude Code | instruction + CLI | guidance only; no Claude Code hook executed |
| Codex | instruction + CLI | guidance only; no Codex hook executed |
| Generic | CLI + JSON | CLI tests |

The adapter guidance lives under [core/integrations/skill-routing/](core/integrations/skill-routing/README.md).

## DSH plugin and guard

The optional bundle is in [skills/skill-scout/dsh-plugin/](skills/skill-scout/dsh-plugin/README.md). It adds:

- `skill_route`: the deterministic router as a Host tool;
- `skill_scout`: an in-process routing child with the router and only its self-scoped guard;
- a guarded routing scope: only `skill_route` is allowed; all other tool calls are denied; skill-body messages injected by a `/name` invocation are removed from the child's pre-step messages.

The routing child mounts no skill catalog and no skill loader. Its persona, allowed tools, and guard are scoped to that child preset and do not replace or restrict the lead agent's persona, tools, or execution flow. The guard checks the calling agent's preset at runtime and fails open for non-scout agents. The ordinary host `skill` tool remains registered outside the child. This is a scoped host guard, not an operating-system sandbox. The repository tests the handlers, self-scoping, and scoped wiring with fakes; it does not live-enable the bundle.

## Verification and limits

The router fixture in [tests/router.test.mjs](tests/router.test.mjs) covers 25 representative English task briefs across engineering, design, motion, Rust, OpenSpec, PR writing, triage, research, and security, plus multilingual and mixed-language cases. The benchmark replays 29 cases through [benchmarks/routing.json](benchmarks/routing.json) (27 recommendations, 2 no-match, 2 aliases) and additionally runs:

- 174 generated perturbation cases derived from those 29 briefs: 162/162 recommendations and 12/12 no-match;
- 28 independent Arabic, French, English, and mixed-language briefs in [benchmarks/routing-extended.json](benchmarks/routing-extended.json): 24/24 recommendations and 4/4 no-match.

The base fixture currently records 27/27 primary, 2/2 no-match, 2/2 alias, and 100% supporting precision/recall at registry hash `ca298278abf4fc1dd13ef8faee8cdc0927062cd6843bda70c56a08334bea64df`. These are curated and generated fixtures, not a broad accuracy sample. The deterministic benchmark calls no model. A separate manual DSH execution is recorded in [BENCHMARK.md](BENCHMARK.md); it used the installed core and skills but did not enable the optional routing plugin. See [BENCHMARK.md](BENCHMARK.md).

Known limits:

- Task detection and scoring are regex and metadata heuristics; unusual phrasing can misroute.
- A skill's risk classification is author-assigned and can be incomplete.
- The router cannot check whether a skill's scripts or references exist and are trusted at run time. The registry's integrity hashes are evidence; they are not signatures.
- The router does not know the project's actual files, dependencies, or permissions; it only sees the supplied brief and optional hints.
- DSH plugin activation, scoped guard behavior, and prompt-cache effects were not live-verified.
- The DSH live run verified the installed core and skills, not the optional plugin or the routing child.
- Claude Code and Codex hooks are not implemented.
