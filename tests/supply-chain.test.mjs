import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function listSourceFiles(root) {
  const files = [];
  const stack = [root];
  while (stack.length > 0) {
    const current = stack.pop();
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) stack.push(full);
      else if (entry.isFile() && /\.(?:mjs|js)$/i.test(entry.name)) files.push(full);
    }
  }
  return files.sort();
}

test("the package has no runtime dependencies and keeps the Node 18 floor", () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(repoRoot, "package.json"), "utf8"));
  assert.equal(pkg.private, true);
  assert.deepEqual(pkg.dependencies ?? {}, {});
  assert.deepEqual(pkg.devDependencies ?? {}, {});
  assert.deepEqual(pkg.optionalDependencies ?? {}, {});
  assert.deepEqual(pkg.peerDependencies ?? {}, {});
  assert.equal(pkg.engines?.node, ">=18");
});

test("installed runtime and installer sources do not import network modules or spawn processes", () => {
  const roots = [
    path.join(repoRoot, "core"),
    path.join(repoRoot, "scripts", "install.mjs"),
    path.join(repoRoot, "scripts", "build-registry.mjs"),
  ];
  const files = roots.flatMap((entry) => {
    const stat = fs.statSync(entry);
    if (stat.isDirectory()) return listSourceFiles(entry);
    return [entry];
  });
  const forbidden = [
    ["network module", /(?:from|require\()\s*["'](?:node:)?(?:http|https|net|tls|dns|dgram|http2)["']/],
    ["fetch call", /\bfetch\s*\(/],
    ["process spawn", /(?:from|require\()\s*["'](?:node:)?child_process["']/],
  ];
  const findings = [];
  for (const file of files) {
    const text = fs.readFileSync(file, "utf8");
    for (const [label, pattern] of forbidden) {
      if (pattern.test(text)) findings.push({ file: path.relative(repoRoot, file), label });
    }
  }
  assert.deepEqual(findings, []);
});
