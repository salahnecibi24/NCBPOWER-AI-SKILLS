# NCBPOWER governance for DeepSeek Harness

An optional Host plugin that evaluates DSH tool calls before dispatch. It uses the same policy engine and local state as the `ncbpower` CLI.

This plugin is installed with the NCBPOWER core but is **not enabled automatically**. It is a local enforcement layer for the tools the plugin can see. It is not an operating-system sandbox and it does not control code that runs outside the DSH tool pipeline.

## What it does

- Maps DSH tool calls to operations such as `file.write`, `shell.exec`, `network.fetch`, `skill.load`, and the read-only `skill.route` operations used by `skill_scout` and `skill_route`.
- Applies the four modes in `config/governance.policy.json`: `strict`, `balanced`, `autonomous`, and `custom`.
- Evaluates project scope, tool permissions, sensitive paths, and known destructive commands.
- Uses a scoped approval store for explicit grants.
- Writes a redacted, hash-chained audit trail to `state/audit.jsonl`.
- Uses a `tools.guard` for tool and skill deny lists so those denials cannot be overridden by listener order.

## Install

The installer copies the core, the engine, and this integration. The integration is intentionally disabled until the user installs it.

1. In DSH, open **Plugins** and choose **Add plugin**.
2. Select this directory: `<core-home>/integrations/dsh-governance`.
3. Confirm the `ncbpower-governance` row is enabled.
4. Start a new session so the plugin is active.
5. Check the local policy at `<core-home>/config/governance.policy.json` and edit it if needed.

Install the directory **in place**. The plugin imports the shared engine from `<core-home>/lib/governance`; copying only this folder elsewhere breaks those relative imports.

## Policy and state

- Policy: `<core-home>/config/governance.policy.json`
- Approvals: `<core-home>/state/approvals.jsonl`
- Audit: `<core-home>/state/audit.jsonl`
- Audit head: `<core-home>/state/audit.head.json`

The default policy is `balanced`: ordinary low-risk project operations proceed, while sensitive, destructive, out-of-scope, tool-policy, and high-risk operations still require approval. Use `strict` for an approval on every mutation. See the repository's `GOVERNANCE.md` for the modes, risk levels, approval scopes, and limitations.

## Configuration

The bundle accepts optional values in its DSH config:

| Key | Meaning |
|---|---|
| `coreHome` | Override the core home. By default it is derived from the integration location. |
| `policyFile` | Alternate policy path, relative to `coreHome` or absolute. |
| `stateDir` | Alternate state directory. |
| `skillsDir` | Skills directory used as a read root. |
| `projectRoot` | Fallback project root when a session has no recorded project directory. |
| `taskId` | Fallback task id for task-scoped approvals. |

The environment variable `NCBPOWER_CORE_HOME` overrides the derived core home. `NCBPOWER_TASK_ID` supplies a fallback task id.

## Known limits

- Command checks are heuristic. The plugin cannot prove that an arbitrary shell command is safe. It recognizes common destructive patterns, but a script can still do something unclassified.
- The plugin does not intercept filesystem or network operations performed by tools it does not see, by other processes, or by native extensions.
- Deny lists and custom `deny` rules are hard denials. A valid approval cannot override a tool or skill explicitly denied by policy; use the allow list instead.
- DSH approvals are one-shot. Persistent, scoped grants are created with the `ncbpower approve` command.
- The plugin has been tested with simulated Host calls and the shared engine's tests. It has not been executed against a live DSH profile by this repository's test command.
- Disabling or uninstalling the plugin removes the host-level enforcement. The instruction-level gate and the audit/approval files remain.

## Verify

Run the repository tests:

```powershell
npm test
```

The plugin adds no npm dependencies and runs no build step. Its icon is original NCBPOWER artwork. The custom NCBPOWER content is MIT licensed.
