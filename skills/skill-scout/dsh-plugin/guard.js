export const name = "skill-scout-guard";
export const inject = ["tools", "agentPresets"];

export const SCOUT_AGENT_PRESET = "skill-scout";
const ALLOWED_TOOLS = new Set(["skill_route"]);
const SKILL_INJECTION_SOURCE = "skill-invocation";

function isSkillInjection(message) {
  if (!message || typeof message !== "object" || message.role !== "user") return false;
  if (message.source?.kind === SKILL_INJECTION_SOURCE) return true;
  const content = message.content;
  if (!Array.isArray(content)) return false;
  return content.some((block) => block?.type === "text"
    && typeof block.text === "string"
    && block.text.includes("<skill_content"));
}

/**
 * The guard is mounted in the scout preset, but also identifies the agent by
 * preset before acting. This keeps a misplaced root-level mount from denying
 * the lead agent's tools or filtering the lead's skill bodies. If the preset
 * cannot be resolved, fail open for that call so project work is never blocked
 * by the routing helper.
 */
export function isScoutAgent(ctx, agent) {
  try {
    if (!agent?.session) return false;
    return ctx.agentPresets?.presetForSession(agent.session) === SCOUT_AGENT_PRESET;
  } catch {
    return false;
  }
}

export function apply(ctx) {
  ctx.effect(() => ctx.tools.guard((exec) => {
    if (!isScoutAgent(ctx, exec.agent)) return undefined;
    if (ALLOWED_TOOLS.has(exec.name)) return undefined;
    return `NCBPOWER Skill Scout is a metadata-only routing scope: tool "${exec.name}" is disabled here. Only skill_route may be called.`;
  }));

  ctx.on("agent/pre-step", async (payload, next) => {
    const decision = await next();
    if (!isScoutAgent(ctx, payload?.agent)) return decision;
    if (!decision || decision.kind !== "enter" || !Array.isArray(decision.messages)) return decision;
    const messages = decision.messages.filter((message) => !isSkillInjection(message));
    if (messages.length === decision.messages.length) return decision;
    return { ...decision, messages };
  });
}

export { ALLOWED_TOOLS };
