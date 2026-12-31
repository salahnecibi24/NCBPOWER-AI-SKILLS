# Skills Directory

This directory contains 87 skill folders: 81 active skills and 6 retired compatibility aliases.

- Every active skill has a `SKILL.md` file.
- Retired aliases are hidden from the model and remain available as explicit slash commands.
- Active skills are model-invocable, but the global approval gate requires the agent to explain a skill and wait for user approval before loading it.
- Each skill keeps its own resources, scripts, references, and (where present) license file.
- The custom `skill-scout` skill includes an optional DSH plugin at `skill-scout/dsh-plugin/`.

When installed, this directory is copied to the skill directory of your agent; the selected profile picks that location. The core source and license records are installed at `<core>/memory/SKILL_LIBRARIES.md` and `<core>/memory/licenses/`.

The NCBPOWER-AI-SKILLS repository lists every bundled skill, each source, and its license. This directory is also installable with the Agent Skills CLI:

```sh
npx skills add salahnecibi24/NCBPOWER-AI-SKILLS -g -a '*' --copy
```
