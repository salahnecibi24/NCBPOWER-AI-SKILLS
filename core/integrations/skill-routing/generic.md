# Generic adapter

Use the local CLI or call the registry/router modules directly from a host integration:

```powershell
node "<core-home>/scripts/ncbpower.mjs" route --task "<task brief>" --json
```

The JSON result contains:

- `primary` and `supporting` candidates, each with metadata and scoring reasons;
- `confidence` and `uncertainty`;
- `delegation` guidance; `subagent` is `skip` or `optional`;
- `conflict` and `overlapGroup` information;
- `metadataOnly: true` and `skillBodiesLoaded: 0`;
- a cache key and hit flag.

The result contains no raw task text, only `task.textHash`. It contains no skill body. The host remains responsible for showing the proposal, obtaining approval, and loading only the approved skills.

No host detection, hook, or automatic execution is assumed.
