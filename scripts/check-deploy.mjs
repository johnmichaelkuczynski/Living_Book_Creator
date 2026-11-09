import { readFileSync, existsSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";

const lock = readFileSync("package-lock.json", "utf8");
assert.ok(!/package-firewall\.replit\.local|replit\.internal/.test(lock), "Private registry URL remains in lockfile");
assert.ok(!/replit/i.test(readFileSync(".npmrc", "utf8")), "Platform registry remains in .npmrc");
const pkg = JSON.parse(readFileSync("package.json", "utf8"));
for (const name of Object.keys({ ...pkg.dependencies, ...pkg.devDependencies })) {
  assert.ok(!name.startsWith("@replit/") && name !== "@neondatabase/serverless", `Platform-only dependency: ${name}`);
}
const files = ["vite.config.ts", "drizzle.config.ts", "client/index.html"];
function walk(directory) {
  for (const item of readdirSync(directory, { withFileTypes: true })) {
    const path = `${directory}/${item.name}`;
    if (item.isDirectory()) walk(path);
    else if (/\.(?:[cm]?js|tsx?|html|sh)$/.test(item.name)) files.push(path);
  }
}
for (const directory of ["client/src", "server", "shared", "scripts"]) walk(directory);
const docs = readFileSync("ENV_VARS.md", "utf8");
const assets = new Set();
for (const file of files) {
  const source = readFileSync(file, "utf8");
  if (!file.startsWith("scripts/")) {
    assert.ok(!/REPLIT_[A-Z_]+|process\.env\.REPL_ID|@replit\/|replit-dev-banner/.test(source), `Platform-only runtime code in ${file}`);
  }
  for (const match of source.matchAll(/process\.env\.([A-Z_][A-Z_0-9]*)/g)) {
    assert.ok(docs.includes(`\`${match[1]}\``), `Undocumented environment variable ${match[1]} in ${file}`);
  }
  for (const match of source.matchAll(/["'`]((?:attached_assets\/|@assets\/)[^"'`]+)["'`]/g)) {
    const path = match[1].replace(/^@assets\//, "attached_assets/").split("?")[0];
    assert.ok(existsSync(path), `Missing referenced asset ${path}`);
    execFileSync("git", ["ls-files", "--error-unmatch", path], { stdio: "pipe" });
    assets.add(path);
  }
}
assert.ok(!existsSync("main.py") && !existsSync("pyproject.toml"), "Unused Python placeholder remains");
console.log(`Deployment checks passed. ${assets.size} referenced attached asset(s) tracked.`);
