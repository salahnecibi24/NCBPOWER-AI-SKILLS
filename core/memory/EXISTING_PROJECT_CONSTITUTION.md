# Constitution for Work on an Existing Project

> Version 1.0 — 2026-12-30.
> Read this when starting work on a project that already has files, instructions, or history.
> It governs how we learn what is required first and how we choose skills. The design and programming rules themselves are in `{{CORE_HOME}}/memory/CODING_CONSTITUTION.md`.

## Principle

Know the **type of work** before choosing a skill. An existing project does not make the request known, and it does not justify automatic redesign, audit, or restructuring.

## Process

1. **Explore read-only.** Read `AGENTS.md`/`CLAUDE.md`, related docs, structure, tests, and current work state. If neither `AGENTS.md` nor `CLAUDE.md` exists, run the automatic bootstrap from section 4 of the global constitution, then continue.
   - **Criterion:** You know the project's instructions and general state, and you have not changed any project or code file yet; automatic instruction setup is the exception.
2. **Determine the work type.** If the user's request states it, classify it and do not repeat the question. If it is unclear, ask one question that allows multiple choices, then wait for the answer.
   - **Criterion:** The work type is clear from the user's request or answer.
3. **Propose a skill.** Use the skill map below, the project state, and the user's request. Name the primary and supporting skills, explain what each does, why it fits, and its scope, then wait for approval under the skill gate in section 3 of the global constitution.
   - **Criterion:** The user approved or rejected the skill; no skill was loaded or applied without approval.
4. **Execute.** Stay within the agreed scope, apply the Global Design and Coding Constitution and the language rules, and verify according to its "Completion" section.
   - **Criterion:** Changes stay in scope, relevant checks were run, and nothing outside the request changed.

## Intake question

If the user has not stated the work type, ask once:

> **What type of work is needed in this project? You may choose more than one.**
>
> - Design / interface
> - Modification or new feature
> - Bug fix
> - Security / privacy / sensitive data
> - Review / quality
> - Performance
> - Restructuring / refactoring
> - Documentation / setup / migration
> - Research / inspection only
> - Unsure / other

Do not ask this question when the user's request already states the work type. If the request is merely an informational question, answer it without an interrogation.

Use a multi-select question when the tool supports it. When a choice has two branches with different skills, infer the branch from the request or ask one short follow-up. Examples:

- **Design:** existing product/interface or a new page/identity?
- **Review:** code review or interface/experience review?
- **Security:** security audit/review or implementing data protection?

If the work type is clear but the scope is unclear (which screen, file, or module), ask one short scope question before editing.

## Skill map

The skills below are proposals, not obligations. Choose according to the actual request and project, and load nothing before user approval.

- **Existing interface design:** `impeccable` is primary; add `emil-design-eng` for new motion, `improve-animations` for reviewing or repairing current motion, `taste-copywriting` for copy, and `learn-taste` for recording approved rules.
- **New page or visual identity:** `design-taste-frontend` is primary; add `ui-research` for research, `prototype` for trying variants, and `taste-copywriting` for copy. Do not use `design-taste-frontend` and `impeccable` as primary skills in the same pass.
- **Modification or new feature:** for large tasks, `grill-with-docs` or `grill-me` → `to-spec` → `to-tickets` → `implement` or `implement-spec`, with `tdd`. For small direct tasks, do not force a skill chain. Add `code-review` when needed.
- **Bug fix:** `diagnosing-bugs`, then `tdd` for the fix, and `code-review` when needed.
- **Security / privacy / data:** `security-audit` with a limited scope by default; run a full audit only on explicit request. Add language-specific skills where available, such as `rust-web-security` for a Rust service and `rust-code-review` for a Rust review. Apply the data and code protection rules from the coding constitution.
- **Review / quality:** for a code review, use `code-review`, with `rust-code-review` for Rust when needed. For an interface review, use `impeccable`. Use `security-audit` when the review has a security dimension.
- **Performance:** measure first and identify the narrow loop. `diagnosing-bugs` for unexplained regressions, `rust-performance` for Rust, and `improve-animations` for motion are candidates. No optimization without measurement.
- **Restructuring / refactoring:** `improve-codebase-architecture` for a broad scan, or `codebase-design` for module interfaces; add `domain-modeling` when terms or ADRs are needed.
- **Documentation / setup / migration:** `setup-matt-pocock-skills` if setup sections are missing, `writing-for-agents` for instruction files, and `domain-modeling` for the glossary and decisions. For large planning: `to-spec` or `wayfinder` depending on size.
- **Research / inspection only:** `research` or `ui-research` depending on the subject. Make no project changes.
- **Unsure / other:** do not load a skill. Ask one short follow-up or perform a read-only initial inspection. `ask-matt` or `ask-emil` may be proposed to choose a route after user approval.

## Fixed rules

- The user's choice of work type is not approval of a skill. Skill approval remains separate and explicit.
- One primary skill per stage, and supporting skills only for a real need. If the user selects more than one type, split them into stages and start with one.
- Do not infer from the project's existence that it needs redesign, restructuring, or a security audit, and do not start any of these before the user's choice.
- Respect existing project instructions and language rules. The Global Design and Coding Constitution is a minimum that a project file must not weaken; any exception requires the user's direct request.
- Respect scope: do not change files or behavior outside the agreed task.
- In projects without `AGENTS.md`/`CLAUDE.md`, automatic setup precedes the work-type question and does not change application code. Do not re-bootstrap a project that has an instruction file.
- Do not repeat the work-type question on every message. Ask at the start of a new work task when the type is not stated.
- Do not build, install, or modify the project during exploration before the type is known, except for the automatic instruction setup in section 4 of the global constitution.
- If the user rejects every proposal, ask what they want or perform the direct request without a skill when it is clear.
- Intake ends when the work type is known and a skill is proposed and waiting for approval, or the task is ready for direct execution.
