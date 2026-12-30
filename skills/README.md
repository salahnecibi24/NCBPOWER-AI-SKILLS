# Skills Directory

This directory contains 86 skill folders: 80 active skills and 6 retired compatibility aliases.

- Every active skill has a `SKILL.md` file.
- Retired aliases are hidden from the model and remain available as explicit slash commands.
- Active skills are model-invocable, but the global approval gate requires the agent to explain a skill and wait for user approval before loading it.
- Each skill keeps its own resources, scripts, references, and (where present) license file.

When installed, this directory lives at `<dsh-home>/skills`. The installed governance files record the sources, versions, and licenses at `<dsh-home>/memory/SKILL_LIBRARIES.md` and `<dsh-home>/memory/licenses/`.

The NCBPOWER-AI-SKILLS repository lists every bundled skill, its source, and its license. In an installed DSH home, the skill source record is at `<dsh-home>/memory/SKILL_LIBRARIES.md` and the license texts are at `<dsh-home>/memory/licenses/`.
