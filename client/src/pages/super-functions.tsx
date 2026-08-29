import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import {
  AlertCircle, ArrowLeft, CheckCircle2, ChevronRight, Clipboard,
  CloudUpload, Copy, Download, FileText, GitBranch, History, Loader2,
  Pause, Play, RefreshCw, RotateCcw, ShieldAlert, Square, X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";

type Source = {
  id: string;
  title: string;
  filename?: string;
  fileType?: string;
  mimeType?: string;
  fileSize?: number;
  wordCount?: number;
  createdAt?: string;
};
type Job = {
  id: string;
  documentId?: string;
  sourceId?: string;
  status: "queued" | "running" | "paused" | "completed" | "failed" | "cancelled" | string;
  phase?: string;
  progressCompleted?: number;
  progressTotal?: number;
  progressPercent?: number;
  currentItem?: string;
  error?: string;
  failureDetails?: string;
  createdAt?: string;
  updatedAt?: string;
};
type Statement = { number: string; text: string; sources?: string[] };
type Tree = { title: string; levels: { level: number; statements: Statement[] }[] };
type EventRecord = { timestamp?: string; createdAt?: string; type?: string; phase?: string; message?: string; details?: unknown };
type Audit = {
  coverage?: number;
  conflicts?: unknown[];
  gaps?: unknown[];
  repairedBranches?: number;
  driftWarnings?: unknown[];
  [key: string]: unknown;
};
type Detail = Job & {
  document?: Source;
  source?: Source;
  events?: EventRecord[];
  driftWarnings?: unknown[];
  result?: { tree?: Tree; audit?: Audit; driftWarnings?: unknown[] };
  auditRecord?: {
    pipeline_version?: string;
    source_hash?: string;
    root_hash?: string;
    drift?: { hasDrift?: boolean; missing?: Record<string, unknown[]> };
    invariants?: Record<string, unknown>;
    created_at?: string;
  };
};

const API_ROOT = "/api/super-functions/tractatus";
const FILE_LIMIT = 150 * 1024 * 1024;
const WORKSPACE_TOKEN_KEY = "superFunctionsWorkspaceToken";
let inMemoryWorkspaceToken: string | undefined;
let workspaceTokenPromise: Promise<string> | undefined;
const phases = ["extracting", "mapping", "synthesizing", "auditing", "finalizing", "completed"];
const phaseLabels: Record<string, string> = {
  queued: "Queued", extracting: "Extracting source", mapping: "Mapping propositions",
  synthesizing: "Building hierarchy", auditing: "Auditing fidelity",
  finalizing: "Finalizing result", paused: "Paused", cancelled: "Cancelled",
  failed: "Failed", completed: "Complete",
};

async function anonymousWorkspaceToken(): Promise<string> {
  if (inMemoryWorkspaceToken) return inMemoryWorkspaceToken;

  try {
    const stored = window.localStorage.getItem(WORKSPACE_TOKEN_KEY);
    if (stored && /^[a-f0-9]{64}$/i.test(stored)) {
      inMemoryWorkspaceToken = stored;
      return stored;
    }
  } catch {
    // Private browsing or storage policy: retain the token for this page lifetime.
  }

  if (!workspaceTokenPromise) workspaceTokenPromise = fetch(`${API_ROOT}/workspace`, {
    credentials: "include",
    headers: { Accept: "application/json" },
  }).then(async response => {
    const payload = await response.json().catch(() => ({}));
    const token = response.headers.get("X-Super-Workspace");
    if (!response.ok || !token || !/^[a-f0-9]{64}$/i.test(token)) {
      throw new Error(payload.error || "Could not initialize the anonymous workspace.");
    }
    inMemoryWorkspaceToken = token;
    try {
      window.localStorage.setItem(WORKSPACE_TOKEN_KEY, token);
    } catch {
      // The HttpOnly cookie remains the durable fallback when storage is unavailable.
    }
    return token;
  }).catch(error => {
    workspaceTokenPromise = undefined;
    throw error;
  });
  return workspaceTokenPromise;
}

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const token = await anonymousWorkspaceToken();
  const response = await fetch(`${API_ROOT}${path}`, {
    ...init,
    credentials: "include",
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init?.body && !(init.body instanceof FormData) ? { "Content-Type": "application/json" } : {}),
      ...(init?.headers || {}),
    },
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || payload.message || `Request failed (${response.status})`);
  return payload as T;
}

function formatBytes(bytes?: number) {
  if (!bytes) return "—";
  const units = ["B", "KB", "MB", "GB"];
  let value = bytes;
  let index = 0;
  while (value >= 1024 && index < units.length - 1) { value /= 1024; index++; }
  return `${value.toFixed(index ? 1 : 0)} ${units[index]}`;
}

function readable(value: unknown): string {
  if (typeof value === "string") return value;
  if (value == null) return "";
  if (typeof value === "object" && "message" in value && typeof (value as { message?: unknown }).message === "string") {
    return (value as { message: string }).message;
  }
  return JSON.stringify(value);
}

function sourceDto(value: Record<string, unknown>): Source {
  return {
    id: String(value.id || ""),
    title: String(value.title || value.filename || "Untitled source"),
    filename: typeof value.filename === "string" ? value.filename : undefined,
    fileType: String(value.fileType || value.mimeType || value.mime_type || "text"),
    mimeType: String(value.mimeType || value.mime_type || ""),
    fileSize: Number(value.fileSize || value.file_size || 0),
    wordCount: Number(value.wordCount || value.word_count || 0),
    createdAt: String(value.createdAt || value.created_at || ""),
  };
}

function formatTree(tree: Tree) {
  return [
    "SUPER TRACTATUS TREE", "====================", tree.title, "",
    ...tree.levels.slice().sort((a, b) => a.level - b.level).flatMap((level) => [
      `LEVEL ${level.level}`, "--------------------",
      ...level.statements.map((statement) => `${statement.number} ${statement.text}`), "",
    ]),
  ].join("\n");
}

export default function SuperFunctionsPage() {
  const { toast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [sources, setSources] = useState<Source[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [sourceMode, setSourceMode] = useState<"file" | "text">("file");
  const [file, setFile] = useState<File | null>(null);
  const [textTitle, setTextTitle] = useState("");
  const [text, setText] = useState("");
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [working, setWorking] = useState(false);
  const [level, setLevel] = useState(1);
  const [error, setError] = useState("");

  const selectJob = useCallback(async (id: string) => {
    try {
      const raw = await api<{
        job: Job;
        source?: Record<string, unknown>;
        audit?: Detail["auditRecord"];
        result?: { hierarchy?: { title?: string }; levels?: Tree["levels"]; tree?: Tree; audit?: Audit; driftWarnings?: unknown[] };
        events?: (EventRecord & { event_type?: string; created_at?: string; detail?: Record<string, unknown> })[];
      }>(`/jobs/${id}`);
      const rawResult = raw.result;
      const hierarchy = rawResult?.hierarchy;
      const next: Detail = {
        ...raw.job,
        source: raw.source ? sourceDto(raw.source) : undefined,
        events: (raw.events || []).map((event) => ({
          type: event.type || event.event_type,
          phase: event.phase || (typeof event.detail?.phase === "string" ? event.detail.phase : undefined),
          message: event.message || (typeof event.detail?.message === "string" ? event.detail.message : undefined) || event.event_type,
          timestamp: event.timestamp || event.createdAt || event.created_at,
          details: event.details || event.detail,
        })),
        result: rawResult ? {
          ...rawResult,
          tree: rawResult.tree || (rawResult.levels ? { title: hierarchy?.title || "Super Tractatus Tree", levels: rawResult.levels } : undefined),
        } : undefined,
        auditRecord: raw.audit,
      };
      setDetail(next);
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not open this run.");
    }
  }, []);

  const loadWorkspace = useCallback(async () => {
    const [sourceData, jobData] = await Promise.all([
      api<{ documents?: Source[]; sources?: Source[] }>("/sources"),
      api<{ jobs?: Job[] }>("/jobs"),
    ]);
    const nextSources = (sourceData.documents || sourceData.sources || []).map((source) => sourceDto(source as unknown as Record<string, unknown>));
    const nextJobs = jobData.jobs || [];
    setSources(nextSources);
    setJobs(nextJobs);
    const latest = [...nextJobs].sort((a, b) =>
      new Date(b.updatedAt || b.createdAt || 0).getTime() - new Date(a.updatedAt || a.createdAt || 0).getTime())[0];
    if (latest) await selectJob(latest.id);
  }, [selectJob]);

  useEffect(() => {
    loadWorkspace().catch((cause) => setError(cause instanceof Error ? cause.message : "Could not load the anonymous workspace."));
  }, [loadWorkspace]);

  useEffect(() => {
    if (!detail || !["queued", "running"].includes(detail.status)) return;
    const timer = window.setInterval(() => selectJob(detail.id), 2000);
    return () => window.clearInterval(timer);
  }, [detail, selectJob]);

  const acceptFile = (next?: File) => {
    if (!next) return;
    if (!/\.(pdf|docx|txt)$/i.test(next.name)) return setError("Choose a PDF, DOCX, or TXT file.");
    if (next.size > FILE_LIMIT) return setError("This file exceeds the 150 MB upload limit.");
    setFile(next);
    setError("");
  };

  const uploadFile = async () => {
    if (!file) return;
    setUploading(true);
    setUploadProgress(0);
    setError("");
    try {
      const workspaceToken = await anonymousWorkspaceToken();
      const result = await new Promise<{ document?: Source; source?: Source }>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("POST", `${API_ROOT}/sources`);
        xhr.setRequestHeader("Authorization", `Bearer ${workspaceToken}`);
        xhr.upload.onprogress = (event) => event.lengthComputable && setUploadProgress(Math.round(event.loaded / event.total * 100));
        xhr.onerror = () => reject(new Error("Upload interrupted. Check your connection and retry."));
        xhr.onload = () => {
          let payload: { document?: Source; source?: Source; error?: string; message?: string } = {};
          try { payload = JSON.parse(xhr.responseText || "{}"); } catch { /* handled below */ }
          if (xhr.status >= 200 && xhr.status < 300) resolve(payload);
          else reject(new Error(payload.error || payload.message || `Upload failed (${xhr.status})`));
        };
        const body = new FormData();
        body.append("file", file);
        xhr.send(body);
      });
      const rawSource = result.document || result.source;
      if (!rawSource) throw new Error("The server did not return the saved source.");
      const source = sourceDto(rawSource as unknown as Record<string, unknown>);
      setSources((current) => [source, ...current.filter((item) => item.id !== source.id)]);
      setFile(null);
      setUploadProgress(100);
      toast({ title: "Source saved", description: "It will remain available in the source library." });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const saveText = async () => {
    if (!text.trim()) return;
    setUploading(true);
    setError("");
    try {
      const body = new FormData();
      const title = `${(textTitle.trim() || "Pasted text").replace(/[^\w .()-]+/g, "").slice(0, 120) || "Pasted text"}.txt`;
      body.append("file", new File([text], title, { type: "text/plain" }));
      const result = await api<{ document?: Source; source?: Source }>("/sources", { method: "POST", body });
      const rawSource = result.document || result.source;
      if (!rawSource) throw new Error("The server did not return the saved source.");
      const source = sourceDto(rawSource as unknown as Record<string, unknown>);
      setSources((current) => [source, ...current.filter((item) => item.id !== source.id)]);
      setText("");
      setTextTitle("");
      toast({ title: "Text saved", description: "The pasted source is ready to run." });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save pasted text.");
    } finally {
      setUploading(false);
    }
  };

  const start = async (sourceId: string) => {
    setWorking(true);
    setError("");
    try {
      const result = await api<{ job: Job }>("/jobs", { method: "POST", body: JSON.stringify({ documentId: sourceId, sourceId }) });
      setJobs((current) => [result.job, ...current.filter((job) => job.id !== result.job.id)]);
      setLevel(1);
      await selectJob(result.job.id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not start the run.");
    } finally {
      setWorking(false);
    }
  };

  const act = async (action: "pause" | "resume" | "cancel" | "retry") => {
    if (!detail) return;
    setWorking(true);
    setError("");
    try {
      const result = await api<{ job?: Job }>(`/jobs/${detail.id}/${action}`, { method: "POST" });
      if (result.job && result.job.id !== detail.id) {
        setJobs((current) => [result.job!, ...current.filter((job) => job.id !== result.job!.id)]);
        await selectJob(result.job.id);
      } else {
        await selectJob(detail.id);
      }
      const labels = { pause: "Run pause requested", resume: "Run resumed", cancel: "Run cancelled", retry: "Run restarted" };
      toast({ title: labels[action] });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : `Could not ${action} this run.`);
    } finally {
      setWorking(false);
    }
  };

  const tree = detail?.result?.tree;
  const activeLevel = tree?.levels.find((item) => item.level === level);
  const progress = Math.max(0, Math.min(100, detail?.progressPercent ??
    (detail?.progressTotal ? (detail.progressCompleted || 0) / detail.progressTotal * 100 : 0)));
  const warnings = useMemo(() => [
    ...(detail?.driftWarnings || []),
    ...(detail?.result?.driftWarnings || []),
    ...(detail?.result?.audit?.driftWarnings || []),
    ...Object.entries(detail?.auditRecord?.drift?.missing || {}).flatMap(([kind, items]) =>
      items.map((item) => `${kind}: ${readable(item)}`)),
  ], [detail]);
  const sourceName = (job: Job) => {
    const id = job.documentId || job.sourceId;
    return sources.find((source) => source.id === id)?.title || `Source ${id || "unknown"}`;
  };
  const copy = async () => {
    if (!tree) return;
    await navigator.clipboard.writeText(formatTree(tree));
    toast({ title: "Tree copied" });
  };
  const download = () => {
    if (!tree) return;
    const url = URL.createObjectURL(new Blob([formatTree(tree)], { type: "text/plain;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${(tree.title || "super-tractatus-tree").replace(/\W+/g, "-").toLowerCase()}.txt`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="min-h-[100dvh] bg-slate-950 text-slate-100">
      <header className="border-b border-cyan-400/20 bg-slate-950/95">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 lg:px-8">
          <Link href="/" className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-cyan-300"><ArrowLeft className="h-4 w-4" /> Living Book Creator</Link>
          <span className="rounded-full border border-cyan-400/30 bg-cyan-400/5 px-3 py-1 text-[11px] font-semibold uppercase tracking-[.18em] text-cyan-300">Public · no login</span>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-5 py-9 lg:px-8">
        <section className="mb-8 grid gap-6 lg:grid-cols-[1fr_auto] lg:items-end">
          <div className="max-w-3xl">
            <p className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-[.25em] text-cyan-300"><GitBranch className="h-4 w-4" /> Super Functions</p>
            <h1 className="text-4xl font-black tracking-[-.04em] text-white md:text-6xl">Super Tractatus <span className="text-cyan-300">Tree</span></h1>
            <p className="mt-4 max-w-2xl leading-7 text-slate-400">A dedicated high-capacity workbench for turning long sources into six cumulative levels—with checkpoints, operational events, drift warnings, and a visible audit trail.</p>
          </div>
          <div className="rounded-xl border border-cyan-400/20 bg-cyan-400/5 px-5 py-4 text-right">
            <p className="text-2xl font-black text-cyan-300">150 MB</p><p className="text-xs uppercase tracking-wider text-slate-400">per PDF, DOCX, or TXT</p>
          </div>
        </section>

        {error && <div role="alert" className="mb-6 flex items-center gap-3 rounded-lg border border-rose-400/40 bg-rose-400/10 px-4 py-3 text-sm text-rose-200"><AlertCircle className="h-4 w-4 shrink-0" /><span>{error}</span><button className="ml-auto underline" onClick={() => setError("")}>Dismiss</button></div>}

        <section className="grid gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(300px,.65fr)]">
          <Card className="border-slate-700 bg-slate-900 text-slate-100">
            <CardHeader><CardTitle className="flex items-center gap-2"><CloudUpload className="h-5 w-5 text-cyan-300" /> Add a durable source</CardTitle></CardHeader>
            <CardContent>
              <div className="mb-5 grid grid-cols-2 rounded-lg bg-slate-950 p-1">
                {(["file", "text"] as const).map((mode) => <button key={mode} onClick={() => setSourceMode(mode)} className={`rounded-md px-3 py-2 text-sm font-semibold ${sourceMode === mode ? "bg-cyan-300 text-slate-950" : "text-slate-400 hover:text-white"}`}>{mode === "file" ? "Upload a file" : "Paste text (optional)"}</button>)}
              </div>
              {sourceMode === "file" ? <>
                <div role="button" tabIndex={0} onClick={() => fileRef.current?.click()} onKeyDown={(event) => event.key === "Enter" && fileRef.current?.click()} onDragOver={(event) => { event.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={(event) => { event.preventDefault(); setDragging(false); acceptFile(event.dataTransfer.files[0]); }} className={`cursor-pointer rounded-xl border-2 border-dashed p-8 text-center transition-colors ${dragging ? "border-cyan-300 bg-cyan-300/10" : "border-slate-600 bg-slate-950/60 hover:border-cyan-400"}`}>
                  <CloudUpload className="mx-auto mb-3 h-9 w-9 text-cyan-300" /><p className="font-semibold">{file?.name || "Drop your source here"}</p><p className="mt-2 text-sm text-slate-400">{file ? `${formatBytes(file.size)} · ready` : "PDF, DOCX, or TXT · maximum 150 MB"}</p>
                  <input ref={fileRef} type="file" accept=".pdf,.docx,.txt" className="hidden" onChange={(event) => acceptFile(event.target.files?.[0])} />
                </div>
                {file && <div className="mt-3 flex items-center justify-between rounded-lg bg-slate-800 px-3 py-2 text-sm"><span className="flex items-center gap-2"><FileText className="h-4 w-4 text-cyan-300" />{formatBytes(file.size)}</span><button aria-label="Remove file" onClick={() => setFile(null)}><X className="h-4 w-4" /></button></div>}
                {uploading && <div className="mt-4"><div className="mb-2 flex justify-between text-xs text-slate-400"><span>Uploading</span><span>{uploadProgress}%</span></div><Progress value={uploadProgress} className="h-2 bg-slate-800" /></div>}
                <Button onClick={uploadFile} disabled={!file || uploading} className="mt-4 w-full bg-cyan-300 text-slate-950 hover:bg-cyan-200">{uploading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CloudUpload className="mr-2 h-4 w-4" />}Save source</Button>
              </> : <>
                <Input value={textTitle} onChange={(event) => setTextTitle(event.target.value)} placeholder="Source title (optional)" className="mb-3 border-slate-700 bg-slate-950 text-white" />
                <Textarea value={text} onChange={(event) => setText(event.target.value)} placeholder="Paste source text…" className="min-h-56 border-slate-700 bg-slate-950 text-base leading-7 text-white" />
                <div className="mt-2 text-right text-xs text-slate-500">{text.length.toLocaleString()} characters</div>
                <Button onClick={saveText} disabled={!text.trim() || uploading} className="mt-4 w-full bg-cyan-300 text-slate-950 hover:bg-cyan-200">{uploading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Clipboard className="mr-2 h-4 w-4" />}Save pasted text</Button>
              </>}
            </CardContent>
          </Card>

          <Card className="border-slate-700 bg-slate-900 text-slate-100">
            <CardHeader className="flex flex-row items-center justify-between"><CardTitle className="text-lg">Source library</CardTitle><span className="rounded-full bg-slate-800 px-2 py-1 text-xs text-cyan-300">{sources.length}</span></CardHeader>
            <CardContent className="max-h-[430px] space-y-2 overflow-y-auto">
              {!sources.length ? <p className="rounded-lg border border-dashed border-slate-700 p-5 text-center text-sm text-slate-500">Saved sources will appear here.</p> : sources.map((source) => <div key={source.id} className="rounded-lg border border-slate-700 bg-slate-950/60 p-3"><div className="flex items-start gap-3"><FileText className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" /><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{source.title}</p><p className="mt-1 text-xs text-slate-500">{(source.fileType || "text").toUpperCase()} · {formatBytes(source.fileSize)}{source.wordCount ? ` · ${source.wordCount.toLocaleString()} words` : ""}</p></div><Button size="sm" onClick={() => start(source.id)} disabled={working} className="bg-cyan-300 text-slate-950 hover:bg-cyan-200"><Play className="mr-1 h-3 w-3" />Start</Button></div></div>)}
            </CardContent>
          </Card>
        </section>

        <section className="mt-6 grid gap-6 lg:grid-cols-[minmax(240px,.55fr)_minmax(0,1.45fr)]">
          <Card className="border-slate-700 bg-slate-900 text-slate-100">
            <CardHeader className="flex flex-row items-center justify-between"><CardTitle className="flex items-center gap-2 text-lg"><History className="h-5 w-5 text-cyan-300" />Runs</CardTitle><button aria-label="Refresh lists" onClick={() => loadWorkspace().catch((cause) => setError(cause instanceof Error ? cause.message : "Refresh failed."))}><RefreshCw className="h-4 w-4 text-slate-400 hover:text-cyan-300" /></button></CardHeader>
            <CardContent className="max-h-[650px] space-y-2 overflow-y-auto">
              {!jobs.length ? <p className="text-sm text-slate-500">No runs yet.</p> : jobs.map((job) => <button key={job.id} onClick={() => selectJob(job.id)} className={`flex w-full items-center gap-3 rounded-lg border p-3 text-left ${detail?.id === job.id ? "border-cyan-300 bg-cyan-300/10" : "border-slate-700 bg-slate-950/60 hover:border-slate-500"}`}><span className={`h-2.5 w-2.5 rounded-full ${job.status === "completed" ? "bg-emerald-400" : job.status === "failed" ? "bg-rose-400" : job.status === "paused" ? "bg-amber-300" : job.status === "cancelled" ? "bg-slate-500" : "bg-cyan-300"}`} /><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{sourceName(job)}</p><p className="mt-1 text-xs capitalize text-slate-500">{job.status} · {phaseLabels[job.phase || ""] || job.phase || "waiting"}</p></div><ChevronRight className="h-4 w-4 text-slate-600" /></button>)}
            </CardContent>
          </Card>

          <Card className="min-h-[620px] border-slate-700 bg-slate-900 text-slate-100">
            <CardHeader className="flex flex-row items-center justify-between border-b border-slate-700">
              <CardTitle className="flex items-center gap-2"><GitBranch className="h-5 w-5 text-cyan-300" />Run detail</CardTitle>
              {detail && <div className="flex flex-wrap justify-end gap-2">
                {["queued", "running"].includes(detail.status) && <Button size="sm" variant="outline" onClick={() => act("pause")} disabled={working} className="border-slate-600 bg-transparent"><Pause className="mr-1 h-3.5 w-3.5" />Pause</Button>}
                {detail.status === "paused" && <Button size="sm" onClick={() => act("resume")} disabled={working} className="bg-cyan-300 text-slate-950"><Play className="mr-1 h-3.5 w-3.5" />Resume</Button>}
                {["queued", "running", "paused"].includes(detail.status) && <Button size="sm" variant="outline" onClick={() => act("cancel")} disabled={working} className="border-rose-400/50 bg-transparent text-rose-300"><Square className="mr-1 h-3.5 w-3.5" />Cancel</Button>}
                {["failed", "cancelled"].includes(detail.status) && <Button size="sm" variant="outline" onClick={() => act("retry")} disabled={working} className="border-slate-600 bg-transparent"><RotateCcw className="mr-1 h-3.5 w-3.5" />Retry</Button>}
              </div>}
            </CardHeader>
            <CardContent className="p-5">
              {!detail ? <div className="flex min-h-[500px] flex-col items-center justify-center text-center text-slate-500"><GitBranch className="mb-4 h-9 w-9 text-slate-700" /><p>Select a run or start a source.</p></div> : <>
                <div className="mb-5 flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-2xl font-bold text-white">{detail.document?.title || detail.source?.title || sourceName(detail)}</h2><p className="mt-1 text-xs uppercase tracking-[.18em] text-slate-500">{detail.status}</p></div><span className="rounded-full border border-cyan-400/30 bg-cyan-400/10 px-3 py-1 text-xs font-semibold text-cyan-300">{phaseLabels[detail.phase || detail.status] || detail.phase || detail.status}</span></div>
                <div className="mb-5 rounded-lg border border-slate-700 bg-slate-950/70 p-4"><div className="mb-2 flex justify-between gap-4 text-sm"><span className="truncate text-slate-300">{detail.currentItem || (detail.status === "paused" ? "Checkpoint saved" : "Waiting for the next item…")}</span><span className="font-mono text-cyan-300">{Math.round(progress)}%</span></div><Progress value={progress} className="h-2 bg-slate-800" /><div className="mt-3 grid grid-cols-6 gap-1 text-center text-[9px] uppercase tracking-wide text-slate-600">{phases.map((phase) => <span key={phase} className={detail.phase === phase ? "font-bold text-cyan-300" : ""}>{phase.slice(0, 5)}</span>)}</div>{detail.progressTotal !== undefined && <p className="mt-2 text-xs text-slate-500">{detail.progressCompleted || 0} of {detail.progressTotal} items</p>}</div>

                {(detail.status === "failed" || detail.error || detail.failureDetails) && <div role="alert" className="mb-5 rounded-lg border border-rose-400/40 bg-rose-400/10 p-4"><p className="mb-1 flex items-center gap-2 font-semibold text-rose-200"><AlertCircle className="h-4 w-4" />Failure details</p><p className="whitespace-pre-wrap text-sm text-rose-200/80">{detail.failureDetails || detail.error || "The run did not finish."}</p></div>}
                {warnings.length > 0 && <div className="mb-5 rounded-lg border border-amber-300/40 bg-amber-300/10 p-4"><p className="mb-2 flex items-center gap-2 font-semibold text-amber-200"><ShieldAlert className="h-4 w-4" />Drift warnings ({warnings.length})</p><ul className="space-y-1 text-sm text-amber-100/80">{warnings.map((warning, index) => <li key={index}>• {readable(warning)}</li>)}</ul></div>}

                {tree ? <>
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div className="flex gap-2"><Button size="sm" variant="outline" onClick={copy} className="border-slate-600 bg-transparent"><Copy className="mr-1 h-3.5 w-3.5" />Copy all</Button><Button size="sm" variant="outline" onClick={download} className="border-slate-600 bg-transparent"><Download className="mr-1 h-3.5 w-3.5" />Download TXT</Button></div><span className="text-xs text-slate-500">{tree.levels.reduce((sum, item) => sum + item.statements.length, 0)} propositions</span></div>
                  <div className="mb-4 grid grid-cols-6 gap-1">{[1, 2, 3, 4, 5, 6].map((number) => { const item = tree.levels.find((entry) => entry.level === number); return <button key={number} onClick={() => setLevel(number)} className={`rounded-md px-2 py-2 text-xs font-bold ${level === number ? "bg-cyan-300 text-slate-950" : "bg-slate-800 text-slate-400 hover:text-white"}`}>L{number}<span className="ml-1 opacity-60">({item?.statements.length || 0})</span></button>; })}</div>
                  <div className="max-h-[450px] overflow-y-auto pr-2">{activeLevel?.statements.length ? activeLevel.statements.map((statement) => <article key={statement.number} className="grid grid-cols-[auto_1fr] gap-4 border-b border-slate-800 py-4"><span className="font-mono text-sm font-bold text-cyan-300">{statement.number}</span><div><p className="text-[16px] leading-7 text-slate-200">{statement.text}</p>{statement.sources?.length ? <p className="mt-2 text-[11px] uppercase tracking-wider text-slate-600">{statement.sources.length} source passage{statement.sources.length === 1 ? "" : "s"}</p> : null}</div></article>) : <p className="rounded-lg border border-dashed border-slate-700 p-7 text-center text-sm text-slate-500">No propositions reported at cumulative level {level}.</p>}</div>
                </> : !["failed", "cancelled"].includes(detail.status) && <div className="rounded-lg border border-dashed border-slate-700 p-7 text-center text-sm text-slate-500">{["running", "queued"].includes(detail.status) && <Loader2 className="mx-auto mb-3 h-5 w-5 animate-spin text-cyan-300" />}The six-level tree will appear here when available.</div>}

                {(detail.result?.audit || detail.auditRecord) && <div className="mt-5 rounded-lg border border-emerald-400/20 bg-emerald-400/5 p-4"><p className="mb-3 flex items-center gap-2 font-semibold text-emerald-300"><CheckCircle2 className="h-4 w-4" />Audit</p>{detail.auditRecord ? <><div className="grid gap-3 sm:grid-cols-3"><div><p className="truncate font-mono text-sm" title={detail.auditRecord.source_hash}>{detail.auditRecord.source_hash || "—"}</p><p className="text-xs text-slate-500">source hash</p></div><div><p className="truncate font-mono text-sm" title={detail.auditRecord.root_hash}>{detail.auditRecord.root_hash || "—"}</p><p className="text-xs text-slate-500">root hash</p></div><div><p className="font-mono text-sm">{detail.auditRecord.pipeline_version || "—"}</p><p className="text-xs text-slate-500">pipeline</p></div></div><div className="mt-3 flex flex-wrap gap-2">{Object.entries(detail.auditRecord.invariants || {}).map(([name, passed]) => <span key={name} className={`rounded-full px-2 py-1 text-[11px] ${passed ? "bg-emerald-400/10 text-emerald-300" : "bg-rose-400/10 text-rose-300"}`}>{name}: {String(passed)}</span>)}</div></> : <div className="grid gap-3 sm:grid-cols-4"><div><p className="font-mono text-xl">{detail.result?.audit?.coverage ?? "—"}{detail.result?.audit?.coverage !== undefined ? "%" : ""}</p><p className="text-xs text-slate-500">coverage</p></div><div><p className="font-mono text-xl">{detail.result?.audit?.conflicts?.length ?? "—"}</p><p className="text-xs text-slate-500">conflicts</p></div><div><p className="font-mono text-xl">{detail.result?.audit?.gaps?.length ?? "—"}</p><p className="text-xs text-slate-500">gaps</p></div><div><p className="font-mono text-xl">{detail.result?.audit?.repairedBranches ?? "—"}</p><p className="text-xs text-slate-500">repairs</p></div></div>}</div>}
                <div className="mt-5"><p className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-400">Event log</p>{detail.events?.length ? <ol className="max-h-52 space-y-2 overflow-y-auto border-l border-slate-700 pl-4">{detail.events.map((event, index) => <li key={`${event.timestamp || event.createdAt || ""}-${index}`} className="text-sm"><div className="flex flex-wrap items-baseline gap-2"><span className="font-semibold text-slate-300">{event.message || event.type || event.phase || "Run event"}</span>{(event.timestamp || event.createdAt) && <time className="text-[11px] text-slate-600">{new Date(event.timestamp || event.createdAt || "").toLocaleString()}</time>}</div>{event.details != null && <p className="mt-1 whitespace-pre-wrap text-xs text-slate-500">{readable(event.details)}</p>}</li>)}</ol> : <p className="text-sm text-slate-600">No events reported yet.</p>}</div>
              </>}
            </CardContent>
          </Card>
        </section>
      </div>
    </main>
  );
}