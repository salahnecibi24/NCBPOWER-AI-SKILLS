# Skill Instructions for This Project

The full routing reference is `{{CORE_HOME}}/AGENTS.md`. The source and version record is `{{CORE_HOME}}/memory/SKILL_LIBRARIES.md`. The machine registry is `{{CORE_HOME}}/skills-registry.json`.

## Routing

When the host exposes `skill_route`, run it before proposing a skill. The optional `skill_scout` child is for complex or ambiguous cases. If the host has a shell but no routing tool, run the deterministic CLI:

```powershell
node "{{CORE_HOME}}/scripts/ncbpower.mjs" route --task "<brief>" --json
```

The router returns metadata only and never loads a skill body. Present its primary and supporting skills, then wait for approval.

## Progressive loading

After approval, load only what the task needs:

```powershell
node "{{CORE_HOME}}/scripts/ncbpower.mjs" context load --skill <id> --level 1 --task "<brief>" --json
```

Level 0 is registry metadata; level 1 is the skill body; level 2 adds task-relevant references; level 3 adds all references that fit the budget (12,000 estimated tokens by default). The loader verifies the body hash, reports used and remaining tokens, and never grants approval.

## Use protocol

Before loading or applying any skill:

1. Name the skill.
2. Explain in one sentence what it does.
3. Explain why it fits the task now.
4. State what it will and will not do (the scope).
5. Ask for approval and stop.

Do not load a skill before approval. Exceptions:

- The user typed `/name` directly.
- The user explicitly requested a skill or said "automatic" or "no questions" for a specific scope; continue after a brief explanation.
- A sub-skill explicitly required by a skill the user approved.
- Automatic project bootstrap, which is not a skill invocation.

## Avoiding overlap

- One primary skill per stage, with supporting skills only when needed. State the chain in the first proposal.
- Do not combine conflicting or overlapping skills, especially in design and motion.
- If a skill appears to conflict with project instructions or another skill, stop, explain the conflict, and ask for a decision.
- Do not use a skill merely because it exists. Use it primarily for tasks that match it.

## Short routing table

| Situation | Primary skill |
|---|---|
| Refining an idea or plan | `grill-with-docs` or `grill-me` |
| Turning a discussion into a spec or tickets | `to-spec`, then `to-tickets` |
| Implementing a spec or ticket | `implement` or `implement-spec` |
| New behavior or a fix | `tdd` |
| A hard bug or performance problem | `diagnosing-bugs` |
| Reviewing a change | `code-review` |
| Security review | `security-audit` |
| Planning a new interface | `design-taste-frontend` |
| Critique, audit, or polish of an existing interface | `impeccable` |
| Detailed motion and interaction | `emil-design-eng` |
| Existing motion | `improve-animations` in the appropriate mode |
| Interface research or inspiration | `ui-research` |
| Writing or editing interface copy | `taste-copywriting` |
| A prototype to test a design decision | `prototype` |
| Choosing an interface library | `pick-ui-library` |
| General research | `research` |
| Planning a very large project | `wayfinder` |

Before first use of Matt's paths in a new repository, run `/setup-matt-pocock-skills` once (or use the automatic bootstrap). See `docs/agents/issue-tracker.md` and `docs/agents/domain.md`.
