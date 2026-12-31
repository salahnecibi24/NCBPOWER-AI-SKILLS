# Third-Party Content and Attribution

NCBPOWER AI SKILLS bundles third-party skills without relicense. Their original licenses remain in [licenses/](licenses/). The custom NCBPOWER content is MIT licensed under [LICENSE](LICENSE).

## Components

| Component | Upstream | Bundled reference | License | License file |
|---|---|---|---|---|
| Matt Pocock Skills | https://github.com/mattpocock/skills | 1.3.2, commit `558baad362af1352fb24c7998d758ba15ed8d581` | MIT | [Matt-Pocock-Skills-LICENSE.txt](licenses/Matt-Pocock-Skills-LICENSE.txt) |
| Emil Kowalski Skills | https://github.com/emilkowalski/skills | commit `3ee2f065beba5b627beba0217d79d17b9c2a8423` | MIT | [Emil-Kowalski-Skills-LICENSE.txt](licenses/Emil-Kowalski-Skills-LICENSE.txt) |
| Taste Skill | https://github.com/Leonxlnx/taste-skill | 2.6.0 release, commit `033b4aa63209158a6a8dd90c8a20bc2e782efbca` | MIT | [Taste-Skill-LICENSE.txt](licenses/Taste-Skill-LICENSE.txt) |
| Impeccable | https://github.com/pbakaus/impeccable | skill 4.13.22, commit `98b3a9d307d5e2477bac5fba66b557c8728bf3ad` | Apache-2.0 | [Impeccable-LICENSE.txt](licenses/Impeccable-LICENSE.txt) |
| Cloudflare Security Audit | https://github.com/cloudflare/security-audit-skill | Bundled snapshot; exact upstream commit not recorded | MIT | [Cloudflare-Security-Audit-LICENSE.txt](licenses/Cloudflare-Security-Audit-LICENSE.txt) |
| Rust Skills and OpenSpec | https://github.com/full-stack-skills/rust-skills | commit `b8a6af74af28ee86b8cbbbc3075cde0b31a5155e` | Apache-2.0 | [Rust-OpenSpec-LICENSE.txt](licenses/Rust-OpenSpec-LICENSE.txt) |
| NCBPOWER compatibility aliases and custom instructions | This repository | 2.3.0 | MIT | [LICENSE](LICENSE) |

## Changes to third-party content

- Active skills in the four original requested libraries had `disable-model-invocation` removed, as requested when the system was built. The user still controls skill loading through the approval gate.
- Six NCBPOWER compatibility aliases were added for retired animation skill names. They are hidden from the model and are under the custom MIT license.
- `prototype` is Matt's canonical version. Emil's duplicate is omitted.
- The Rust/OpenSpec bundle is copied without modification from the pinned commit.
- The Cloudflare security-audit skill is a bundled snapshot. Its license is preserved; its commit is not recorded.
- The Chinese reference documentation and templates in the Rust Java migration, Rust Java migration testing, and Rust workspace skills were translated to English; their Chinese file names and internal references were updated to English names. Skill names, code, and commands were not renamed.
- Impeccable's Markdown script references were changed from the host-specific `.dsh/skills/impeccable/scripts` to `<skill-base-dir>/scripts`, so the skill works outside DeepSeek Harness. Its optional DeepSeek Harness hook bundle remains in `skills/impeccable/dsh-plugin/`.
- Bundled skill assets such as fonts and images keep their own license files inside their skill directories.
- Project instruction templates for issue tracking, triage labels, and domain docs are adapted from Matt's MIT-licensed setup templates. The design, programming, skills, coding, and existing-project instructions are NCBPOWER custom content.

## Upstream tests and scripts

Some bundled skills include their own tests and scripts, for example `skills/security-audit`. Those files remain part of the bundled skill for upstream fidelity. They are not part of this repository's `npm test` command. Run them only in a disposable environment and review their requirements. `node scripts/audit-supply-chain.mjs` statically reports network, process, dynamic-code, and encoded-payload signals in third-party scripts; it does not execute those scripts or prove them safe.

## No affiliation

NCBPOWER AI SKILLS is an independent distribution. It is not affiliated with or endorsed by DeepSeek, Matt Pocock, Emil Kowalski, Leonxlnx/Taste Skill, Paul Bakaus/Impeccable, Cloudflare, or the Rust Skills maintainers. Names and trademarks belong to their respective owners.
