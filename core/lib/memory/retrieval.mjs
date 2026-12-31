import { BASE_STOPWORDS, stem, tokensFor } from "../text.mjs";

function splitLines(text) {
  return String(text).replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").split("\n");
}

export function chunkMarkdown(source, options = {}) {
  const maxChars = Number.isInteger(options.maxChars) ? options.maxChars : 1600;
  const lines = splitLines(source.text);
  const chunks = [];
  let heading = null;
  let buffer = [];
  let startLine = 1;

  function flush(endLine) {
    if (buffer.length === 0) return;
    const text = buffer.join("\n").trim();
    if (text) {
      chunks.push({
        sourceId: source.id,
        path: source.relativePath ?? source.path ?? null,
        scope: source.scope ?? null,
        layer: source.layer ?? null,
        layerTitle: source.layerTitle ?? null,
        heading,
        startLine,
        endLine,
        text,
        bytes: Buffer.byteLength(text, "utf8"),
      });
    }
    buffer = [];
  }

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const lineNumber = index + 1;
    const headingMatch = line.match(/^(#{1,3})\s+(.+?)\s*#*\s*$/);
    if (headingMatch) {
      flush(lineNumber - 1);
      heading = headingMatch[2].trim();
      startLine = lineNumber;
      buffer = [line];
      continue;
    }
    buffer.push(line);
    if (line.trim() === "" && buffer.join("\n").length > maxChars) {
      flush(lineNumber);
      startLine = lineNumber + 1;
    }
  }
  flush(lines.length);
  return chunks;
}

function tokenize(text) {
  return tokensFor(text, { stopwords: BASE_STOPWORDS }).map(stem);
}

export function searchMemory(options) {
  const query = String(options.query ?? "").trim();
  if (!query) throw new Error("searchMemory requires a query.");
  const limit = Number.isInteger(options.limit) ? options.limit : 5;
  const layer = options.layer ? String(options.layer) : null;
  const chunkOptions = options.chunkOptions ?? {};
  const sources = (options.sources ?? []).filter((source) => !layer || source.layer === layer);
  const chunks = sources.flatMap((source) => chunkMarkdown(source, chunkOptions));
  const queryTerms = [...new Set(tokenize(query))];
  const documents = chunks.map((chunk) => {
    const tokens = tokenize(chunk.text);
    const counts = new Map();
    for (const token of tokens) counts.set(token, (counts.get(token) ?? 0) + 1);
    return { chunk, tokens, counts, length: tokens.length };
  });
  const averageLength = documents.length > 0
    ? documents.reduce((sum, document) => sum + document.length, 0) / documents.length
    : 0;
  const documentFrequency = new Map();
  for (const term of queryTerms) {
    documentFrequency.set(term, documents.filter((document) => document.counts.has(term)).length);
  }
  const k1 = 1.2;
  const b = 0.75;
  const results = [];
  for (const document of documents) {
    if (document.length === 0) continue;
    let score = 0;
    const matchedTerms = [];
    for (const term of queryTerms) {
      const frequency = document.counts.get(term) ?? 0;
      if (frequency === 0) continue;
      const df = documentFrequency.get(term) ?? 0;
      const idf = Math.log(1 + (documents.length - df + 0.5) / (df + 0.5));
      const normalization = frequency + k1 * (1 - b + b * (document.length / Math.max(1, averageLength)));
      score += idf * ((frequency * (k1 + 1)) / normalization);
      matchedTerms.push(term);
    }
    if (score <= 0) continue;
    results.push({
      score: Number(score.toFixed(4)),
      matchedTerms,
      path: document.chunk.path,
      scope: document.chunk.scope,
      layer: document.chunk.layer,
      layerTitle: document.chunk.layerTitle,
      heading: document.chunk.heading,
      startLine: document.chunk.startLine,
      endLine: document.chunk.endLine,
      bytes: document.chunk.bytes,
      text: document.chunk.text,
    });
  }
  results.sort((left, right) => right.score - left.score
    || String(left.path).localeCompare(String(right.path))
    || left.startLine - right.startLine);
  return {
    query,
    limit,
    layer,
    totalChunks: chunks.length,
    results: results.slice(0, limit),
  };
}
