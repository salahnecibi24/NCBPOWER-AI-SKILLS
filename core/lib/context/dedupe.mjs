import { sha256, truncateText } from "../governance/util.mjs";
import { redactString } from "../governance/redact.mjs";

function normalizedLines(text) {
  return String(text)
    .replace(/^\uFEFF/, "")
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line, index) => ({
      lineNumber: index + 1,
      text: line,
      normalized: line.replace(/\s+/g, " ").trim().toLowerCase(),
    }))
    .filter((line) => line.normalized.length > 0);
}

function sourceLabel(source, index) {
  return source.path || source.id || `source-${index + 1}`;
}

export function findDuplicateBlocks(sources, options = {}) {
  const blockLines = Number.isInteger(options.blockLines) ? options.blockLines : 4;
  const minChars = Number.isInteger(options.minChars) ? options.minChars : 80;
  const maxGroups = Number.isInteger(options.maxGroups) ? options.maxGroups : 50;
  const maxOccurrences = Number.isInteger(options.maxOccurrences) ? options.maxOccurrences : 10;
  if (blockLines < 2) throw new Error("findDuplicateBlocks requires blockLines >= 2");
  if (minChars < 0) throw new Error("findDuplicateBlocks requires minChars >= 0");

  const groups = new Map();
  for (const [sourceIndex, source] of (sources ?? []).entries()) {
    const label = sourceLabel(source, sourceIndex);
    const lines = normalizedLines(source.text);
    for (let start = 0; start <= lines.length - blockLines; start += 1) {
      const window = lines.slice(start, start + blockLines);
      const blockText = window.map((line) => line.normalized).join("\n");
      if (blockText.length < minChars) continue;
      const fingerprint = sha256(blockText);
      let group = groups.get(fingerprint);
      if (!group) {
        const rawText = window.map((line) => line.text).join("\n");
        group = {
          fingerprint,
          preview: truncateText(redactString(rawText), 200),
          chars: blockText.length,
          occurrenceCount: 0,
          occurrences: [],
        };
        groups.set(fingerprint, group);
      }
      // A single source can repeat a block; keep distinct line ranges only.
      const alreadyPresent = group.occurrences.some((occurrence) =>
        occurrence.source === label
        && occurrence.startLine === window[0].lineNumber
        && occurrence.endLine === window[window.length - 1].lineNumber);
      if (alreadyPresent) continue;
      group.occurrenceCount += 1;
      if (group.occurrences.length < maxOccurrences) {
        group.occurrences.push({
          source: label,
          startLine: window[0].lineNumber,
          endLine: window[window.length - 1].lineNumber,
          chars: blockText.length,
        });
      }
    }
  }

  const duplicateGroups = [...groups.values()]
    .filter((group) => group.occurrenceCount > 1)
    .map((group) => ({
      fingerprint: group.fingerprint,
      preview: group.preview,
      chars: group.chars,
      occurrenceCount: group.occurrenceCount,
      truncated: group.occurrenceCount > group.occurrences.length,
      occurrences: group.occurrences,
    }))
    .sort((left, right) => right.occurrenceCount - left.occurrenceCount || right.chars - left.chars || left.fingerprint.localeCompare(right.fingerprint))
    .slice(0, maxGroups);

  const duplicateOccurrences = duplicateGroups.reduce((sum, group) => sum + group.occurrenceCount - 1, 0);
  const duplicateChars = duplicateGroups.reduce((sum, group) => sum + group.chars * (group.occurrenceCount - 1), 0);
  return {
    summary: {
      sourceCount: sources?.length ?? 0,
      blockLines,
      minChars,
      groups: duplicateGroups.length,
      duplicateOccurrences,
      duplicateChars,
    },
    groups: duplicateGroups,
  };
}
