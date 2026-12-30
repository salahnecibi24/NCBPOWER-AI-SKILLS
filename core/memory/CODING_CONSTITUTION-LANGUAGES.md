# Language Rules — Appendix to the Global Design and Coding Constitution

> Version 1.0 — 2026-12-30.
> The general rules in `{{CORE_HOME}}/memory/CODING_CONSTITUTION.md` apply first.
> Read only the section for the project's language. If your language is missing, follow its official guide and propose adding a section to this file.
> Framework rules follow their language rules; add framework-specific rules when you first use them.

## JavaScript/TypeScript

- Use strict TypeScript where it exists, avoid `any` except at a justified outer boundary, and validate external input at runtime.
- In React: clean up effects, use stable keys, derive state instead of duplicating it, and use `memo` only after measuring a need. Respect accessibility and RTL.
- On the web: escape or sanitize DOM sinks, use safe output encoding, add CSP where appropriate, and avoid dynamic code execution.
- Handle async errors and do not leave promises unhandled. In Node, validate fields and headers at the boundary.
- Keep packages small and review their size and impact on splitting and loading.
- Do not convert an existing JavaScript project to TypeScript on your own.

## Rust/Tauri

- Return `Result` with clear errors, avoid `unwrap` and `expect` on live paths, and add context when mapping errors.
- Keep `unsafe` as small as possible with a comment stating its contract, and check FFI boundaries, `Send`/`Sync`, and concurrency.
- Use `cargo fmt`, `clippy`, `test`, and `audit`; minimize crate features.
- In Tauri: configure capabilities/file permissions and CSP, validate every IPC command, and do not expose the filesystem or secrets to the frontend.

## Python

- Use type hints, a virtual environment, and `pyproject`/lock files; check types in the project.
- Run processes without a shell, use `pathlib`, validate paths, and avoid `eval`, `exec`, and `pickle` on untrusted data.
- Set timeouts, handle exceptions explicitly, and use `pytest` plus dependency checks.

## Go

- Handle errors explicitly, pass `context`, and track goroutine completion.
- Run `go test -race`, `go vet`, `staticcheck`, and `govulncheck` where available.
- Keep dependencies small and follow Go interface simplicity instead of copying another language's style literally.

## C#/.NET

- Use nullable annotations and `async/await` without synchronous blocking, and use an ORM or a safe data-access layer.
- Protect secrets with Data Protection or a secret store, audit NuGet packages, and reduce dependencies.
- Manage service lifetimes, background work, and timeouts.

## Java/Kotlin

- Guard against unsafe deserialization, check dependencies and licenses, and apply least privilege.
- On Android: use Keystore, constrain exported components and permissions, manage the lifecycle, and shrink or obfuscate for distribution when needed without treating obfuscation as security.
- In Kotlin: manage coroutine scope, cancellation, and lifecycle.

## Swift

- Use Keychain for secrets, ATS/TLS for networking, and handle optionals, concurrency, and lifecycle carefully.
- Watch ARC reference cycles, and add a privacy manifest when needed.

## PHP

- Use `strict_types`, PDO/parameterized queries, output escaping, CSRF protection, and secure sessions.
- Validate uploads, constrain paths, and audit packages with `composer audit`.

## C/C++

- Manage ownership and bounds, avoid undefined behavior, and prefer RAII and safe types.
- Use sanitizers and fuzzing where needed, and do not pass untrusted input to dangerous functions without validation.

## SQL

- Use transactions, least privilege, and migrations with a backup and rollback.
- Set indexes, avoid N+1, define retention and backups, and monitor expensive queries.

## Shell/PowerShell

- Quote variables and paths, avoid `eval`, and verify the absolute path before any delete or move.
- Provide a dry-run mode, handle errors explicitly, and do not put secrets on the command line.

## Any other language or framework

Follow the official language guide and its security tooling. Check the memory, concurrency, error, and secret model, and propose a concise section in this file when you first use it.
