import { redactString } from "../governance/redact.mjs";
import { truncateText } from "../governance/util.mjs";
import { BASE_STOPWORDS, stem, tokensFor } from "../text.mjs";

const NEGATIVE = /\b(never|not|no|without|avoid|forbid(?:den)?|prohibit(?:ed)?|must\s+not|do\s+not|don't|dont|refuse|disallow(?:ed)?)\b/i;
const POSITIVE = /\b(always|must|require(?:d)?|only|prefer|shall|ensure|allow(?:ed)?|need(?:s)?\s+to)\b/i;
const POLARITY_WORDS = new Set([
  "always", "never", "must", "require", "required", "only", "prefer", "shall", "ensure",
  "avoid", "forbid", "forbidden", "prohibit", "prohibited", "without", "disallow", "allowed",
]);
const POLARITY_STEMS = new Set([...POLARITY_WORDS].map(stem));

function polarityOf(text) {
  if (NEGATIVE.test(text)) return "negative";
  if (POSITIVE.test(text)) return "positive";
  return null;
}

function topicTokens(text) {
  return [...new Set(tokensFor(text, { stopwords: BASE_STOPWORDS })
    .map(stem)
    .filter((token) => !POLARITY_STEMS.has(token)))];
}

function evidence(source, line) {
  return {
    scope: source.scope ?? null,
    layer: source.layer ?? null,
    path: source.relativePath ?? source.path ?? null,
    line: line.lineNumber,
    polarity: line.polarity,
    text: truncateText(redactString(line.text), 240),
  };
}

export function findMemoryConflicts(sources, options = {}) {
  const minSimilarity = typeof options.minSimilarity === "number" ? options.minSimilarity : 0.6;
  const minSharedTokens = Number.isInteger(options.minSharedTokens) ? options.minSharedTokens : 3;
  const maxConflicts = Number.isInteger(options.maxConflicts) ? options.maxConflicts : 100;
  const differentSourcesOnly = options.differentSourcesOnly !== false;
  const lines = [];
  for (const source of sources ?? []) {
    const sourceLines = String(source.text ?? "").replace(/\r\n/g, "\n").split("\n");
    for (const [index, text] of sourceLines.entries()) {
      const polarity = polarityOf(text);
      if (!polarity) continue;
      const tokens = topicTokens(text);
      if (tokens.length < minSharedTokens) continue;
      lines.push({
        source,
        lineNumber: index + 1,
        text,
        polarity,
        tokens: new Set(tokens),
      });
    }
  }

  const conflicts = [];
  for (let leftIndex = 0; leftIndex < lines.length; leftIndex += 1) {
    const left = lines[leftIndex];
    for (let rightIndex = leftIndex + 1; rightIndex < lines.length; rightIndex += 1) {
      const right = lines[rightIndex];
      if (left.polarity === right.polarity) continue;
      if (differentSourcesOnly && left.source === right.source) continue;
      const shared = [...left.tokens].filter((token) => right.tokens.has(token));
      if (shared.length < minSharedTokens) continue;
      const union = new Set([...left.tokens, ...right.tokens]);
      const similarity = shared.length / union.size;
      if (similarity < minSimilarity) continue;
      conflicts.push({
        kind: "polarity-conflict",
        similarity: Number(similarity.toFixed(3)),
        sharedTokens: shared.sort(),
        left: evidence(left.source, left),
        right: evidence(right.source, right),
      });
      if (conflicts.length >= maxConflicts) break;
    }
    if (conflicts.length >= maxConflicts) break;
  }

  return {
    summary: {
      sourceCount: sources?.length ?? 0,
      linesWithPolarity: lines.length,
      conflicts: conflicts.length,
      truncated: conflicts.length >= maxConflicts,
      method: "same-topic lines with opposite polarity; heuristic, not semantic proof",
    },
    conflicts,
  };
}
