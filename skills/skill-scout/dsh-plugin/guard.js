export const name = "skill-scout-guard";
export const inject = ["tools"];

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

export function apply(ctx) {
  ctx.effect(() => ctx.tools.guard((exec) => {
    if (ALLOWED_TOOLS.has(exec.name)) return undefined;
    return `NCBPOWER Skill Scout is a metadata-only routing scope: tool "${exec.name}" is disabled here. Only skill_route may be called; the session skill catalog remains published.`;
  }));

  ctx.on("agent/pre-step", async (_payload, next) => {
    const decision = await next();
    if (!decision || decision.kind !== "enter" || !Array.isArray(decision.messages)) return decision;
    const messages = decision.messages.filter((message) => !isSkillInjection(message));
    if (messages.length === decision.messages.length) return decision;
    return { ...decision, messages };
  });
}

export { ALLOWED_TOOLS };
