import { findSecretMatches, redactString } from "../governance/redact.mjs";
import { truncateText } from "../governance/util.mjs";

function lineForIndex(text, index) {
  let line = 1;
  for (let cursor = 0; cursor < index && cursor < text.length; cursor += 1) {
    if (text[cursor] === "\n") line += 1;
  }
  return line;
}

function linesOf(text) {
  return text.replace(/\r\n/g, "\n").split("\n");
}

export function scanMemorySecrets(sources, options = {}) {
  const maxFindings = Number.isInteger(options.maxFindings) ? options.maxFindings : 200;
  const findings = [];
  const seen = new Set();
  const kinds = {};
  for (const source of sources ?? []) {
    const text = String(source.text ?? "");
    const lines = linesOf(text);
    for (const match of findSecretMatches(text)) {
      const line = lineForIndex(text, match.index);
      const key = `${source.scope ?? ""}:${source.relativePath ?? source.path ?? ""}:${line}:${match.kind}`;
      if (seen.has(key)) continue;
      seen.add(key);
      kinds[match.kind] = (kinds[match.kind] ?? 0) + 1;
      if (findings.length >= maxFindings) continue;
      findings.push({
        scope: source.scope ?? null,
        layer: source.layer ?? null,
        path: source.relativePath ?? source.path ?? null,
        line,
        kind: match.kind,
        preview: truncateText(redactString(lines[line - 1] ?? ""), 240),
      });
    }
  }
  return {
    summary: {
      sourceCount: sources?.length ?? 0,
      findings: findings.length,
      kinds,
      truncated: findings.length >= maxFindings,
    },
    findings,
  };
}
