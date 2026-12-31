export function estimateTokensFromBytes(bytes) {
  const value = Number(bytes);
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.ceil(value / 4);
}

export function estimateTokensFromText(text) {
  return estimateTokensFromBytes(Buffer.byteLength(String(text), "utf8"));
}

export class ContextBudgetError extends Error {
  constructor(message, details = {}) {
    super(message);
    this.name = "ContextBudgetError";
    this.details = details;
  }
}

export function createBudget(limitTokens) {
  const limit = Number(limitTokens);
  if (!Number.isFinite(limit) || limit <= 0) {
    throw new ContextBudgetError("Context budget must be a positive token count.", { limitTokens });
  }
  let usedTokens = 0;
  return {
    limitTokens: limit,
    get usedTokens() {
      return usedTokens;
    },
    get remainingTokens() {
      return Math.max(0, limit - usedTokens);
    },
    canFit(tokens) {
      const value = Number(tokens);
      return Number.isFinite(value) && value >= 0 && usedTokens + value <= limit;
    },
    add(tokens, label = "content") {
      const value = Number(tokens);
      if (!Number.isFinite(value) || value < 0) {
        throw new ContextBudgetError(`Invalid token count for ${label}.`, { label, tokens });
      }
      if (usedTokens + value > limit) {
        throw new ContextBudgetError(
          `Context budget exceeded while adding ${label}: ${usedTokens + value} > ${limit} estimated tokens.`,
          { label, limitTokens: limit, usedTokens, requestedTokens: value },
        );
      }
      usedTokens += value;
      return usedTokens;
    },
    report(extra = {}) {
      return {
        limitTokens: limit,
        usedTokens,
        remainingTokens: Math.max(0, limit - usedTokens),
        ...extra,
      };
    },
  };
}
