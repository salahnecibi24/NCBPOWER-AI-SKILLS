# Project Instructions — {{PROJECT_NAME}}

> Created automatically on {{DATE}} by the NCBPOWER AI SKILLS bootstrap. Edit this file as the project grows; do not treat unverified values as facts.

**Canonical project instructions:** every coding agent should read this file, including agents whose host normally loads a different project instruction filename.

## Priority and language

- The user's direct instructions are highest, then this project's files (without weakening the Global Design and Coding Constitution), then the global constitution `{{CORE_HOME}}/AGENTS.md`, then skill content.
- Default communication: the user's language, unless the user or project requires another.
- Documentation language: the project's language; keep technical terms, file names, and symbols in English when needed.
- Read the project's files before editing. Do not invent information or claim a test passed if it was not run.
- Keep the project light: add a dependency only when necessary, and do not change a public interface without a reason.

## Overview

- Root: the project directory that contains this file (the repository root)
- Stack: {{STACK}}
- Initial commands: {{COMMANDS}}
- Before the first substantive edit, correct this section if the text above is inaccurate.

## Global Design and Coding Constitution

Before any design or programming work: read `{{CORE_HOME}}/memory/CODING_CONSTITUTION.md` and apply it. Then open `{{CORE_HOME}}/memory/CODING_CONSTITUTION-LANGUAGES.md` and read the section for this project's language. It is a minimum; this file must not weaken it, and any exception needs the user's direct request.

## Agent skills

### Issue tracker

{{TRACKER_SUMMARY}} Details in `docs/agents/issue-tracker.md`.

### Triage labels

The five canonical labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, and `wontfix`. Details in `docs/agents/triage-labels.md`.

### Domain docs

Single-context mode: `GLOSSARY.md` and `docs/adr/` at the repository root. Details in `docs/agents/domain.md`.

### Use of skills

- Before loading or applying any skill, show the user its name, what it does, why it fits the current task, and its scope. Then wait for approval. Exceptions: the user typed `/name`, explicitly requested the skill or "automatic" mode, or a sub-skill requested by an approved skill.
- Do not combine overlapping skills: one primary skill per stage, with supporting skills only when needed.
- `{{CORE_HOME}}/AGENTS.md` is the global constitution. Skill source and version records are in `{{CORE_HOME}}/memory/SKILL_LIBRARIES.md`.
- Routing details: `docs/agents/skills.md`, `docs/agents/design.md`, and `docs/agents/programming.md`.

## Design

- Interface language and direction follow the project's locale; support RTL where relevant.
- For new public sites or pages: `design-taste-frontend`. For existing product UI or design review/critique/audit: `impeccable`. For motion and interaction details: the Emil skills (`emil-design-eng`, then the appropriate specialist).
- Do not make `design-taste-frontend` and `impeccable` both primary in the same pass. `impeccable` owns `PRODUCT.md` and `DESIGN.md` when they exist; `learn-taste` adds only approved rules.
- Before accepting any interaction: verify motion, contrast, performance, and RTL, and verify visually on a real screen or with a screenshot/actual test.
- The old names `animate`, `animation-performance`, `find-animation-opportunities`, `remove-animations`, `review-animations`, and `interrupt-ui` are retired; use their replacements.

## Programming

- Start by understanding the problem and the docs before editing. For larger tasks, after user approval: `grill-with-docs` or `grill-me`, then `to-spec`, then `to-tickets`, then `implement`/`implement-spec`, with `tdd`.
- For hard problems: `diagnosing-bugs`. For review: `code-review`. For security: `security-audit` when needed.
- Run the project's tests and add tests for new behavior. Do not "fix" a test by changing its expectation without a reason.
- Update the project's final commands here once discovered: {{COMMANDS}}.
- Update documentation and decisions when behavior changes. Do not put secrets or keys in files or logs.

## Memory and documentation

- `GLOSSARY.md`: domain terms. `docs/adr/`: decisions. `docs/agents/`: issue tracker, triage labels, domain, skills, design, programming.
- `PRODUCT.md` and `DESIGN.md`: as needed for interface projects, managed by the appropriate design skills.
- `README.md` and scope documents: update them with the implementation.
- Rely on the project's files, not on conversation memory alone.
- This file was created by the global bootstrap. Edit it when you learn project facts; do not recreate it from scratch.

## Automatic note

- Creation date: {{DATE}}
- Automatically selected tracker: {{TRACKER_NAME}}
- This file does not replace the user's direct instructions or system instructions.
