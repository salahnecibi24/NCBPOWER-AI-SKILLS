import { truncateText } from "./util.mjs";

const SENSITIVE_KEY = /(?:password|passwd|pwd|secret|token|api[_-]?key|access[_-]?key|authorization|cookie|credential|private[_-]?key|session[_-]?key)/i;

const STRING_REDACTIONS = [
  [/-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----/g, "[REDACTED PRIVATE KEY]"],
  [/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{8,}/gi, "$1 [REDACTED]"],
  [/\b(?:sk|pk|rk)-[A-Za-z0-9_-]{12,}\b/g, "[REDACTED_KEY]"],
  [/\bgh[pousr]_[A-Za-z0-9]{20,}\b/g, "[REDACTED_TOKEN]"],
  [/\bgithub_pat_[A-Za-z0-9_]{20,}\b/g, "[REDACTED_TOKEN]"],
  [/\bxox[baprs]-[A-Za-z0-9-]{10,}\b/g, "[REDACTED_TOKEN]"],
  [/\bAKIA[0-9A-Z]{16}\b/g, "[REDACTED_AWS_KEY]"],
  [/\bAIza[0-9A-Za-z_-]{20,}\b/g, "[REDACTED_API_KEY]"],
  [/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g, "[REDACTED_JWT]"],
  [/(https?:\/\/)([^/\s:@]+):([^/\s@]+)@/gi, "$1[REDACTED]@"],
];

const KEY_VALUE = /\b(password|passwd|pwd|secret|token|api[_-]?key|access[_-]?key|authorization|cookie|session[_-]?key)(\s*[:=]\s*)(["']?)([^"'\s;,]+)\3/gi;

export function redactString(value) {
  let text = String(value);
  for (const [pattern, replacement] of STRING_REDACTIONS) {
    text = text.replace(pattern, replacement);
  }
  text = text.replace(KEY_VALUE, "$1$2[REDACTED]");
  return text;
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
