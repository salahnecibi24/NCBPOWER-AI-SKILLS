# Claude Code adapter

This adapter is instruction plus CLI. No Claude Code hook, plugin, or automatic tool restriction is implemented or claimed.

After the normal installer has placed the core and the managed block in `~/.claude/CLAUDE.md`, add this routing instruction to the project or user instructions when you want deterministic pre-task routing:

```markdown
When a task needs skill routing, run:
node "<core-home>/scripts/ncbpower.mjs" route --task "<task brief>" --json

Present the returned primary and supporting skills and wait for approval before reading any skill body.
```

The command is local and deterministic. It needs the installed core path and Node.js 18 or newer. It does not load skill bodies. The existing approval rules still apply, and the user's direct request takes priority.

The `--host claude-code` option selects the text formatter; `--json` is available for tooling. The router does not modify `CLAUDE.md` and the installer does not install a hook.
