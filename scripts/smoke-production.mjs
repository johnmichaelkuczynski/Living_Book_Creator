import { spawn } from "node:child_process";
import { createServer } from "node:net";
import assert from "node:assert/strict";
import pg from "pg";

if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required for the production smoke check.");
const probe = createServer();
await new Promise(resolve => probe.listen(0, "127.0.0.1", resolve));
const port = probe.address().port;
await new Promise(resolve => probe.close(resolve));
// Deliberately do not forward optional credentials, platform variables, or worker settings.
const child = spawn(process.execPath, ["dist/index.js"], {
  env: {
    PATH: process.env.PATH, HOME: process.env.HOME,
    NODE_ENV: "production", DATABASE_URL: process.env.DATABASE_URL,
    PUBLIC_BASE_URL: "https://deployment-smoke.example", PORT: String(port),
    WORKERS_ENABLED: process.argv.includes("--with-workers") ? "true" : "false",
  },
  stdio: ["ignore", "pipe", "pipe"],
});
let output = "";
child.stdout.on("data", buffer => { output += buffer; });
child.stderr.on("data", buffer => { output += buffer; });
const base = `http://127.0.0.1:${port}`;
try {
  let ready = false;
  for (let attempt = 0; attempt < 100; attempt++) {
    if (child.exitCode !== null) throw new Error(`Production process exited (${child.exitCode}): ${output}`);
    try { ready = (await fetch(`${base}/api/health/live`)).ok; } catch {}
    if (ready) break;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  assert.ok(ready, `Production startup timed out: ${output}`);
  const page = await fetch(base);
  assert.equal(page.status, 200);
  const html = await page.text();
  assert.ok(html.includes('<div id="root"></div>'));
  assert.ok(!html.includes("replit-dev-banner"));
  const session = await fetch(`${base}/api/session`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
  assert.equal(session.status, 200);
  const identity = await session.json();
  assert.ok(identity.sessionToken);
  const cookie = await fetch(`${base}/api/super-functions/tractatus/workspace`, {
    headers: { "X-Forwarded-Proto": "https", Authorization: `Bearer ${identity.sessionToken}` },
  });
  assert.equal(cookie.status, 200);
  const attributes = cookie.headers.get("set-cookie") || "";
  assert.match(attributes, /;\s*Secure/i);
  assert.match(attributes, /;\s*HttpOnly/i);
  assert.match(attributes, /;\s*SameSite=Lax/i);
  const database = await fetch(`${base}/api/health/ready`);
  assert.equal(database.status, 200, "Read-only PostgreSQL readiness failed");
  if (process.argv.includes("--with-workers")) {
    const db = new pg.Pool({ connectionString: process.env.DATABASE_URL });
    try {
      let initialized = false;
      for (let attempt = 0; attempt < 100; attempt++) {
        const result = await db.query("SELECT to_regclass('super_jobs') AS super_jobs, to_regclass('big_doc_jobs') AS big_doc_jobs");
        initialized = !!(result.rows[0].super_jobs && result.rows[0].big_doc_jobs);
        if (initialized) break;
        await new Promise(resolve => setTimeout(resolve, 100));
      }
      assert.ok(initialized, `Worker database schemas did not initialize: ${output}`);
    } finally { await db.end(); }
  }
  assert.ok(!/ERR_MODULE_NOT_FOUND|Missing credentials|uncaught/i.test(output), output);
  console.log("Production start passed: no optional keys, static frontend, anonymous workspace, secure proxy cookies, PostgreSQL readiness.");
} finally {
  child.kill("SIGTERM");
  await new Promise(resolve => {
    if (child.exitCode !== null || child.signalCode !== null) return resolve();
    child.once("exit", resolve);
    setTimeout(() => { child.kill("SIGKILL"); resolve(); }, 3000).unref();
  });
}
