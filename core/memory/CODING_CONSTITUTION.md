# Global Design and Coding Constitution

> Version 1.0 — 2026-12-30.
> A mandatory reference for design and programming in every project and language, from the first design decision through maintenance.
> Language rules: `{{CORE_HOME}}/memory/CODING_CONSTITUTION-LANGUAGES.md`.

## Process

1. **Understand.** Read the project instructions, related docs, code, and data. Identify the user, the outcome, the constraint, and what can be reused or changed.
   - **Criterion:** You can state the problem, outcome, and constraint, and name the component or data you will reuse or modify.
2. **Choose.** Compare viable approaches for important tasks, and choose the simplest that meets the need. Decide how data, security, the performance budget, rollback, and verification will be handled. Record important decisions in `docs/adr/` or the project's decision document.
   - **Criterion:** You have one justified path, its scope and files, its risks, and a way to verify it.
3. **Build.** Follow project patterns and keep the change small and coherent. Add tests with new behavior or fixes, and apply the rules for your language.
   - **Criterion:** Code and tests are ready to verify, and no new behavior is unverified.
4. **Close.** Run the project's checks and tests, exercise the main UI path, measure performance when relevant, review the diff, and update the docs.
   - **Criterion:** Every item in "Completion" is satisfied or justified.

## Principles

### 1. Design without duplication

- Search the project before creating. Read existing interfaces, models, services, text, and configuration, then reuse or extend what exists.
- Give every fact one source of truth: data, state, copy, design tokens, configuration, and documentation.
- Unify identical behavior in a component, function, or service; keep different behavior separate.
- In the interface: one screen per task, one field per value, and one message per cause. Use shared components for consistent patterns.
- Normalize data by default; denormalize only with a reason and a measurement.
- Defense-in-depth repetition at security boundaries is intentional: verify ownership and permission at every boundary.
- Review the diff before finishing: merge or justify near-duplicates.

### 2. Sensitive data protection

- Classify data before handling it: public, internal, sensitive, secret. Treat secret and sensitive data with the minimum necessary exposure.
- Collect the minimum data for a known purpose, use least privilege, and start from deny.
- Keep secrets out of source: use environment variables, a secret store, or the operating system keychain. Client-side secrets are extractable.
- Separate environment data and keys, rotate secrets when exposed, and protect secret-file permissions.
- Protect transport with TLS and storage with appropriate encryption when needed. Hash passwords with Argon2id, scrypt, or bcrypt. Use standard libraries; do not invent cryptography.
- Check authorization and ownership at the trusted boundary, not only in the UI.
- Keep sensitive data out of logs, errors, analytics, URLs, file names, screenshots, and Git history.
- In local applications: protect the database and user files, use a secure secret store, isolate user attachments, and set desktop permissions deliberately.
- Use synthetic or sanitized data in development and tests. Do not copy production data.
- Send data to an external provider or AI model only under explicit configuration and permission.
- Define retention, export, secure deletion, and backups. A backup is sensitive data too.

### 3. Code protection

- Treat existing behavior as a contract. Read, test, and make the smallest change. Avoid a wholesale rewrite.
- Prove internal use and test coverage before deleting, renaming, or restructuring code.
- Preserve public contracts and provide a notice and migration cycle for breaking changes.
- Validate every external input, encode outputs, and use parameterized queries. Do not use `eval` or unsafe deserialization on untrusted data.
- Check file paths and authorization, and guard against injection, XSS, CSRF, SSRF, and race conditions.
- In memory-unsafe languages, protect boundaries and resources, and use sanitizers and fuzzing where needed.
- Every dependency has a cost: maintenance, size, license, and security. Pin versions, review vulnerabilities, minimize features, and remove unused packages.
- Do not run untrusted build or install scripts. Sign releases and verify updates.
- Respect licenses and ownership. Do not publish code or keys without permission.
- Obfuscation, minification, and renaming do not protect data or prevent reverse engineering. Use them for size or distribution, not as security.
- Review generated or imported code, and verify that each API exists and behaves as expected before adding it.
- Make sensitive file writes atomic and back up data before changing it.

### 4. Deliberate design and programming

- Start with the user, content, and outcome. Design for real content: loading, empty, error, long text, RTL, small screens, keyboard, screen readers, and contrast.
- Make unhappy paths part of the design: partial failure, duplication, retry, disconnect, expired permission, and large data.
- Define module, data, and state boundaries before details. Give the interface one source of truth.
- Record important decisions only: context, alternatives, choice, and cost. Do not write heavy documentation for small tasks.
- Test critical behavior and security boundaries. Do not change an expected test result to hide a failure, and do not write tests that merely repeat the implementation.
- Use standard tools for the language and framework. Do not invent protocols or security solutions.
- Stop and ask when a decision is irreversible or sensitive, or when a critical requirement is missing.
- Deliberate means thinking about high-impact decisions, not every line.

### 5. Lightweight, fast, and reliable

- Lightweight means less complexity, fewer dependencies, fewer layers, and a clearer data path. It does not mean fewer features or lower quality.
- Every dependency has a cost. Use the platform or standard library when it suffices; do not add a package for a simple task.
- Avoid premature abstraction, an extra management layer for neatness, or microservices for a small application.
- Interface: progressive loading, code splitting, optimized images and fonts, and less unnecessary work. No motion that hurts responsiveness.
- Data: indexes, avoiding N+1, pagination, not fetching unused data, timeouts, and caching with correct invalidation.
- Desktop: watch startup, memory, package size, and work done at launch.
- No optimization without measurement. Set a performance budget and measure before and after.
- Reliability: timeouts, graduated retries, transactions, rollback, and graceful degradation.
- Do not trade security or validation for cosmetic speed.
- Prefer clear, smaller code over clever, larger code.

### 6. Beyond clichés

- Choose the pattern from the content, identity, and function. Use gradients, glass, and motion when they serve the idea.
- Interface clichés to avoid: blue-purple gradients, frosted glass, floating cards, glow, generic icons, and decoration without a function.
- Copy clichés to avoid: "revolutionary", "seamless experience", "complete solution", "unleash", and marketing filler. Write directly and concretely.
- Code clichés to avoid: unadapted boilerplate, comments that repeat the line, generic names, a `utils` dumping ground, superfluous layers, and placeholder tests.
- Architecture: choose technology from need, not fashion. Do not invent data, metrics, testimonials, or customers.
- These rules reject automatic defaults, not beauty or renewal. What serves the identity and task is allowed and intentional.

### 7. Languages

The rules above apply to every language. Before writing, open `{{CORE_HOME}}/memory/CODING_CONSTITUTION-LANGUAGES.md` and read the section for the project's language. If the language has no section yet, follow its official guide and security tooling, and propose adding a section to that appendix.

## Completion

Do not close the work unless every applicable item below is satisfied or justified:

- The requested behavior is implemented, or only the agreed part is complete.
- The project's actual checks (types, build, lint, tests) pass, or any blocker is documented.
- The main interface path was exercised, and sensitive states were handled.
- No secrets, production data, temporary code, or duplicated comments remain in the change.
- Tests cover new or critical behavior, and no failure was hidden by changing an expectation.
- No unjustified duplication remains, and every new dependency has a reason.
- Performance is within budget, or the deviation is measured and justified.
- Related documentation and decisions are updated.
- Data changes are reversible and backed up before execution.
- Any exception to this constitution has the user's direct request, a reason, and a limited scope.
