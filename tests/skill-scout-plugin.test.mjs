import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { apply as applyGuard, ALLOWED_TOOLS } from "../skills/skill-scout/dsh-plugin/guard.js";
import { apply as applyRouter } from "../skills/skill-scout/dsh-plugin/router.js";

const testDirectory = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(testDirectory, "..");
const pluginDirectory = path.join(repoRoot, "skills", "skill-scout", "dsh-plugin");
const coreHome = path.join(repoRoot, "core");

function fakeContext() {
  const tools = new Map();
  const handlers = {};
  let guard = null;
  const ctx = {
    effect(callback) {
      return callback();
    },
    on(event, handler) {
      handlers[event] = handler;
      return () => {};
    },
    tools: {
      register(definition) {
        if (tools.has(definition.name)) throw new Error(`duplicate tool ${definition.name}`);
        tools.set(definition.name, definition);
        return () => tools.delete(definition.name);
      },
      guard(handler) {
        guard = handler;
        return () => {
          guard = null;
        };
      },
    },
  };
  return {
    ctx,
    tools,
    handlers,
    guard() {
      return guard;
    },
  };
}

test("the Skill Scout plugin manifest, locale, and patch expose the expected rows", () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(pluginDirectory, "package.json"), "utf8"));
  assert.equal(manifest.name, "@local/dsh-skill-scout");
  assert.equal(manifest.version, "1.1.0");
  assert.equal(manifest.dsh.bundle.patch, "./cordis.patch.yml");
  assert.equal(manifest.exports["."], "./router.js");
  assert.equal(manifest.exports["./guard"], "./guard.js");
  assert.equal(manifest.engines.dsh, ">=0.2.2-rc.5");
  for (const file of ["router.js", "guard.js", "cordis.patch.yml", "README.md", "icon.svg"]) {
    assert.equal(fs.existsSync(path.join(pluginDirectory, file)), true, file);
  }
  assert.match(fs.readFileSync(path.join(pluginDirectory, "icon.svg"), "utf8"), /^<svg\b/);

  const locale = JSON.parse(fs.readFileSync(path.join(pluginDirectory, "locale", "en.json"), "utf8"));
  assert.ok(locale.meta.title && locale.meta.description);

  const patch = fs.readFileSync(path.join(pluginDirectory, "cordis.patch.yml"), "utf8");
  assert.match(patch, /id: tool-skill-route/);
  assert.match(patch, /id: preset-skill-scout/);
  assert.match(patch, /id: tool-skill-scout/);
  assert.match(patch, /name: '@local\/dsh-skill-scout'/);
  assert.match(patch, /name: '@local\/dsh-skill-scout\/guard'/);
  assert.ok(patch.indexOf("id: skill-scout-guard") < patch.indexOf("name: '@deepseek-ai/dsh-tool-skill'"));
  assert.match(patch, /agentPreset: skill-scout/);
  assert.match(patch, /maxDepth: 1/);
});

test("the skill_route tool returns deterministic metadata and caches by task signal", async () => {
  const fake = fakeContext();
  await applyRouter(fake.ctx, { coreHome });
  const tool = fake.tools.get("skill_route");
  assert.ok(tool);
  assert.equal(tool.name, "skill_route");
  assert.match(tool.description, /metadata only/i);
  assert.equal(tool.parameters.required[0], "task");
  assert.equal(tool.output.schema.type, "object");

  const first = await tool.execute({ task: "Review this Rust code for unsafe" });
  assert.equal(first.primary.id, "rust-code-review");
  assert.equal(first.metadataOnly, true);
  assert.equal(first.skillBodiesLoaded, 0);
  assert.equal(first.cache.hit, false);
  assert.deepEqual(first.supporting.map((skill) => skill.id), ["rust-unsafe-ffi"]);

  const second = await tool.execute({ task: "Review this Rust code for unsafe" });
  assert.equal(second.cache.hit, true);
  assert.equal(second.primary.id, first.primary.id);

  const rendered = tool.output.render({ task: "ignored" }, first)[0];
  assert.equal(rendered.type, "text");
  assert.match(rendered.text, /Primary: rust-code-review/);
  assert.match(rendered.text, /skill bodies loaded: 0/);
  assert.ok(!rendered.text.includes("Review Rust changes for correctness"));
  await assert.rejects(() => tool.execute({ task: "" }), /requires a non-empty task/);
});

test("the scout guard allows only skill_route and denies body-loading tools", async () => {
  const fake = fakeContext();
  applyGuard(fake.ctx);
  const guard = fake.guard();
  assert.deepEqual([...ALLOWED_TOOLS], ["skill_route"]);
  assert.equal(guard({ name: "skill_route" }), undefined);
  for (const tool of ["skill", "read", "grep", "glob", "write", "edit", "pwsh", "skill_scout", "subagent", "workflow", "web_fetch"]) {
    const reason = guard({ name: tool });
    assert.match(reason, /metadata-only routing scope/, tool);
  }
});

test("the scout guard removes slash-injected skill bodies while keeping the catalog", async () => {
  const fake = fakeContext();
  applyGuard(fake.ctx);
  const preStep = fake.handlers["agent/pre-step"];
  assert.equal(typeof preStep, "function");

  const original = {
    role: "user",
    content: [{ type: "text", text: "Review this task" }],
  };
  const injected = {
    role: "user",
    source: { kind: "skill-invocation", name: "tdd", form: "instructions" },
    content: [{ type: "text", text: "<skill_content name=\"tdd\">body</skill_content>" }],
  };
  const catalog = {
    role: "user",
    source: { kind: "skill-catalog", form: "catalog" },
    content: [{ type: "text", text: "catalog" }],
  };
  const decision = await preStep({}, async () => ({
    kind: "enter",
    messages: [original, injected, catalog],
  }));
  assert.equal(decision.kind, "enter");
  assert.deepEqual(decision.messages, [original, catalog]);
  assert.ok(decision.messages.every((message) => message.source?.kind !== "skill-invocation"));

  const unchanged = await preStep({}, async () => ({
    kind: "enter",
    messages: [original, catalog],
  }));
  assert.equal(unchanged.messages.length, 2);

  const rejected = await preStep({}, async () => ({ kind: "reject" }));
  assert.deepEqual(rejected, { kind: "reject" });
});
