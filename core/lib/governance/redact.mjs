import { truncateText } from "./util.mjs";

const SENSITIVE_KEY = /(?:password|passwd|pwd|secret|token|api[_-]?key|access[_-]?key|authorization|cookie|credential|private[_-]?key|session[_-]?key)/i;

const STRING_REDACTIONS = [
  { kind: "private-key", pattern: /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----/g, replacement: "[REDACTED PRIVATE KEY]" },
  { kind: "bearer-token", pattern: /\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{8,}/gi, replacement: "$1 [REDACTED]" },
  { kind: "provider-key", pattern: /\b(?:sk|pk|rk)-[A-Za-z0-9_-]{12,}\b/g, replacement: "[REDACTED_KEY]" },
  { kind: "github-token", pattern: /\bgh[pousr]_[A-Za-z0-9]{20,}\b/g, replacement: "[REDACTED_TOKEN]" },
  { kind: "github-pat", pattern: /\bgithub_pat_[A-Za-z0-9_]{20,}\b/g, replacement: "[REDACTED_TOKEN]" },
  { kind: "slack-token", pattern: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/g, replacement: "[REDACTED_TOKEN]" },
  { kind: "aws-access-key", pattern: /\bAKIA[0-9A-Z]{16}\b/g, replacement: "[REDACTED_AWS_KEY]" },
  { kind: "google-api-key", pattern: /\bAIza[0-9A-Za-z_-]{20,}\b/g, replacement: "[REDACTED_API_KEY]" },
  { kind: "jwt", pattern: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g, replacement: "[REDACTED_JWT]" },
  { kind: "url-credentials", pattern: /(https?:\/\/)([^/\s:@]+):([^/\s@]+)@/gi, replacement: "$1[REDACTED]@" },
];

const KEY_VALUE = /\b(password|passwd|pwd|secret|token|api[_-]?key|access[_-]?key|authorization|cookie|session[_-]?key)(\s*[:=]\s*)(["']?)([^"'\s;,]+)\3/gi;

export function redactString(value) {
  let text = String(value);
  for (const { pattern, replacement } of STRING_REDACTIONS) {
    text = text.replace(pattern, replacement);
  }
  text = text.replace(KEY_VALUE, "$1$2[REDACTED]");
  return text;
}

/**
 * Find credential-shaped substrings without returning their values.
 * Each finding has the pattern kind and the match index/length in the input.
 */
export function findSecretMatches(value) {
  const text = String(value);
  const findings = [];
  const scan = (kind, pattern) => {
    const flags = pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`;
    const matcher = new RegExp(pattern.source, flags);
    let match;
    while ((match = matcher.exec(text)) !== null) {
      findings.push({ kind, index: match.index, length: match[0].length });
      if (match[0].length === 0) matcher.lastIndex += 1;
    }
  };
  for (const { kind, pattern } of STRING_REDACTIONS) scan(kind, pattern);
  scan("credential-assignment", KEY_VALUE);
  findings.sort((left, right) => left.index - right.index || left.kind.localeCompare(right.kind));
  return findings;
}

export function redactValue(value, { maxStringLength = 2000, depth = 0 } = {}) {
  if (depth > 8) return "[DEPTH_LIMIT]";
  if (value === null || value === undefined) return value;
  if (typeof value === "string") {
    return truncateText(redactString(value), maxStringLength);
  }
  if (typeof value !== "object") return value;
  if (Array.isArray(value)) {
    return value.map((item) => redactValue(item, { maxStringLength, depth: depth + 1 }));
  }
  const output = {};
  for (const [key, entry] of Object.entries(value)) {
    if (SENSITIVE_KEY.test(key)) {
      output[key] = "[REDACTED]";
    } else {
      output[key] = redactValue(entry, { maxStringLength, depth: depth + 1 });
    }
  }
  return output;
}

export function isSensitiveKey(key) {
  return SENSITIVE_KEY.test(String(key));
}
