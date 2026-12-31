# Governance

NCBPOWER AI SKILLS has two different kinds of control:

- **Advisory instructions**: Markdown that a model should follow. These include the Global Agent Constitution, the skill gate, and the default memory rules.
- **Enforceable controls**: small local programs that evaluate an operation, deny or ask, and write a local record. These are the installer's protected targets and symlink checks, the `ncbpower` policy engine, and an optional DeepSeek Harness (DSH) Host plugin.

The optional DSH plugin turns the policy engine into a host-level check for tool calls. It is not an operating-system sandbox. It does not control code that runs outside the DSH tool pipeline. Hosts other than DSH remain advisory in this release; they can call `ncbpower` or provide their own hook adapter.

## Current work scope

Implemented so far:

- deterministic policy loading and validation;
- four modes: `strict`, `balanced`, `autonomous`, and `custom`;
- tool-level allow, ask, and deny lists;
- project-scope, sensitive-path, and destructive-command checks;
- skill-load authorization with risk metadata from the generated skills registry;
- scoped approval records with expiry and revocation;
- a redacted, hash-chained audit log with an integrity verifier;
- a CLI for policy validation, evaluation, approvals, and audit checks;
- an optional DSH Host plugin that uses `tools/pre-execute`, `tools.guard`, `tools/result`, and `approval/request`.

Not implemented yet:

- Claude Code, Codex, or generic host hook plugins;
- OS-level sandboxing, process isolation, network firewalling, or filesystem permissions;
- complete shell-command parsing (the shell check is heuristic);
- automatic retention or rotation of audit logs;
- a hosted service, dashboard, database, or telemetry.

## Architecture

```text
Host tool call
    |
    v
DSH governance plugin (optional)             other hosts / CLI
    |                                               |
    | tools/pre-execute -> ncbpower engine <---------+ ncbpower evaluate
    | tools.guard -> deny-list check                |
    |                                               v
Local policy, approvals, and audit state
    +-- config/governance.policy.json
    +-- state/approvals.jsonl
    +-- state/audit.jsonl + audit.head.json
```

The engine is host-neutral. It is a set of Node.js modules under `core/lib/governance/`. The DSH integration is a thin mapping layer under `core/integrations/dsh-governance/`.

## Modes

The policy file at `<core-home>/config/governance.policy.json` selects the mode. The default is `balanced`: ordinary low-risk project operations proceed, while sensitive, destructive, out-of-scope, tool-policy, and high-risk operations still require approval. Existing installations keep their `config/governance.policy.json` because it is protected user configuration; select `strict` explicitly if every mutation should ask.

| Operation | Strict | Balanced | Autonomous | Custom |
|---|---|---|---|---|
| Read-only, low-risk tool | allow | allow | allow | rule or default |
| Read-only, medium-risk shell | ask | ask | ask unless a shell allow pattern matches | rule or default |
| In-project `file.write` (low risk) | ask | allow | allow | rule or default |
| Medium shell, network fetch, subagent | ask | ask | allow within configured permissions | rule or default |
| Skill load, unknown or not allowlisted | ask | ask | ask | rule or default |
| Skill load, allowlisted low risk | ask | allow | allow | rule or default |
| Skill load, allowlisted medium risk | ask | ask | allow | rule or default |
| Sensitive path, secret, outside project | ask | ask | ask | ask unless a rule denies |
| High-risk or destructive operation | ask | ask | ask | ask unless a rule denies |

Existing valid approvals satisfy an `ask` decision, except for explicit tool and skill deny lists and custom `deny` rules. High-risk and destructive operations always require an approval; a mode or custom rule cannot remove that requirement.

## Risk levels

- **low**: read-only project access; in-project reversible edits; catalog routing and other low-impact tools.
- **medium**: safe local commands, network reads, subagent delegation, in-project operations that are not purely read-only.
- **high**: secret or credential access, outside-project access, network exfiltration risk, package publishing, profile or plugin changes, privilege escalation, and a skill with high risk.
- **critical**: deletion, destructive Git operations, destructive database or disk operations, remote code execution, and other irreversible actions.

The classifier is conservative and readable in `core/lib/governance/risk.mjs`. It is an aid, not a proof of safety. A shell command can still contain unclassified behavior.

## Tool permissions

`permissions.tools` has four lists:

- `allow`: the tool is permitted; the operation risk and mode still apply.
- `ask`: the tool always asks unless a valid approval applies.
- `deny`: the tool is always denied; an approval cannot override this.
- `default`: used when a tool is not in any list.

The default policy lists the current DSH tools. Tool names are host-specific: a different host, or a new DSH version with new tools, should review this list. An unknown tool uses `default` and is therefore normally an `ask`. In `custom` mode, the mode decision uses custom rules; the tool and skill `deny` lists and a `default` of `deny` still apply, while other list entries do not by themselves decide the operation.

## Skill permissions

`permissions.skills` uses the same `allow`, `ask`, `deny`, and `default` shape.

- In `strict`, every skill load needs an approval.
- In `balanced`, a skill in the allow list (or accepted by `default: allow`) and with low risk can load without a new prompt.
- In `autonomous`, an allowlisted skill with low or medium risk can load without a new prompt.
- In `custom`, rules decide; explicit skill deny lists still apply.
- Unknown skill risk requires approval in balanced, autonomous, and custom mode. This prevents a skill without registry metadata from being treated as low risk.

The generated registry at `<core-home>/skills-registry.json` supplies `risk.classification` (and the older `risk.level` form is tolerated). The DSH plugin reads it but never reads skill bodies for routing. If the registry is missing, invalid, or lacks an entry, the skill risk is unknown and requires approval in balanced, autonomous, and custom mode. See [REGISTRY.md](REGISTRY.md) for provenance, integrity, and validation.

The written skill gate in the core instructions still asks the user before a skill is loaded or applied. `balanced` and `autonomous` remove a second host-level prompt after that approval for an allowlisted low-risk skill; they do not remove the written proposal step. High-risk and unknown skills still ask at both layers.

## Approvals

Approvals are local JSON lines at `<core-home>/state/approvals.jsonl`.

A record contains:

- `id`, `schemaVersion`, `kind`;
- `scope`: `task`, `session`, `project`, `skill`, or `operation`;
- `scopeValue`;
- `target`: `{ kind: any | skill | operation | tool, value }`;
- `projectRoot`, `sessionId`, and `taskId` constraints when supplied;
- `createdAt`, `expiresAt`, `grantedBy`, `reason`, `mode`, and `policyHash`.

Matching checks every supplied constraint. A session-scoped approval matches one session; a project-scoped approval matches one project root; a skill-scoped approval matches that skill; an operation approval matches an operation kind. A broader scope can be created deliberately, including a project `any` approval, but that is a broad grant.

The TTL defaults to `approval.defaultTtlSeconds` (3,600 seconds). `revokeApproval` writes a revocation record. Expired and revoked approvals are ignored.

```powershell
# Session-only approval for an operation kind
node core/scripts/ncbpower.mjs approve `
  --scope session --value <session-id> `
  --target operation --target-value file.write `
  --project . --session <session-id> --reason "approved for this task"

# Skill-scoped approval
node core/scripts/ncbpower.mjs approve `
  --scope skill --value code-review `
  --target skill --target-value code-review `
  --project . --reason "approved skill"

# Revoke one approval
node core/scripts/ncbpower.mjs revoke --id apr_...
```

DSH approvals are one-shot. The DSH plugin records the outcome of each host approval request in the audit log, but it does not turn a one-shot host approval into a persistent approval. Use `ncbpower approve` for a scoped, reusable grant.

Task-scoped approvals need a task id. The CLI accepts `--task`; the DSH plugin accepts a configured `taskId` or the `NCBPOWER_TASK_ID` environment variable. A session without a host task concept cannot match a task-scoped approval unless one is supplied.

## Audit

The audit log is `<core-home>/state/audit.jsonl`. Each entry includes an id, timestamp, operation summary, decision, mode, risk, policy hash, and the previous hash. `audit.head.json` stores the expected latest hash and count. `ncbpower audit verify` recomputes the chain and checks the head.

Events:

- `policy.decision`: the result of a policy evaluation;
- `approval.outcome`: the result of a host approval request;
- `tool.result`: success or error for a tool call;
- `governance.error`: the engine failed closed.

The audit writer redacts common credentials and private keys, and truncates long strings. Redaction is best-effort. Do not put secrets in tool arguments or approval reasons. The chain is tamper-evident when the head file is kept; it is not a tamper-proof append-only ledger, and it does not prevent deletion of the entire state directory.

## Project scope and paths

The DSH plugin uses the session's original project directory (`session.header.cwd`) as the project root. It uses the session's effective working directory to resolve relative paths. It resolves existing symlinks before comparing scopes and reports broken symlinks as high risk. Changing the working directory is itself a `directory.change` operation: a change outside the configured roots requires approval.

The policy roots include the project root, the core home, the skills directory, and the state directory as read roots. Additional roots come from `project.readRoots` and `project.writeRoots`. Relative configured roots resolve against the project root. Writes to the core home are outside the project and require approval.

Shell path checks cover explicit absolute, home, drive-qualified, and `..`-relative paths, plus sensitive filename tokens. A shell command can still read or write through other relative paths, variables, globs, or inline code that the classifier cannot prove. This is why the plugin cannot replace a sandbox.

## DSH plugin

The optional plugin is at `<core-home>/integrations/dsh-governance`. The installer copies it but does not enable it. Install it from DSH **Plugins > Add plugin** and select that directory. Install it in place: it imports the shared engine from `<core-home>/lib/governance`.

It registers:

- `tools/pre-execute`: maps the tool call, evaluates it, and returns `allow`, `ask`, or `deny`. For `allow`, it calls `next()` so other listeners still run.
- `tools.guard`: denies explicit tool and skill deny lists, and custom deny rules, regardless of listener order.
- `tools/result`: records the execution outcome.
- `approval/request`: records the outcome of host approval prompts, then returns the original outcome.

The plugin's package manifest requires DSH `>=0.2.2-rc.5`. The repository's tests exercise the mapping and the plugin's handlers through a simulated host context. The repository does not enable the plugin in a live DSH profile as part of its test command.

The optional Skill Scout routing bundle has a separate scoped guard. It allows only `skill_route` inside the routing child, denies other tool calls, and removes `/name` skill-body injections from the child's pre-step messages. It is a routing-scope restriction, not a policy engine and not an OS sandbox; the lead agent remains governed by the instruction gate and, when installed, the governance plugin. See [ROUTING.md](ROUTING.md).

## CLI

```powershell
node core/scripts/ncbpower.mjs policy validate
node core/scripts/ncbpower.mjs evaluate --operation operation.json --project . --session <id>
node core/scripts/ncbpower.mjs approve --scope session --value <id> --target operation --target-value file.write
node core/scripts/ncbpower.mjs approvals --all
node core/scripts/ncbpower.mjs audit verify
node core/scripts/ncbpower.mjs audit tail --limit 20
```

`evaluate --operation` accepts a JSON file, `-` for stdin, or an inline JSON string. In PowerShell, pass a JSON file or stdin to avoid the shell changing quotes in an inline JSON argument.

## Host capability matrix

| Host | Instruction gate | Tool-level enforcement | Approval records | Audit | Notes |
|---|---|---|---|---|---|
| DSH | yes | optional Host plugin | CLI + host outcomes | optional Host plugin | The plugin is not enabled by the installer. |
| Claude Code | yes | not implemented | CLI only | CLI only | No hook bundle in this release. |
| Codex | yes | not implemented | CLI only | CLI only | No hook bundle in this release. |
| Generic host | yes | host-specific | CLI only | CLI only | Use the CLI or write an adapter. |

An instruction gate reduces variance. It is not a security boundary. The policy engine and the DSH plugin add a real check in the tool path they control, but they still do not isolate the process, the network, or the filesystem.

## Configuration reference

| Field | Meaning |
|---|---|
| `schemaVersion` | Must be `1`. |
| `mode` | `strict`, `balanced`, `autonomous`, or `custom`. |
| `project.readRoots` | Extra read roots, resolved against the project root. |
| `project.writeRoots` | Extra write roots, resolved against the project root. |
| `permissions.tools.default` | `allow`, `ask`, or `deny` for unlisted tools. |
| `permissions.tools.allow/ask/deny` | Tool-name lists; `*` is accepted as a wildcard. |
| `permissions.skills.default` | `allow`, `ask`, or `deny` for unlisted skills. |
| `permissions.skills.allow/ask/deny` | Skill-name lists; `*` is accepted as a wildcard. |
| `permissions.network.allowHosts` | Host names permitted for autonomous `network.fetch`. `*.example.com` is supported. |
| `permissions.shell.allow` | Regular expressions for autonomous medium-risk shell commands. |
| `approval.defaultTtlSeconds` | Default approval lifetime. |
| `audit.enabled` | Whether the engine writes audit records. |
| `audit.maxStringLength` | Maximum string length kept in a record. |
| `custom.default` | Default decision when no custom rule matches. |
| `custom.rules[]` | Rules with `match` fields `kinds`, `tools`, `risks`, `skills`, `commands`, and a `decision`. |

The policy file is merged over the built-in defaults. Arrays in the file replace the corresponding default array. The checked-in `core/config/governance.policy.json` matches the code defaults and is validated by the tests.

## Verification

The repository tests cover mode decisions, tool and skill permissions, project and sensitive-path checks, destructive command patterns, approval scopes, expiry, revocation, redaction, audit chain verification, tamper detection, the DSH mapping, and a simulated DSH Host call path.

The tests do not run a real model provider, do not launch a live DSH profile, and do not claim that a host hook is active when it is not installed. Benchmark results are not available yet.
