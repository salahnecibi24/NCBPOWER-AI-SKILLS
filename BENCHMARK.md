# Benchmarks

The benchmark is a deterministic, local evaluation harness for the registry router, the governance engine, the context loader, and an optional provider path. It does not launch an agent host, does not call a provider by default, and does not add runtime dependencies.

## Commands

```powershell
# Deterministic router, governance, and context measurements
node scripts/benchmark.mjs

# Recorded, intentionally imperfect mock responses
node scripts/benchmark.mjs --provider mock

# Full JSON report, optionally with Node/OS/architecture
node scripts/benchmark.mjs --provider mock --json --environment --out benchmark-report.json
```

`npm run benchmark`, `npm run benchmark:mock`, and `npm run test:benchmark` wrap the same entry points. The default run is part of CI.

The deterministic run fails its gate when routing primary, no-match, alias, alias-mode, supporting precision, or supporting recall is below 100%; when metadata-only routing is not reported; when the governance decision accuracy is below 100%; or when the governance fixture reports a security regression. Provider results are recorded but are not held to the deterministic gate: the mock provider is intentionally wrong on some cases.

## Fixtures

| Source | File | Coverage |
|---|---|---|
| Routing | `benchmarks/routing.json` | 27 recommendation cases, 2 no-match cases, and 2 alias cases; 5 supporting-skill expectations |
| Governance | `benchmarks/governance.json` | 29 decisions in 5 groups, including allow/ask/deny outcomes, approvals, and security checks |
| Context | `benchmarks/context.json` | `tdd` and `improve-animations` at levels 0, 1, 2, and 3 |
| Recorded mock | `benchmarks/mock-provider.json` | Imperfect routing predictions with deliberate errors |

The router fixture includes the 25 engineering, design, motion, Rust, OpenSpec, PR, triage, research, and security briefs used by the router suite, plus the no-match and retired-alias cases. The governance fixture builds an isolated temporary core and project for each group and evaluates the real policy engine. The context fixture uses the real loader, registry metadata, skill files, and default 12,000-token budget.

## Recorded results

Recorded on 2026-12-31 using the generated registry at hash `759423d5cdc1959b60a677355e318537db6cff2fe83d92a94023599c709623d8`:

| Measurement | Result |
|---|---|
| Routing cases | 29 |
| Primary recommendation | 27/27 |
| No-match | 2/2 |
| Alias | 2/2 |
| Alias mode | 1/1 |
| Supporting precision / recall | 100% / 100% |
| Metadata-only | true |
| Skill bodies loaded | 0 |
| Governance decisions | 29/29 |
| Approval interruptions | 16 |
| Security regressions | 0 |
| Risk mismatches | 0 |
| Context `tdd` (levels 0/1/2/3) | 222 / 1,204 / 2,129 / 2,129 tokens |
| Context `improve-animations` (levels 0/1/2/3) | 329 / 1,493 / 9,917 / 11,860 tokens |

The recorded mock provider returns 24/27 primary recommendations and 1/2 no-match results. Its intended failures are useful: they show that the harness reports differences instead of echoing the expected answers.

Token values are the loader's byte-derived estimates (`ceil(UTF-8 bytes / 4)`), not tokenizer counts. Re-run the commands above after changing the registry or skill files; the registry hash and fixture hashes in the report identify the measured revision.

## Report contents

The JSON report has `schemaVersion: 1` and contains:

- `registryHash` and SHA-256 hashes of the fixture files;
- routing case counts, primary/no-match/alias results, supporting precision and recall, failure records, `metadataOnly`, and `skillBodiesLoaded`;
- governance case counts, decisions, approval interruptions, security regressions, risk mismatches, groups, and failure records;
- context levels with references, used tokens, estimated tokens, and omissions;
- `provider: null` for the deterministic run, or the provider kind, name, model, authorization flag, redacted configuration, config hash, and routing metrics;
- an optional `environment` block when `--environment` is passed.

The report does not store raw task text. Provider config is passed through the governance redactor before it is recorded, and the recorded config hash is computed over the redacted value. Redaction is best-effort; do not put secrets in fixtures or config.

## Provider path

`--provider mock` is fully local and reads `benchmarks/mock-provider.json`. It is labeled `recorded-mock/fixture-v1` and is not a model.

`--provider external` requires all of:

- `--allow-provider`;
- `--provider-command <path>` to a local Node.js script;
- `--provider-model <name>`.

Optional flags are `--provider-name`, `--provider-config <json>`, and `--provider-config-file <path>`. Without `--allow-provider`, the command is not executed. The request is JSON on stdin:

```json
{
  "schemaVersion": 1,
  "provider": { "name": "example", "model": "model-name" },
  "registryHash": "...",
  "config": {},
  "cases": [{ "id": "route-001", "task": "..." }]
}
```

The wrapper returns JSON on stdout:

```json
{ "results": [{ "id": "route-001", "primary": "code-review", "supporting": [] }] }
```

Every routing case must have exactly one result with a string id. A provider may return `null` for no match. Use `null` or omit `supporting` for none. The wrapper is supplied by the user; this repository does not include a real-provider adapter and does not verify its network behavior. Authorization is an explicit-user gate, not a sandbox.

## Test coverage and limits

`tests/benchmark.test.mjs` verifies deterministic repeatability, the routing/governance/context counts and guarantees, mock-provider differences, the external-provider authorization failure, config redaction, and the config hash. `tests/supply-chain.test.mjs` verifies dependency-free packaging, the Node.js 18 floor, and guards against network modules, `fetch`, and `node:child_process` imports in the installed runtime, installer, and registry builder.

Limits:

- The fixtures are small and authored for this repository. They are regression and comparability evidence, not a representative sample or an accuracy claim about arbitrary tasks.
- No real model, real host, or network provider was run. The mock provider is recorded fixture data with deliberate errors.
- Router confidence is a heuristic score, not a probability.
- Context costs are byte-derived estimates; they are not tokenizer measurements or latency measurements.
- Governance cases exercise the local engine's rules; they do not prove behavior of a live host pipeline or an OS sandbox.
- The external-provider protocol is tested with a local stub that returns the expected fixture. That test verifies the interface, authorization gate, and redaction, not the quality of any provider.

See [SECURITY.md](SECURITY.md) for supply-chain scope, [ROUTING.md](ROUTING.md) for router behavior, [GOVERNANCE.md](GOVERNANCE.md) for decisions, and [CONTEXT.md](CONTEXT.md) for context measurement details.
