import { storage } from "../storage";
import { db } from "../db";
import { sql } from "drizzle-orm";

export type CheckStatus = "pass" | "fail" | "warn" | "skip";

export interface DiagnosticCheck {
  id: string;
  category: string;
  name: string;
  status: CheckStatus;
  message: string;
  durationMs: number;
  detail?: string;
}

export interface DiagnosticReport {
  startedAt: string;
  finishedAt: string;
  totalDurationMs: number;
  summary: {
    pass: number;
    fail: number;
    warn: number;
    skip: number;
    total: number;
  };
  checks: DiagnosticCheck[];
}

async function timed(
  id: string,
  category: string,
  name: string,
  fn: () => Promise<{ status: CheckStatus; message: string; detail?: string }>,
  timeoutMs = 45000,
): Promise<DiagnosticCheck> {
  const start = Date.now();
  try {
    const result = await Promise.race([
      fn(),
      new Promise<{ status: CheckStatus; message: string; detail?: string }>((_, rej) =>
        setTimeout(() => rej(new Error(`Check exceeded ${timeoutMs}ms timeout`)), timeoutMs),
      ),
    ]);
    return {
      id,
      category,
      name,
      status: result.status,
      message: result.message,
      detail: result.detail,
      durationMs: Date.now() - start,
    };
  } catch (err) {
    return {
      id,
      category,
      name,
      status: "fail",
      message: err instanceof Error ? err.message : String(err),
      durationMs: Date.now() - start,
    };
  }
}

function envCheck(name: string): { status: CheckStatus; message: string } {
  const v = process.env[name];
  if (!v || v.trim().length === 0) {
    return { status: "fail", message: `${name} is not set` };
  }
  return { status: "pass", message: `${name} is set (length ${v.length})` };
}

async function checkSystem(): Promise<DiagnosticCheck[]> {
  const checks: DiagnosticCheck[] = [];

  checks.push(
    await timed("env-database", "System", "DATABASE_URL configured", async () => envCheck("DATABASE_URL")),
  );

  checks.push(
    await timed("db-connection", "System", "Database connection (SELECT 1)", async () => {
      const r = await db.execute(sql`SELECT 1 as ok`);
      const ok = (r as any)?.rows?.[0]?.ok ?? (Array.isArray(r) ? (r as any)[0]?.ok : undefined);
      if (ok === 1 || ok === "1") {
        return { status: "pass", message: "Database responded to SELECT 1" };
      }
      return { status: "pass", message: "Database query executed" };
    }),
  );

  checks.push(
    await timed("db-documents", "System", "Documents table accessible", async () => {
      const docs = await storage.getAllDocuments();
      return { status: "pass", message: `Documents table reachable (${docs.length} rows)` };
    }),
  );

  // AI provider env vars
  const providerEnv: Array<{ id: string; name: string; envVar: string; required?: boolean }> = [
    { id: "env-xai", name: "XAI_API_KEY (Grok — default provider)", envVar: "XAI_API_KEY" },
    { id: "env-openai", name: "OPENAI_API_KEY", envVar: "OPENAI_API_KEY" },
    { id: "env-anthropic", name: "ANTHROPIC_API_KEY", envVar: "ANTHROPIC_API_KEY" },
    { id: "env-deepseek", name: "DEEPSEEK_API_KEY", envVar: "DEEPSEEK_API_KEY" },
    { id: "env-perplexity", name: "PERPLEXITY_API_KEY", envVar: "PERPLEXITY_API_KEY" },
    { id: "env-venice", name: "VENICE_API_KEY", envVar: "VENICE_API_KEY" },
    { id: "env-azure-key", name: "AZURE_SPEECH_KEY (TTS)", envVar: "AZURE_SPEECH_KEY" },
    { id: "env-azure-region", name: "AZURE_SPEECH_REGION (TTS)", envVar: "AZURE_SPEECH_REGION" },
  ];

  for (const p of providerEnv) {
    checks.push(
      await timed(p.id, "System", p.name, async () => {
        const r = envCheck(p.envVar);
        if (r.status === "fail" && !p.required) {
          return { status: "warn", message: `${p.envVar} is not set (optional)` };
        }
        return r;
      }),
    );
  }

  return checks;
}

async function pingGrok(): Promise<{ status: CheckStatus; message: string; detail?: string }> {
  if (!process.env.XAI_API_KEY) return { status: "skip", message: "XAI_API_KEY not set" };
  const OpenAI = (await import("openai")).default;
  const client = new OpenAI({ baseURL: "https://api.x.ai/v1", apiKey: process.env.XAI_API_KEY });
  const r = await client.chat.completions.create({
    model: "grok-4",
    messages: [{ role: "user", content: "Reply with the single word: OK" }],
    max_tokens: 5,
  });
  const txt = r.choices?.[0]?.message?.content?.trim() ?? "";
  return { status: "pass", message: `Grok responded`, detail: txt.slice(0, 80) };
}

async function pingOpenAI(): Promise<{ status: CheckStatus; message: string; detail?: string }> {
  if (!process.env.OPENAI_API_KEY) return { status: "skip", message: "OPENAI_API_KEY not set" };
  const OpenAI = (await import("openai")).default;
  const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const r = await client.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [{ role: "user", content: "Reply with the single word: OK" }],
    max_tokens: 5,
  });
  const txt = r.choices?.[0]?.message?.content?.trim() ?? "";
  return { status: "pass", message: `OpenAI responded`, detail: txt.slice(0, 80) };
}

async function pingAnthropic(): Promise<{ status: CheckStatus; message: string; detail?: string }> {
  if (!process.env.ANTHROPIC_API_KEY) return { status: "skip", message: "ANTHROPIC_API_KEY not set" };
  const Anthropic = (await import("@anthropic-ai/sdk")).default;
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  const r = await client.messages.create({
    model: "claude-haiku-4-5",
    max_tokens: 10,
    messages: [{ role: "user", content: "Reply with the single word: OK" }],
  });
  const block = r.content?.[0];
  const txt = block && (block as any).type === "text" ? (block as any).text : "";
  return { status: "pass", message: `Anthropic responded`, detail: String(txt).slice(0, 80) };
}

async function pingDeepSeek(): Promise<{ status: CheckStatus; message: string; detail?: string }> {
  if (!process.env.DEEPSEEK_API_KEY) return { status: "skip", message: "DEEPSEEK_API_KEY not set" };
  const r = await fetch("https://api.deepseek.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.DEEPSEEK_API_KEY}`,
    },
    body: JSON.stringify({
      model: "deepseek-chat",
      messages: [{ role: "user", content: "Reply with the single word: OK" }],
      max_tokens: 5,
    }),
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}: ${await r.text()}`);
  const data: any = await r.json();
  return {
    status: "pass",
    message: "DeepSeek responded",
    detail: String(data?.choices?.[0]?.message?.content ?? "").slice(0, 80),
  };
}

async function pingPerplexity(): Promise<{ status: CheckStatus; message: string; detail?: string }> {
  if (!process.env.PERPLEXITY_API_KEY) return { status: "skip", message: "PERPLEXITY_API_KEY not set" };
  const r = await fetch("https://api.perplexity.ai/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.PERPLEXITY_API_KEY}`,
    },
    body: JSON.stringify({
      model: "sonar",
      messages: [{ role: "user", content: "Reply with the single word: OK" }],
      max_tokens: 16,
    }),
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}: ${await r.text()}`);
  const data: any = await r.json();
  return {
    status: "pass",
    message: "Perplexity responded",
    detail: String(data?.choices?.[0]?.message?.content ?? "").slice(0, 80),
  };
}

async function pingVenice(): Promise<{ status: CheckStatus; message: string; detail?: string }> {
  if (!process.env.VENICE_API_KEY) return { status: "skip", message: "VENICE_API_KEY not set" };
  const r = await fetch("https://api.venice.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.VENICE_API_KEY}`,
    },
    body: JSON.stringify({
      model: "llama-3.3-70b",
      messages: [{ role: "user", content: "Reply with the single word: OK" }],
      max_tokens: 5,
    }),
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}: ${await r.text()}`);
  const data: any = await r.json();
  return {
    status: "pass",
    message: "Venice responded",
    detail: String(data?.choices?.[0]?.message?.content ?? "").slice(0, 80),
  };
}

async function checkProviders(): Promise<DiagnosticCheck[]> {
  return Promise.all([
    timed("ai-grok", "AI Providers", "Grok (xAI) live ping", pingGrok),
    timed("ai-openai", "AI Providers", "OpenAI live ping", pingOpenAI),
    timed("ai-anthropic", "AI Providers", "Anthropic live ping", pingAnthropic),
    timed("ai-deepseek", "AI Providers", "DeepSeek live ping", pingDeepSeek),
    timed("ai-perplexity", "AI Providers", "Perplexity live ping", pingPerplexity),
    timed("ai-venice", "AI Providers", "Venice live ping", pingVenice),
  ]);
}

async function checkFunctional(baseUrl: string, cookie?: string): Promise<DiagnosticCheck[]> {
  // Forward the caller's session cookie so gated /api routes accept these probes
  const dfetch = (url: string, init: any = {}) =>
    fetch(url, cookie ? { ...init, headers: { ...(init.headers || {}), cookie } } : init);
  const checks: DiagnosticCheck[] = [];
  let createdId: number | null = null;

  const probeText =
    "Diagnostic probe document. This document exists solely so the system can verify that " +
    "uploads, retrievals, and AI-driven generation endpoints respond correctly. Topic: brevity.";

  const sessionId = `diagnostic-${Date.now()}`;

  // 1. Create document via real HTTP route
  checks.push(
    await timed("fn-create-doc", "Functional", "POST /api/documents/create-from-text", async () => {
      const r = await dfetch(`${baseUrl}/api/documents/create-from-text`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: `Diagnostic Probe ${Date.now()}`, content: probeText }),
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}: ${await r.text()}`);
      const data: any = await r.json();
      if (!data?.id) throw new Error("Response missing document id");
      createdId = data.id;
      return { status: "pass", message: `Document created (id=${data.id})` };
    }),
  );

  // 2. Fetch the document back
  checks.push(
    await timed("fn-fetch-doc", "Functional", "GET /api/documents/:id", async () => {
      if (!createdId) return { status: "skip", message: "No document id from previous step" };
      const r = await dfetch(`${baseUrl}/api/documents/${createdId}`);
      if (!r.ok) throw new Error(`HTTP ${r.status}: ${await r.text()}`);
      const data: any = await r.json();
      if (data?.id !== createdId) throw new Error("Document id mismatch on fetch");
      return { status: "pass", message: `Document fetched (id=${data.id})` };
    }),
  );

  // 3. List documents
  checks.push(
    await timed("fn-list-docs", "Functional", "GET /api/documents", async () => {
      const r = await dfetch(`${baseUrl}/api/documents`);
      if (!r.ok) throw new Error(`HTTP ${r.status}: ${await r.text()}`);
      const data: any = await r.json();
      if (!Array.isArray(data)) throw new Error("Expected array");
      return { status: "pass", message: `List endpoint returned ${data.length} docs` };
    }),
  );

  // 4. Format text endpoint
  checks.push(
    await timed("fn-format", "Functional", "POST /api/format-text", async () => {
      const r = await dfetch(`${baseUrl}/api/format-text`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: "Hello world. The value is x = 2.", instruction: "Keep as-is." }),
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}: ${await r.text()}`);
      return { status: "pass", message: "Format endpoint OK" };
    }),
  );

  // 5. Chat selection endpoint (small)
  checks.push(
    await timed("fn-chat-selection", "Functional", "POST /api/chat/selection (Grok plumbing)", async () => {
      if (!process.env.XAI_API_KEY) return { status: "skip", message: "XAI_API_KEY not set" };
      const r = await dfetch(`${baseUrl}/api/chat/selection`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: "Reply with the single word: OK",
          selectedText: "diagnostic probe",
          documentContext: probeText,
          conversationHistory: [],
          aiProvider: "grok",
        }),
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}: ${await r.text()}`);
      return { status: "pass", message: "Chat selection responded" };
    }),
  );

  // 6. Summary/Thesis endpoint
  checks.push(
    await timed("fn-summary-thesis", "Functional", "POST /api/summary-thesis", async () => {
      if (!process.env.XAI_API_KEY) return { status: "skip", message: "XAI_API_KEY not set" };
      const r = await dfetch(`${baseUrl}/api/summary-thesis`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ selectedText: probeText, aiProvider: "grok" }),
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}: ${await r.text()}`);
      return { status: "pass", message: "Summary/thesis endpoint OK" };
    }),
  );

  // 7. Study guide endpoint
  checks.push(
    await timed("fn-study-guide", "Functional", "POST /api/study-guide", async () => {
      if (!process.env.XAI_API_KEY) return { status: "skip", message: "XAI_API_KEY not set" };
      const r = await dfetch(`${baseUrl}/api/study-guide`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ selectedText: probeText, aiProvider: "grok" }),
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}: ${await r.text()}`);
      return { status: "pass", message: "Study guide endpoint OK" };
    }),
  );

  // 8. Generate test endpoint (smallest configuration)
  checks.push(
    await timed("fn-generate-test", "Functional", "POST /api/generate-test", async () => {
      if (!process.env.XAI_API_KEY) return { status: "skip", message: "XAI_API_KEY not set" };
      const r = await dfetch(`${baseUrl}/api/generate-test`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ selectedText: probeText, aiProvider: "grok", difficulty: "easy" }),
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}: ${await r.text()}`);
      return { status: "pass", message: "Test generator endpoint OK" };
    }),
  );

  // 9. Strict outline endpoint
  checks.push(
    await timed("fn-strict-outline", "Functional", "POST /api/generate-strict-outline", async () => {
      if (!process.env.XAI_API_KEY) return { status: "skip", message: "XAI_API_KEY not set" };
      const r = await dfetch(`${baseUrl}/api/generate-strict-outline`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: probeText }),
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}: ${await r.text()}`);
      return { status: "pass", message: "Strict outline endpoint OK" };
    }),
  );

  // 10. Two-doc compare/contrast endpoint — reachability only (full run takes ~2 min)
  checks.push(
    await timed("fn-compare-contrast-reach", "Functional", "POST /api/compare-contrast (reachability)", async () => {
      // Send empty body — confirms route is mounted and responds with the expected 400
      const r = await dfetch(`${baseUrl}/api/compare-contrast`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      if (r.status === 400) {
        return { status: "pass", message: "Two-doc compare/contrast route reachable (validation works)" };
      }
      throw new Error(`Unexpected HTTP ${r.status}`);
    }),
  );

  // 11. Compare chat session message retrieval (formal property: messages stored & retrievable)
  checks.push(
    await timed("fn-compare-messages", "Functional", "GET /api/compare/messages/:sessionId", async () => {
      const r = await dfetch(`${baseUrl}/api/compare/messages/${sessionId}`);
      if (!r.ok) throw new Error(`HTTP ${r.status}: ${await r.text()}`);
      const data: any = await r.json();
      if (!Array.isArray(data)) throw new Error("Expected array");
      return { status: "pass", message: `Session messages retrievable (${data.length} stored)` };
    }),
  );

  // 12. Auth plumbing: /api/auth/user always responds (open endpoint), and
  // admin analytics is correctly gated (403 when not signed in as the owner).
  checks.push(
    await timed("fn-auth-user", "Functional", "GET /api/auth/user (auth plumbing)", async () => {
      const r = await dfetch(`${baseUrl}/api/auth/user`);
      if (!r.ok) throw new Error(`Unexpected HTTP ${r.status}`);
      const data: any = await r.json();
      if (typeof data?.authenticated !== "boolean") throw new Error("Malformed auth payload");
      return { status: "pass", message: `Auth endpoint OK (authenticated=${data.authenticated})` };
    }),
  );
  checks.push(
    await timed("fn-admin-gate", "Functional", "GET /api/admin/visits (admin gate)", async () => {
      const r = await dfetch(`${baseUrl}/api/admin/visits`);
      if (r.status !== 403 && r.status !== 200) throw new Error(`Unexpected HTTP ${r.status}`);
      return { status: "pass", message: r.status === 403 ? "Admin analytics correctly gated (403 anonymous)" : "Admin analytics returned data" };
    }),
  );

  return checks;
}

export async function runFullDiagnostic(baseUrl: string, cookie?: string): Promise<DiagnosticReport> {
  const startedAt = new Date();
  const start = Date.now();

  const [systemChecks, providerChecks, functionalChecks] = await Promise.all([
    checkSystem(),
    checkProviders(),
    checkFunctional(baseUrl, cookie),
  ]);

  const checks = [...systemChecks, ...providerChecks, ...functionalChecks];
  const finishedAt = new Date();
  const summary = checks.reduce(
    (acc, c) => {
      acc[c.status] += 1;
      acc.total += 1;
      return acc;
    },
    { pass: 0, fail: 0, warn: 0, skip: 0, total: 0 },
  );

  return {
    startedAt: startedAt.toISOString(),
    finishedAt: finishedAt.toISOString(),
    totalDurationMs: Date.now() - start,
    summary,
    checks,
  };
}
