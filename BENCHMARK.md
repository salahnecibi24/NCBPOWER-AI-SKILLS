# Benchmarks

The benchmark is a deterministic, local evaluation harness for the registry router, the governance engine, the context loader, and an optional provider path. It runs the fixed routing/governance/context fixtures, a generated perturbation suite, and an extended multilingual routing fixture. It does not launch an agent host, does not call a provider by default, and does not add runtime dependencies. Execution latency is measured only with `--performance` so the default report remains repeatable.

## Commands

```powershell
# Deterministic router, governance, and context measurements
node scripts/benchmark.mjs

# Recorded, intentionally imperfect mock responses
node scripts/benchmark.mjs --provider mock

# Full JSON report, optionally with Node/OS/architecture and latency samples
node scripts/benchmark.mjs --provider mock --json --environment --performance --out benchmark-report.json

# Supply-chain and third-party skill audit
node scripts/audit-supply-chain.mjs
node core/scripts/ncbpower.mjs registry verify --skills-dir skills
```

`npm run benchmark`, `npm run benchmark:mock`, `npm run benchmark:performance`, `npm run audit:supply-chain`, and `npm run test:benchmark` wrap the same entry points. The default deterministic run and the supply-chain audit are part of CI.

The deterministic run fails its gate when routing primary, no-match, alias, alias-mode, supporting precision, or supporting recall is below 100%; when metadata-only routing is not reported; when the governance decision accuracy is below 100%; or when the governance fixture reports a security regression. Provider results are recorded but are not held to the deterministic gate: the mock provider is intentionally wrong on some cases.

## Fixtures

| Source | File | Coverage |
|---|---|---|
| Routing | `benchmarks/routing.json` | 27 recommendation cases, 2 no-match cases, and 2 alias cases; 5 supporting-skill expectations |
| Routing robustness | Generated from `routing.json` | 174 cases: six deterministic perturbations of every base brief (whitespace, prefix, suffix, duplicate, uppercase, bullet) |
| Extended routing | `benchmarks/routing-extended.json` | 24 multilingual/mixed recommendation cases and 4 multilingual no-match cases |
| Governance | `benchmarks/governance.json` | 29 decisions in 5 groups, including allow/ask/deny outcomes, approvals, and security checks; the strict group sets `mode: "strict"` explicitly |
| Context | `benchmarks/context.json` | `tdd` and `improve-animations` at levels 0, 1, 2, and 3 |
| Recorded mock | `benchmarks/mock-provider.json` | Imperfect routing predictions with deliberate errors |

The router fixture includes the 25 engineering, design, motion, Rust, OpenSpec, PR, triage, research, and security briefs used by the router suite, plus the no-match and retired-alias cases. The robustness suite derives new briefs from those cases without changing their expected primary or no-match label. The extended fixture is written independently in Arabic, French, English, and mixed forms. The governance fixture builds an isolated temporary core and project for each group and evaluates the real policy engine. The context fixture uses the real loader, registry metadata, skill files, and default 12,000-token budget.

## Recorded results

Recorded on 2026-12-31 using the generated registry at hash `ca298278abf4fc1dd13ef8faee8cdc0927062cd6843bda70c56a08334bea64df`:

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
| Generated robustness cases | 174 |
| Robustness recommendations / no-match | 162/162, 12/12 |
| Extended multilingual cases | 28 |
| Extended recommendations / no-match | 24/24, 4/4 |
| Governance decisions | 29/29 |
| Approval interruptions | 16 |
| Security regressions | 0 |
| Risk mismatches | 0 |
| Context `tdd` (levels 0/1/2/3) | 222 / 1,204 / 2,129 / 2,129 tokens |
| Context `improve-animations` (levels 0/1/2/3) | 329 / 1,493 / 9,917 / 11,860 tokens |
| Routing latency (one Windows/Node 24.13.0 run) | mean 13.47 ms, p95 15.57 ms (145 samples) |
| Extended routing latency | mean 13.46 ms, p95 15.54 ms (84 samples) |
| Context loading latency | mean 11.42 ms, p95 38.46 ms (24 samples) |

The recorded mock provider returns 24/27 primary recommendations and 1/2 no-match results. Its intended failures are useful: they show that the harness reports differences instead of echoing the expected answers.

Token values for context are the loader's byte-derived estimates (`ceil(UTF-8 bytes / 4)`), not tokenizer counts. The latency rows are observed wall-clock samples from one run on this Windows machine with Node 24.13.0; they are not a performance guarantee and are excluded from the default repeatable report. Re-run the commands above after changing the registry or skill files; the registry hash and fixture hashes in the report identify the measured revision.

## Live validation

A manual DSH execution was run on 2026-12-31 in an isolated temporary `DSH_HOME` with the installed core and skills, the headless profile, and a copied local credential file. The launcher was `dsh` 0.1.1-rc.2 and the headless bundle packages were 0.1.1-rc.2. The task asked the agent to create a file containing `NCBPOWER-DSH-OK` without modifying anything else.

- Result: **completed**. `validation.txt` contained exactly `NCBPOWER-DSH-OK`; the final answer reported the path and first line and stated that no skill was used for the simple task.
- Instruction loading: the stored session contained both `NCBPOWER` and `Global Agent Constitution`; the agent explicitly said it skipped the automatic project-bootstrap instruction because the direct request said not to modify other files.
- Model: `deepseek-v4-flash`.
- Usage for the recorded final run: three model calls; totals **19,839 input tokens, 456 output tokens, 39,424 cache-read tokens, and 137 reasoning tokens**. The session records each call as an `assistant/chunk` and an `assistant/message` pair; only one usage object per call was summed.
- Observed wall time: **10.72 s**, including process startup. Other successful runs in the same setup took 6.79–21.65 s; latency varied with model/tool rounds.

The optional `skill-scout` DSH plugin was **not** enabled in that run: the launcher/profile version is below the plugin's `>=0.2.2-rc.5` engine requirement, and the repository's live validation did not modify the user's real profile. The plugin and guard remain covered by simulated Host tests.

Claude Code 2.1.177 was available. Installing NCBPOWER into an isolated Claude config succeeded, but the live task did not complete: the copied API credential returned `Credit balance is too low`, and the OAuth-only path returned `Not logged in`. No file was created. This is an account-credit limitation, not a successful integration claim.

Codex was not installed on the validation machine (`codex` not found). Its installer/manifests and profile paths are covered by tests, but no live Codex execution was performed.

## Report contents

The JSON report has `schemaVersion: 1` and contains:

- `registryHash` and SHA-256 hashes of the fixture files;
- routing case counts, primary/no-match/alias results, supporting precision and recall, failure records, `metadataOnly`, and `skillBodiesLoaded`;
- `routingRobustness` and `routingExtended` results with the same fields;
- governance case counts, decisions, approval interruptions, security regressions, risk mismatches, groups, and failure records;
- context levels with references, used tokens, estimated tokens, and omissions;
- `provider: null` for the deterministic run, or the provider kind, name, model, authorization flag, redacted configuration, config hash, and routing metrics;
- an optional `performance` block with routing, extended-routing, and context samples, total/mean/p95 latency when `--performance` is passed;
- an optional `environment` block when `--environment` is passed.

External and mock provider runs continue to use the base 29-case routing fixture; the generated robustness and extended multilingual suites are deterministic local checks.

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

`tests/benchmark.test.mjs` verifies deterministic repeatability, the base/generated/extended routing counts, governance/context guarantees, optional latency sampling, mock-provider differences, the external-provider authorization failure, config redaction, and the config hash. `tests/supply-chain.test.mjs` verifies dependency-free packaging, the Node.js 18 floor, network/process import guards, the supply-chain audit, and the third-party script capability scanner.

Limits:

- The base and extended fixtures are curated and the robustness suite only perturbs existing base briefs. They are regression and comparability evidence, not a representative sample or an accuracy claim about arbitrary tasks.
- The deterministic benchmark calls no model and no network provider. The recorded mock is fixture data with deliberate errors. A separate manual DSH run is recorded above; its live token use and latency are observations, not a repeatable gate.
- Claude Code live task completion was blocked by account credit, and Codex was not installed. Their installer/profile behavior is tested, but there is no live task-completion evidence for them.
- The optional DSH Skill Scout plugin was not live-enabled; the DSH run used the core instructions and skills with the headless profile.
- Router confidence is a heuristic score, not a probability.
- Context costs are byte-derived estimates, not tokenizer counts. Latency is measured with `--performance` and varies with hardware, Node version, and load.
- Governance cases exercise the local engine's rules; they do not prove behavior of a live host pipeline or an OS sandbox.
- The external-provider protocol is tested with a local stub that returns the expected fixture. That test verifies the interface, authorization gate, and redaction, not the quality of any provider.

See [SECURITY.md](SECURITY.md) for supply-chain scope, [ROUTING.md](ROUTING.md) for router behavior, [GOVERNANCE.md](GOVERNANCE.md) for decisions, and [CONTEXT.md](CONTEXT.md) for context measurement details.
