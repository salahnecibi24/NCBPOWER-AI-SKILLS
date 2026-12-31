# Agent Compatibility

NCBPOWER AI SKILLS separates one host-neutral **core** from a small **adapter** for each agent. The core contains the Global Agent Constitution, the design and coding rules, memory, project templates, the bootstrap, the skill registry and deterministic router, governance code, and licenses. The skills directory follows the Agent Skills convention.

An adapter only answers three questions:

1. Where does the core live?
2. Which native global instruction file should point to it?
3. Where does the host discover skills?

## What "compatible" requires

For the full governed experience, the agent host needs:

- a persistent global instruction file (or a custom-instructions field) that it loads at session start;
- local file access, so the agent can read the core and project files;
- a shell that can run Node.js for the automatic `bootstrap-project.mjs` step;
- Agent Skills discovery (`SKILL.md`), or the ability to read a chosen `SKILL.md` file directly.

The core tells an agent without a native skill tool to read the selected `SKILL.md` after the user approves it. An agent with no shell can still follow the written constitution, but it cannot create the project instructions automatically.

The approval gate is a written policy. It is not an operating-system sandbox, and it does not force a host to obey the file. The optional DSH governance plugin adds a tool-path check for DSH when it is installed and enabled. Other hosts can use the `ncbpower` CLI, but have no host hook in this release.

## Built-in profiles

| Profile | Command | Core | Global instruction file | Skills |
|---|---|---|---|---|
| DeepSeek Harness (`dsh`, default) | `node scripts/install.mjs` | `~/.dsh` | `~/.dsh/AGENTS.md` | `~/.dsh/skills` |
| Claude Code | `node scripts/install.mjs --agent claude-code` | `~/.ncbpower` | managed block in `~/.claude/CLAUDE.md` | `~/.claude/skills` |
| Codex | `node scripts/install.mjs --agent codex` | `~/.ncbpower` | managed block in `~/.codex/AGENTS.md` | `~/.agents/skills` |

`--dsh-home` still selects a custom DSH home. `--core-home` overrides the core location for any profile. `--skills-dir` and `--instructions-file` override the adapter paths. `--home` overrides the user home used for default paths, which is useful for tests or a portable workspace.

Every profile records a shared core manifest at `<core-home>/.ncbpower-install.json`, one host manifest at `<core-home>/.ncbpower-install.hosts/host-<id>.json`, and transactions under `<core-home>/.ncbpower-transactions/core/` or `<core-home>/.ncbpower-transactions/hosts/<host-id>/`. Maintenance commands (`--verify`, `--upgrade`, `--rollback`, `--recover`, `--uninstall`) locate the skill directory and instruction file through the host manifest, so pass the same `--agent`, `--home`, or `--core-home` that located the installation. `--component` and `--skill` restrict install, upgrade, and uninstall.

DSH keeps the v1 layout (`~/.dsh`) so an existing installation keeps working. Claude Code and Codex share `~/.ncbpower` by default, so their memory and project log have one source, while each host keeps its own skills, instruction file, manifest, and transaction history. Installing, upgrading, or uninstalling one host does not replace the other host's instruction file or skill directory; the shared core is kept while any other host manifest exists. If you use DSH and another profile on the same machine, the default behavior is two cores. Set `--core-home` consistently if you want one shared core; for DSH this writes a managed block into `~/.dsh/AGENTS.md` instead of replacing it with the core. If that file already contains an older full NCBPOWER constitution, back it up and remove the old full copy before switching layout. A legacy combined schema-1 manifest is split on the next mutating operation, with the original preserved as `.ncbpower-install.legacy-v1.json`.

## Governance capability

| Host | Instruction gate | Host-level tool check | Scoped approvals | Audit |
|---|---|---|---|---|
| DSH | yes | optional `ncbpower-governance` Host plugin | CLI + host approval outcomes | CLI + optional plugin |
| Claude Code | yes | not implemented | CLI | CLI |
| Codex | yes | not implemented | CLI | CLI |
| Generic | yes | host-specific | CLI | CLI |

The installer copies the DSH plugin to `<core-home>/integrations/dsh-governance` but does not enable it. See [GOVERNANCE.md](GOVERNANCE.md) for the policy and limits.

## Routing capability

| Host | Deterministic router | Optional routing child | Guard | Adapter |
|---|---|---|---|---|
| DSH | optional `skill_route` tool | optional `skill_scout` | scoped guard inside the child | optional bundle at `skills/skill-scout/dsh-plugin/` |
| Claude Code | CLI/JSON | not implemented | not implemented | instruction + CLI |
| Codex | CLI/JSON | not implemented | not implemented | instruction + CLI |
| Generic | CLI/JSON | not implemented | not implemented | CLI/JSON |

The router and the guard handlers are tested through simulated DSH contracts. The DSH bundle is not enabled by the installer and was not live-enabled in a DSH profile by this repository's tests. Claude Code, Codex, and generic hosts have no routing hook; they use the local CLI. See [ROUTING.md](ROUTING.md) and [REGISTRY.md](REGISTRY.md).

## Any other agent

Use the generic profile with the file your agent loads and the skill directory it discovers:

```powershell
node scripts/install.mjs --agent generic `
  --instructions-file "$HOME\.my-agent\GLOBAL.md" `
  --skills-dir "$HOME\.my-agent\skills"
```

The core defaults to `~/.ncbpower`; set `--core-home` if the agent needs a different location. The installer validates the paths, installs the core and skills, and appends the managed block to the instruction file. It never replaces the whole instruction file.

If the host stores global instructions only in a settings UI, use a local reference file with the generic profile to install the core and skills, then copy the block from that file into the host's custom-instructions field. The block contains the absolute core and skill paths. The reference file itself can be kept as a backup.

For the skill layer alone, use the official Agent Skills CLI:

```powershell
npx skills add salahnecibi24/NCBPOWER-AI-SKILLS -g -a '*' --copy
```

The CLI supports many agents and installs the skill folders into the agents it recognizes. Use `npx skills --help` for the current agent list. If the remote clone is slow, clone the repository yourself and pass the local checkout path to the same command. The CLI route does not install the core, the project bootstrap, memory, or the managed instruction block; use the full installer when you need those. When you use both routes, keep one source per skill directory to avoid duplicate skills.

## Project instructions across agents

The bootstrap always writes `AGENTS.md`. The core instructs every agent to read `AGENTS.md` and `CLAUDE.md` at the start of work when they exist, even if the host normally loads a different project filename. That makes a project bootstrapped by one agent usable by another without a second project instruction file.

The bootstrap skips a project when either `AGENTS.md` or `CLAUDE.md` exists, so a project is never re-bootstrapped or overwritten by another agent.

## What is verified

The repository tests verify, in temporary homes:

- the installed core and skill layout for DSH, Claude Code, Codex, and generic profiles;
- the managed instruction block and its preservation of existing content;
- safe merge, force backups, and per-profile skill directory paths;
- split core/host manifests, multi-host install/upgrade/uninstall/rollback isolation, legacy combined-manifest migration, file hashes, verification, upgrade adoption, legacy-token migration, selective component/skill operations, transactional rollback, injected-failure rollback, interrupted-journal recovery, and uninstall preservation;
- the bootstrap and generated project files, including framework and workspace detection;
- governance policy modes, approvals, audit integrity, project scope through a symlinked project root, and the DSH governance plugin through a simulated host contract;
- the generated skill registry, deterministic routing, host adapter labels, and the optional Skill Scout router tool and guard handlers through simulated contracts;
- progressive context levels 0–3, budgets, reference selection, duplicate evidence, memory layers, manifests, lexical retrieval, conflicts, secret scanning, and migration;
- deterministic benchmark repeatability, generated robustness and extended multilingual routing, the recorded-mock provider, the guarded external-provider interface, registry skill-tree verification, supply-chain/third-party auditing, dependency-free packaging, and the network/process-import guards.

The context loader and Memory 2.0 tools are host-neutral CLI/library features. They add no host-specific hook and are not called by the DSH routing child; a host needs Node.js to run them. See [CONTEXT.md](CONTEXT.md) and [MEMORY.md](MEMORY.md).

The automated tests do not launch DSH, Claude Code, Codex, or another agent host. They verify the files, integration points, and simulated contracts. A separate manual DSH headless run completed a file task and is recorded in [BENCHMARK.md](BENCHMARK.md); Claude Code live completion was blocked by account credit and Codex was unavailable. Actual behavior in a live host depends on the host loading its instruction file, and for tool enforcement, on the host plugin being installed and enabled. Instruction-level behavior still depends on the agent following the written policy.
