# Programming Instructions for This Project

> Apply the Global Design and Coding Constitution: `{{CORE_HOME}}/memory/CODING_CONSTITUTION.md`, and the project's language rules in `{{CORE_HOME}}/memory/CODING_CONSTITUTION-LANGUAGES.md`. The general rules live there; this file adds project-specific instructions.

## Engineering workflow

- **Explore and understand:** read `AGENTS.md`, `README.md`, `GLOSSARY.md`, `docs/adr/`, and the scope documents before editing.
- **Refine the idea or requirements:** for unclear or decision-heavy tasks, use `grill-with-docs` (or `grill-me` without a repository) after user approval.
- **Planning:** for large tasks, `to-spec`, then `to-tickets`, then `implement` or `implement-spec`.
- **Implementation:** use `tdd` for new behavior or bug fixes when the boundaries and interfaces are clear. Do not write shallow tests that depend on implementation details.
- **Diagnosis:** for hard problems or unexplained performance issues, use `diagnosing-bugs`; build a feedback loop before guessing.
- **Review:** before finishing the change, use `code-review` to review against standards and the spec. For security when needed, use `security-audit`.
- **Architecture improvement:** when technical debt accumulates, use `improve-codebase-architecture` (broad scan) and `codebase-design` (module and interface vocabulary).
- **Close:** use `retro` to improve the working process, and `learn-taste` only for approved design corrections.

## Implementation rules

- Do not use skills without explaining them and asking for approval, except on direct `/name` invocation or an explicit request.
- One primary skill per stage. Sub-skills requested by an approved skill are covered by that approval.
- Run the project's actual gates (typecheck/lint/test/build) after changes. Do not claim success without running them.
- Add tests for new behavior or bug fixes. Do not change an existing test only to hide a failure.
- Do not add a new library or change dependencies without a clear reason; keep the project light.
- Update the relevant documentation when behavior, contracts, or decisions change.
- Do not write API keys, secrets, or user data in code, logs, or test files.

## Follow-through

- Use the project files and the issue tracker defined in `docs/agents/issue-tracker.md` as the source of truth, not conversation memory alone.
- When instructions conflict, use this order: the user's direct instructions, then this file (without weakening the Global Design and Coding Constitution), then the global constitution, then the skill. For a material conflict, stop and ask.
