# Default User Preferences

> Read alongside `{{CORE_HOME}}/AGENTS.md`. Edit this file to match your own workflow.
> This is the default profile installed by NCBPOWER AI SKILLS; it is intentionally opinionated.

## Communication and work

- Reply in the user's language. Interface language and direction follow the project's locale; support RTL where relevant.
- Keep reports concise: say what was done, what was tested, and what remains.
- Read the project before editing. Never claim a test passed unless it was run.
- Prefer lightness: fewer dependencies, services, and background processes.
- Do not put fake data in production databases, and do not change production data without a reason.

## Design and programming

- Adopt the **Global Design and Coding Constitution** at `{{CORE_HOME}}/memory/CODING_CONSTITUTION.md`, plus the language rules at `{{CORE_HOME}}/memory/CODING_CONSTITUTION-LANGUAGES.md`.
- It is a minimum in every project and language. A project may add to it; a project file must not weaken it without the user's direct request.
- It covers: design without duplication, sensitive data protection, code protection, deliberate design and programming, lightness and performance, and resistance to AI clichés.

## Skills

- **Always ask and explain a proposed skill before using it**, including why it fits, its scope, and the alternatives.
- Exceptions: a direct `/name` request, an explicit request, "automatic" or "no questions" for a specific task, or a sub-skill of an approved primary skill.
- When the host exposes `skill_route`, run the deterministic metadata router before task work. Use the optional `skill_scout` child for complex or ambiguous cases, and reuse the same scout per project. Keep its catalog prefix cached and do not load skill bodies before approval.
- In the source repository, keep the registry current when adding or updating bundled skills: update the source/taxonomy records and regenerate `skills-registry.json` with `scripts/build-registry.mjs`. Local-only skills stay outside the bundled registry.
- Keep installed skills available for model selection, and use one primary skill per stage without overlap.
- When updating a library or adding a skill: review its license and update `{{CORE_HOME}}/memory/SKILL_LIBRARIES.md`.
- The old motion-skill names are retired; use their current replacements.

## Existing-project intake

- In any existing project, if the user has not stated the work type, ask first — design, modification, bug fix, security, review, performance, restructuring, documentation/setup, research, unsure/other — before proposing a skill.
- After the user chooses, propose the appropriate skill, explain it, and wait for approval. Choosing a work type is not approval of a skill.
- Do not ask when the user's request already states the work type. Do not assume a redesign, security audit, or restructuring just because the project exists.

## Automation

- Create instruction files and `docs/agents/` automatically for new projects, using defaults and without overwriting existing files.
- Log projects and skill libraries automatically in global memory.
- "Automatic" covers setup and routing, not executing an unapproved skill.

## Releases and data

- Deliver every application change as a new version and installer, preserving prior installers.
- Do not modify user data or a production database without need; take a backup before any change.
- Verify installers and version numbers before delivery.

## Updates

- An explicit user preference is recorded immediately.
- An inferred preference is shown to the user before being added.
