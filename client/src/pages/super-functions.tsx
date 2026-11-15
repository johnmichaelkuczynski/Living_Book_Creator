import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import ZhiBrandLink from "@/components/ZhiBrandLink";
import {
  AlertCircle, CheckCircle2, ChevronRight, Clipboard,
  CloudUpload, Copy, Download, FileText, GitBranch, History, Loader2,
  Info, Pause, Play, RefreshCw, RotateCcw, Settings, ShieldAlert, Square, Trash2,
  FileEdit, User, Users, Volume2, Wand2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import {
  activeSuperSourceId,
  clearSharedDocumentSelection,
  mirrorSuperFileToSmall,
  mirrorSuperTextToSmall,
  rememberSuperSource,
} from "@/lib/cross-document";

type Source = {
  id: string;
  title: string;
  filename?: string;
  fileType?: string;
  mimeType?: string;
  fileSize?: number;
  wordCount?: number;
  pageCount?: number;
  pageCountIsEstimate?: boolean;
  createdAt?: string;
};
type RewriteStyleSample = {
  id: string;
  filename: string;
  mimeType?: string;
  fileSize?: number;
  canonicalHash: string;
  version: string;
  createdAt?: string;
};
type Chunk = {
  id: string;
  ordinal: number;
  wordCount: number;
  startOffset: number;
  endOffset: number;
  preview: string;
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
  selectedChunkIds?: string[];
  selectedChunkCount?: number;
  selectedWordCount?: number;
  totalChunkCount?: number;
  totalWordCount?: number;
  completedSectionCount?: number;
  functionType?: "tractatus" | "study-guide" | "podcast" | "rewrite" | "positions";
  functionOptions?: {
    mode?: PodcastMode;
    customInstructions?: string;
    conciseRewrite?: boolean;
    compressionFactor?: number;
    pageCount?: number;
    pageCountIsEstimate?: boolean;
    targetPages?: number;
  };
  contentSource?: { id: string; filename: string; canonicalHash?: string; chunks?: { ordinal: number; contentHash: string }[] } | null;
};
type PodcastMode = "normal-single" | "normal-dialogue" | "custom-single" | "custom-dialogue";
type Statement = { number: string; text: string; sources?: string[] };
type Tree = {
  title: string;
  levels: { level: number; statements: Statement[] }[];
  resultStatus?: "partial" | "final";
  completedSectionCount?: number;
};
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
  result?: {
    tree?: Tree;
    audit?: Audit;
    driftWarnings?: unknown[];
    result_status?: "partial" | "final";
    completed_section_count?: number;
  };
  studyGuide?: {
    guide?: Record<string, unknown>;
    formattedText?: string;
    pipelineVersion?: string;
    resultStatus?: "partial" | "final";
    completedSectionCount?: number;
  };
  podcast?: {
    formattedScript?: string;
    pipelineVersion?: string;
    resultStatus?: "partial" | "final";
    completedSectionCount?: number;
    segments?: { ordinal: number; sourceWordCount: number; audioSize: number; audioHash: string; audioUrl: string; createdAt?: string }[];
  };
  rewrite?: {
    formattedText?: string;
    pipelineVersion?: string;
    resultStatus?: "partial" | "final";
    completedSectionCount?: number;
    sections?: { ordinal: number; sourceChunkId: string; text: string }[];
  };
  positions?: {
    formattedText?: string;
    pipelineVersion?: string;
    resultStatus?: "partial" | "final";
    completedSectionCount?: number;
    sections?: { ordinal: number; sourceChunkId: string; text: string }[];
  };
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
const SECTION_PAGE_SIZE = 120;
const WORKSPACE_TOKEN_KEY = "superFunctionsWorkspaceToken";
let inMemoryWorkspaceToken: string | undefined;
let workspaceTokenPromise: Promise<string> | undefined;
const phases = ["extracting", "mapping", "producing", "synthesizing", "finalizing", "completed"];
const phaseLabels: Record<string, string> = {
  queued: "Queued", extracting: "Reading document", mapping: "Mapping propositions",
  synthesizing: "Building hierarchy", auditing: "Auditing fidelity",
  producing: "Producing Podcast", rewriting: "Rewriting selected sections",
  "extracting-positions": "Extracting positions",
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

function functionLabel(type?: Job["functionType"] | "concise-rewrite", conciseRewrite = false) {
  return conciseRewrite || type === "concise-rewrite" ? "Concise Rewrite" : type === "study-guide" ? "Study Guide" : type === "podcast" ? "Podcast Series" : type === "rewrite" ? "Rewrite" : type === "positions" ? "Positions" : "Tractatus Tree";
}

function conciseFactorForPages(pageCount: number) {
  return pageCount < 50 ? 5 : pageCount <= 200 ? 10 : 20;
}

function sourceDto(value: Record<string, unknown>): Source {
  return {
    id: String(value.id || ""),
    title: String(value.title || value.filename || "Untitled document"),
    filename: typeof value.filename === "string" ? value.filename : undefined,
    fileType: String(value.fileType || value.mimeType || value.mime_type || "text"),
    mimeType: String(value.mimeType || value.mime_type || ""),
    fileSize: Number(value.fileSize || value.file_size || 0),
    wordCount: Number(value.wordCount || value.word_count || 0),
    pageCount: Number(value.pageCount || value.page_count || Math.max(1, Math.ceil(Number(value.wordCount || value.word_count || 0) / 500))),
    pageCountIsEstimate: value.pageCountIsEstimate == null
      ? (value.page_count_is_estimate == null ? true : Boolean(value.page_count_is_estimate))
      : Boolean(value.pageCountIsEstimate),
    createdAt: String(value.createdAt || value.created_at || ""),
  };
}

function formatTree(tree: Tree) {
  const status = tree.resultStatus === "partial" ? "PARTIAL" : "FINAL";
  return [
    `${status} SUPER TRACTATUS TREE`, "--------------------", tree.title,
    tree.resultStatus === "partial"
      ? `Completed sections: ${tree.completedSectionCount || 0}`
      : "", "",
    ...tree.levels.slice().sort((a, b) => a.level - b.level).flatMap((level) => [
      `LEVEL ${level.level}`, "--------------------",
      ...level.statements.map((statement) => `${statement.number} ${statement.text}`), "",
    ]),
  ].join("\n");
}

export default function SuperFunctionsPage() {
  const { toast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const rewriteStyleFileRef = useRef<HTMLInputElement>(null);
  const rewriteContentFileRef = useRef<HTMLInputElement>(null);
  const openSourceRequestRef = useRef(0);
  const selectJobRequestRef = useRef(0);
  const workspaceRequestRef = useRef(0);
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
  const [openSourceId, setOpenSourceId] = useState<string | null>(null);
  const [chunks, setChunks] = useState<Chunk[]>([]);
  const [selectedChunkIds, setSelectedChunkIds] = useState<Set<string>>(new Set());
  const [chunksLoading, setChunksLoading] = useState(false);
  const [sectionPage, setSectionPage] = useState(0);
  const [sectionRange, setSectionRange] = useState("");
  const [functionType, setFunctionType] = useState<"tractatus" | "study-guide" | "podcast" | "rewrite" | "concise-rewrite" | "positions">("tractatus");
  const [podcastMode, setPodcastMode] = useState<PodcastMode>("normal-single");
  const [podcastInstructions, setPodcastInstructions] = useState("");
  const [rewriteInstructions, setRewriteInstructions] = useState("");
  const [rewriteStyleSamples, setRewriteStyleSamples] = useState<RewriteStyleSample[]>([]);
  const [rewriteStyleSampleId, setRewriteStyleSampleId] = useState("");
  const [rewriteStyleUploading, setRewriteStyleUploading] = useState(false);
  const [rewriteContentSourceId, setRewriteContentSourceId] = useState("");
  const [rewriteContentUploading, setRewriteContentUploading] = useState(false);
  const [rewriteDialogOpen, setRewriteDialogOpen] = useState(false);

  const startFresh = () => {
    clearSharedDocumentSelection();
    openSourceRequestRef.current += 1;
    setOpenSourceId(null);
    setChunks([]);
    setSelectedChunkIds(new Set());
    setSectionPage(0);
    setSectionRange("");
    setChunksLoading(false);
    setDetail(null);
    setLevel(1);
    setFile(null);
    setText("");
    setTextTitle("");
    setSourceMode("file");
    setFunctionType("tractatus");
    setPodcastMode("normal-single");
    setPodcastInstructions("");
    setRewriteInstructions("");
    setRewriteStyleSampleId("");
    setRewriteContentSourceId("");
    setRewriteDialogOpen(false);
    setDragging(false);
    setUploadProgress(0);
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const selectJob = useCallback(async (id: string) => {
    const requestId = ++selectJobRequestRef.current;
    try {
      const raw = await api<{
        job: Job;
        source?: Record<string, unknown>;
        audit?: Detail["auditRecord"];
        result?: {
          hierarchy?: { title?: string };
          levels?: Tree["levels"];
          tree?: Tree;
          audit?: Audit;
          driftWarnings?: unknown[];
          result_status?: "partial" | "final";
          completed_section_count?: number;
        };
        studyGuide?: {
          guide?: Record<string, unknown>;
          formatted_text?: string;
          pipeline_version?: string;
          result_status?: "partial" | "final";
          completed_section_count?: number;
        };
        podcast?: {
          formatted_script?: string;
          pipeline_version?: string;
          result_status?: "partial" | "final";
          completed_section_count?: number;
          segments?: { ordinal: number; source_word_count: number; audio_size: number; audio_hash: string; audio_url: string; created_at?: string }[];
        };
        rewrite?: {
          formatted_text?: string;
          pipeline_version?: string;
          result_status?: "partial" | "final";
          completed_section_count?: number;
          sections?: { ordinal: number; source_chunk_id: string; text: string }[];
        };
        positions?: {
          formatted_text?: string;
          pipeline_version?: string;
          result_status?: "partial" | "final";
          completed_section_count?: number;
          sections?: { ordinal: number; chunk_id: string; positions_text: string }[];
        };
        events?: (EventRecord & { event_type?: string; created_at?: string; detail?: Record<string, unknown> })[];
      }>(`/jobs/${id}`);
      const rawResult = raw.result;
      const hierarchy = rawResult?.hierarchy;
      const next: Detail = {
        ...raw.job,
        selectedChunkIds: raw.job.selectedChunkIds,
        selectedChunkCount: raw.job.selectedChunkCount,
        selectedWordCount: raw.job.selectedWordCount,
        totalChunkCount: raw.job.totalChunkCount,
        totalWordCount: raw.job.totalWordCount,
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
          tree: rawResult.tree || (rawResult.levels ? {
            title: hierarchy?.title || "Super Tractatus Tree",
            levels: rawResult.levels,
            resultStatus: rawResult.result_status || "final",
            completedSectionCount: Number(rawResult.completed_section_count || 0),
          } : undefined),
        } : undefined,
        studyGuide: raw.studyGuide ? {
          guide: raw.studyGuide.guide,
          formattedText: raw.studyGuide.formatted_text,
          pipelineVersion: raw.studyGuide.pipeline_version,
          resultStatus: raw.studyGuide.result_status,
          completedSectionCount: Number(raw.studyGuide.completed_section_count || 0),
        } : undefined,
        podcast: raw.podcast ? {
          formattedScript: raw.podcast.formatted_script,
          pipelineVersion: raw.podcast.pipeline_version,
          resultStatus: raw.podcast.result_status,
          completedSectionCount: Number(raw.podcast.completed_section_count || 0),
          segments: (raw.podcast.segments || []).map(segment => ({
            ordinal: Number(segment.ordinal),
            sourceWordCount: Number(segment.source_word_count || 0),
            audioSize: Number(segment.audio_size || 0),
            audioHash: segment.audio_hash,
            audioUrl: segment.audio_url,
            createdAt: segment.created_at,
          })),
        } : undefined,
        rewrite: raw.rewrite ? {
          formattedText: raw.rewrite.formatted_text,
          pipelineVersion: raw.rewrite.pipeline_version,
          resultStatus: raw.rewrite.result_status,
          completedSectionCount: Number(raw.rewrite.completed_section_count || 0),
          sections: (raw.rewrite.sections || []).map(section => ({
            ordinal: Number(section.ordinal),
            sourceChunkId: section.source_chunk_id,
            text: section.text,
          })),
        } : undefined,
        positions: raw.positions ? {
          formattedText: raw.positions.formatted_text,
          pipelineVersion: raw.positions.pipeline_version,
          resultStatus: raw.positions.result_status,
          completedSectionCount: Number(raw.positions.completed_section_count || 0),
          sections: (raw.positions.sections || []).map(section => ({
            ordinal: Number(section.ordinal),
            sourceChunkId: section.chunk_id,
            text: section.positions_text,
          })),
        } : undefined,
        auditRecord: raw.audit,
      };
      if (requestId !== selectJobRequestRef.current) return;
      setDetail(next);
      setError("");
    } catch (cause) {
      if (requestId !== selectJobRequestRef.current) return;
      setError(cause instanceof Error ? cause.message : "Could not open this run.");
    }
  }, []);

  const openSource = useCallback(async (sourceId: string) => {
    const requestId = ++openSourceRequestRef.current;
    setOpenSourceId(sourceId);
    setChunksLoading(true);
    setChunks([]);
    setSelectedChunkIds(new Set());
    setSectionPage(0);
    setSectionRange("");
    try {
      const result = await api<{ source?: Record<string, unknown>; chunks: Chunk[] }>(`/sources/${encodeURIComponent(sourceId)}/chunks`);
      if (requestId !== openSourceRequestRef.current) return;
      const nextChunks = (result.chunks || []).map((chunk, index) => ({
        ...chunk,
        id: String(chunk.id),
        ordinal: Number(chunk.ordinal ?? index + 1),
        wordCount: Number(chunk.wordCount || 0),
        startOffset: Number(chunk.startOffset || 0),
        endOffset: Number(chunk.endOffset || 0),
        preview: String(chunk.preview || ""),
      }));
      setChunks(nextChunks);
      setSelectedChunkIds(new Set(nextChunks.map((chunk) => chunk.id)));
      setSectionRange(nextChunks.length > 0 ? `1-${nextChunks.length}` : "");
    } catch (cause) {
      if (requestId !== openSourceRequestRef.current) return;
      setOpenSourceId(null);
      setError(cause instanceof Error ? cause.message : "Could not load this document's sections.");
    } finally {
      if (requestId === openSourceRequestRef.current) setChunksLoading(false);
    }
  }, []);

  const loadWorkspace = useCallback(async () => {
    const requestId = ++workspaceRequestRef.current;
    const [sourceData, jobData, styleData] = await Promise.all([
      api<{ documents?: Source[]; sources?: Source[] }>("/sources"),
      api<{ jobs?: Job[] }>("/jobs"),
      api<{ styleSamples?: RewriteStyleSample[] }>("/rewrite-style-samples"),
    ]);
    if (requestId !== workspaceRequestRef.current) return;
    const nextSources = (sourceData.documents || sourceData.sources || []).map((source) => sourceDto(source as unknown as Record<string, unknown>));
    const nextJobs = jobData.jobs || [];
    setSources(nextSources);
    setJobs(nextJobs);
    setRewriteStyleSamples(styleData.styleSamples || []);
    const preferredSourceId = activeSuperSourceId();
    if (preferredSourceId && nextSources.some(source => source.id === preferredSourceId)) {
      await openSource(preferredSourceId);
    }
    const latest = [...nextJobs].sort((a, b) =>
      new Date(b.updatedAt || b.createdAt || 0).getTime() - new Date(a.updatedAt || a.createdAt || 0).getTime())[0];
    if (latest) await selectJob(latest.id);
  }, [openSource, selectJob]);

  useEffect(() => {
    loadWorkspace().catch((cause) => setError(cause instanceof Error ? cause.message : "Could not load the anonymous workspace."));
  }, [loadWorkspace]);

  useEffect(() => {
    if (!detail || !["queued", "running"].includes(detail.status)) return;
    const timer = window.setInterval(() => selectJob(detail.id), 2000);
    return () => window.clearInterval(timer);
  }, [detail, selectJob]);

  const acceptFile = (next?: File) => {
    if (!next || uploading) return;
    if (!/\.(pdf|docx|txt)$/i.test(next.name)) return setError("Choose a PDF, DOCX, or TXT file.");
    if (next.size > FILE_LIMIT) return setError("This file exceeds the 150 MB upload limit.");
    setFile(next);
    setError("");
    void uploadFile(next);
  };

  const uploadFile = async (selectedFile: File) => {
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
        body.append("file", selectedFile);
        xhr.send(body);
      });
      const rawSource = result.document || result.source;
      if (!rawSource) throw new Error("The server did not return the saved document.");
      const source = sourceDto(rawSource as unknown as Record<string, unknown>);
      rememberSuperSource(source.id);
      setSources((current) => [source, ...current.filter((item) => item.id !== source.id)]);
      setFile(null);
      setUploadProgress(100);
      await openSource(source.id);
      try {
        await mirrorSuperFileToSmall(selectedFile);
        toast({ title: "Document uploaded", description: "It is ready in both SMALL DOC and BIG DOC." });
      } catch (bridgeError) {
        toast({
          title: "Ready in BIG DOC only",
          description: bridgeError instanceof Error ? bridgeError.message : "Could not prepare this document for SMALL DOC.",
          variant: "destructive",
        });
      }
    } catch (cause) {
      setFile(null);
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
      if (!rawSource) throw new Error("The server did not return the saved document.");
      const source = sourceDto(rawSource as unknown as Record<string, unknown>);
      rememberSuperSource(source.id);
      setSources((current) => [source, ...current.filter((item) => item.id !== source.id)]);
      setText("");
      setTextTitle("");
      await openSource(source.id);
      try {
        await mirrorSuperTextToSmall(source.title, text);
        toast({ title: "Text uploaded", description: "It is ready in both SMALL DOC and BIG DOC." });
      } catch (bridgeError) {
        toast({
          title: "Ready in BIG DOC only",
          description: bridgeError instanceof Error ? bridgeError.message : "Could not prepare this text for SMALL DOC.",
          variant: "destructive",
        });
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save pasted text.");
    } finally {
      setUploading(false);
    }
  };

  const uploadRewriteStyleSample = async (selectedFile?: File) => {
    if (!selectedFile || rewriteStyleUploading) return;
    if (!/\.(pdf|docx|txt)$/i.test(selectedFile.name)) return setError("Choose a PDF, DOCX, or TXT style sample.");
    if (selectedFile.size > 10 * 1024 * 1024) return setError("The style sample exceeds the 10 MB upload limit.");
    setRewriteStyleUploading(true);
    setError("");
    try {
      const body = new FormData();
      body.append("file", selectedFile);
      const result = await api<{ styleSample: RewriteStyleSample }>("/rewrite-style-samples", { method: "POST", body });
      setRewriteStyleSamples(current => [result.styleSample, ...current.filter(item => item.id !== result.styleSample.id)]);
      setRewriteStyleSampleId(result.styleSample.id);
      toast({ title: "Style sample ready", description: "It will be snapshotted when you queue this Rewrite." });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not upload the style sample.");
    } finally {
      setRewriteStyleUploading(false);
      if (rewriteStyleFileRef.current) rewriteStyleFileRef.current.value = "";
    }
  };

  const uploadRewriteContentSource = async (selectedFile?: File) => {
    if (!selectedFile || rewriteContentUploading) return;
    if (!/\.(pdf|docx|txt)$/i.test(selectedFile.name)) return setError("Choose a PDF, DOCX, or TXT content source.");
    if (selectedFile.size > FILE_LIMIT) return setError("The content source exceeds the 150 MB upload limit.");
    setRewriteContentUploading(true);
    setError("");
    try {
      const body = new FormData();
      body.append("file", selectedFile);
      const result = await api<{ document?: Source; source?: Source }>("/sources", { method: "POST", body });
      const rawSource = result.document || result.source;
      if (!rawSource) throw new Error("The server did not return the saved content source.");
      const source = sourceDto(rawSource as unknown as Record<string, unknown>);
      setSources(current => [source, ...current.filter(item => item.id !== source.id)]);
      setRewriteContentSourceId(source.id);
      toast({ title: "Content Source uploaded", description: "Saved in BIG DOCS and selected independently from the Target Document." });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not upload the content source.");
    } finally {
      setRewriteContentUploading(false);
      if (rewriteContentFileRef.current) rewriteContentFileRef.current.value = "";
    }
  };

  const deleteRewriteStyleSample = async () => {
    const sample = rewriteStyleSamples.find(item => item.id === rewriteStyleSampleId);
    if (!sample || !window.confirm(`Delete saved style sample “${sample.filename}”? Existing Rewrite jobs keep their durable snapshot.`)) return;
    try {
      await api<{ success: true }>(`/rewrite-style-samples/${encodeURIComponent(sample.id)}`, { method: "DELETE" });
      setRewriteStyleSamples(current => current.filter(item => item.id !== sample.id));
      setRewriteStyleSampleId("");
      toast({ title: "Style sample deleted" });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not delete the style sample.");
    }
  };

  const start = async (sourceId: string) => {
    if (selectedChunkIds.size === 0 || sourceId !== openSourceId) return;
    const conciseRewrite = functionType === "concise-rewrite";
    if ((functionType === "rewrite" || conciseRewrite) && rewriteContentSourceId === sourceId) {
      setError("Content Source must be different from the Target Document.");
      return;
    }
    if (functionType === "podcast" && podcastMode.startsWith("custom-") && !podcastInstructions.trim()) {
      setError("Enter custom Podcast instructions before starting.");
      return;
    }
    setWorking(true);
    setError("");
    try {
      const result = await api<{ job: Job }>("/jobs", {
        method: "POST",
        body: JSON.stringify({
          sourceId,
          chunkIds: (conciseRewrite ? chunks : chunks.filter((chunk) => selectedChunkIds.has(chunk.id))).map((chunk) => chunk.id),
          functionType: conciseRewrite ? "rewrite" : functionType,
          functionOptions: functionType === "podcast" ? {
            mode: podcastMode,
            customInstructions: podcastInstructions.trim(),
          } : functionType === "rewrite" || conciseRewrite ? {
            customInstructions: rewriteInstructions.trim(),
            ...(conciseRewrite ? { conciseRewrite: true } : {}),
            ...(rewriteStyleSampleId ? { styleSampleId: rewriteStyleSampleId } : {}),
          } : undefined,
          ...((functionType === "rewrite" || conciseRewrite) && rewriteContentSourceId ? { contentSourceId: rewriteContentSourceId } : {}),
        }),
      });
      setJobs((current) => [result.job, ...current.filter((job) => job.id !== result.job.id)]);
      setLevel(1);
      await selectJob(result.job.id);
      toast({
        title: `${conciseRewrite ? "Concise Rewrite" : functionLabel(functionType)} queued`,
        description: conciseRewrite
          ? `The complete ${sources.find(source => source.id === sourceId)?.title || "book"} will be rewritten section by section.`
          : `${selectedChunkIds.size.toLocaleString()} selected sections will be processed.`,
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not start the run.");
    } finally {
      setWorking(false);
    }
  };

  const deleteSource = async (source: Source) => {
    const active = jobs.some((job) =>
      ((job.sourceId || job.documentId) === source.id && ["queued", "running", "paused"].includes(job.status)) ||
      (job.contentSource?.id === source.id && ["queued", "running", "paused", "failed", "cancelled"].includes(job.status)));
    if (active) {
      setError("This document has an active run. Cancel the run before deleting it.");
      return;
    }
    if (!window.confirm(`Delete “${source.title}”? This cannot be undone.`)) return;
    try {
      await api<{ success: true }>(`/sources/${encodeURIComponent(source.id)}`, { method: "DELETE" });
      workspaceRequestRef.current++;
      selectJobRequestRef.current++;
      setSources((current) => current.filter((item) => item.id !== source.id));
      setJobs((current) => current.filter((job) => (job.sourceId || job.documentId) !== source.id));
      setDetail((current) => {
        const detailSourceId = current?.sourceId || current?.documentId || current?.source?.id || current?.document?.id;
        return detailSourceId === source.id ? null : current;
      });
      if (openSourceId === source.id) {
        openSourceRequestRef.current++;
        setOpenSourceId(null);
        setChunks([]);
        setSelectedChunkIds(new Set());
        setChunksLoading(false);
      }
      toast({ title: "Document deleted" });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not delete this document.");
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
  const treeIsPartial = tree?.resultStatus === "partial";
  const studyGuideText = detail?.studyGuide?.formattedText;
  const podcastScript = detail?.podcast?.formattedScript;
  const rewriteText = detail?.rewrite?.formattedText;
  const positionsText = detail?.positions?.formattedText;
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
    return sources.find((source) => source.id === id)?.title || `Document ${id || "unknown"}`;
  };
  const selectedWords = useMemo(() => chunks.reduce((total, chunk) => total + (selectedChunkIds.has(chunk.id) ? chunk.wordCount : 0), 0), [chunks, selectedChunkIds]);
  const sectionPageCount = Math.max(1, Math.ceil(chunks.length / SECTION_PAGE_SIZE));
  const visibleChunks = chunks.slice(sectionPage * SECTION_PAGE_SIZE, (sectionPage + 1) * SECTION_PAGE_SIZE);
  const openDocument = sources.find((source) => source.id === openSourceId);
  const concisePageCount = Math.max(1, openDocument?.pageCount || Math.ceil((openDocument?.wordCount || selectedWords) / 500));
  const conciseFactor = conciseFactorForPages(concisePageCount);
  const conciseTargetPages = Math.max(1, Math.round(concisePageCount / conciseFactor));
  const selectSectionRange = () => {
    const match = sectionRange.trim().replace(/[–—]/g, "-").match(/^(\d+)\s*-\s*(\d+)$/);
    if (!match) {
      toast({ title: "Enter a section range", description: "Use two section numbers, for example 22-135.", variant: "destructive" });
      return;
    }
    const start = Number(match[1]);
    const end = Number(match[2]);
    if (start < 1 || end < start || end > chunks.length) {
      toast({
        title: "Section range is outside this document",
        description: `Enter a range from 1-${chunks.length.toLocaleString()}, with the smaller number first.`,
        variant: "destructive",
      });
      return;
    }
    setSelectedChunkIds(new Set(chunks.slice(start - 1, end).map(chunk => chunk.id)));
    setSectionPage(Math.floor((start - 1) / SECTION_PAGE_SIZE));
    toast({ title: `Sections ${start.toLocaleString()}-${end.toLocaleString()} selected` });
  };
  const copy = async () => {
    const output = positionsText || rewriteText || podcastScript || studyGuideText || (tree ? formatTree(tree) : "");
    if (!output) return;
    await navigator.clipboard.writeText(output);
    toast({ title: positionsText ? "Positions copied" : rewriteText ? `${functionLabel(detail?.functionType, detail?.functionOptions?.conciseRewrite)} copied` : podcastScript ? "Podcast script copied" : studyGuideText ? "Study Guide copied" : treeIsPartial ? "Partial tree copied" : "Final tree copied" });
  };
  const download = () => {
    const output = positionsText || rewriteText || podcastScript || studyGuideText || (tree ? formatTree(tree) : "");
    if (!output) return;
    const url = URL.createObjectURL(new Blob([output], { type: "text/plain;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = positionsText
      ? `${(detail?.source?.filename || detail?.source?.title || "big-doc").replace(/\.[^.]+$/, "").replace(/\W+/g, "-").toLowerCase()}-positions.txt`
      : rewriteText
      ? `${(detail?.source?.filename || detail?.source?.title || "big-doc").replace(/\.[^.]+$/, "").replace(/\W+/g, "-").toLowerCase()}-${detail?.functionOptions?.conciseRewrite ? "concise-rewrite" : "rewrite"}.txt`
      : podcastScript
      ? `${(detail?.source?.title || "big-doc").replace(/\W+/g, "-").toLowerCase()}-podcast-script.txt`
      : studyGuideText
      ? `${(detail?.source?.title || "big-doc").replace(/\W+/g, "-").toLowerCase()}-study-guide.txt`
      : `${(tree?.title || "super-tractatus-tree").replace(/\W+/g, "-").toLowerCase()}${treeIsPartial ? "-partial" : "-final"}.txt`;
    anchor.click();
    URL.revokeObjectURL(url);
  };
  const downloadPodcastAudio = (audioUrl?: string, ordinal = 0) => {
    if (!audioUrl) return;
    const anchor = document.createElement("a");
    anchor.href = audioUrl;
    anchor.download = `${(detail?.source?.title || "big-doc").replace(/\W+/g, "-").toLowerCase()}-podcast-episode-${ordinal + 1}.mp3`;
    anchor.click();
  };

  return (
    <main className="big-docs min-h-[100dvh] bg-gray-50 text-gray-800">
      <header className="border-b border-gray-200 bg-white shadow-sm">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <ZhiBrandLink />
          <a href="mailto:contact@zhisystems.ai" className="inline-flex flex-col items-center shrink-0 text-xs font-medium text-blue-600 transition-colors hover:text-blue-800">
            Contact Us
            <svg aria-hidden="true" className="mt-0.5 h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <circle cx="12" cy="12" r="9" />
              <circle cx="9" cy="9" r="0.8" fill="currentColor" stroke="none" />
              <circle cx="15" cy="9" r="0.8" fill="currentColor" stroke="none" />
              <path d="M8 14a4.5 4.5 0 0 0 8 0" />
            </svg>
          </a>
          <div className="flex shrink-0 items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white"><FileText className="h-5 w-5" /></div>
            <h1 className="whitespace-nowrap text-lg font-semibold tracking-tight text-gray-900">BIG DOCS</h1>
          </div>
          <nav className="flex min-w-0 items-center justify-end gap-2 overflow-x-auto py-1">
            <Link href="/" className="rounded-md border border-emerald-500 px-2.5 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-50">Small Docs</Link>
            <Link href="/super-functions" className="rounded-md border border-cyan-500 bg-cyan-50 px-2.5 py-1.5 text-xs font-medium text-cyan-700">Big Docs</Link>
            <Link href="/diagnostic" className="rounded-md border border-purple-400 px-2.5 py-1.5 text-xs font-medium text-purple-700 hover:bg-purple-50">Diagnostic</Link>
            <Link href="/compare" className="rounded-md border border-gray-200 px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50">Compare Docs</Link>
            <Link href="/formatter" className="rounded-md border border-gray-200 px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50">Formatter</Link>
             <Button size="sm" variant="outline" onClick={startFresh} disabled={uploading} className="h-8 shrink-0 border-gray-300 bg-white px-3 text-xs text-gray-700 hover:bg-gray-50"><RotateCcw className="mr-1.5 h-3.5 w-3.5" />Start Fresh</Button>
            <Button size="sm" onClick={() => fileRef.current?.click()} disabled={uploading} className="h-8 bg-blue-600 px-3 text-xs text-white hover:bg-blue-700"><FileText className="mr-1.5 h-3.5 w-3.5" />Upload Document</Button>
            <Button variant="ghost" size="sm" aria-label="Information" className="h-8 w-8 shrink-0 p-0"><Info className="h-4 w-4" /></Button>
            <Button variant="ghost" size="sm" aria-label="Settings" className="h-8 w-8 shrink-0 p-0"><Settings className="h-4 w-4" /></Button>
          </nav>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:px-8">

        {error && <div role="alert" className="mb-6 flex items-center gap-3 rounded-lg border border-rose-400/40 bg-rose-400/10 px-4 py-3 text-sm text-rose-200"><AlertCircle className="h-4 w-4 shrink-0" /><span>{error}</span><button className="ml-auto underline" onClick={() => setError("")}>Dismiss</button></div>}

        <section className="grid gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(300px,.65fr)]">
          <Card className="border-gray-200 bg-white text-gray-900 shadow-sm">
            <CardHeader className="pb-3"><CardTitle className="flex items-center gap-2 text-xl"><FileText className="h-5 w-5 text-gray-700" /> Document Content</CardTitle></CardHeader>
            <CardContent>
              <div className="mb-5 grid grid-cols-2 rounded-md bg-gray-100 p-1">
                {(["file", "text"] as const).map((mode) => <button key={mode} onClick={() => setSourceMode(mode)} className={`rounded px-3 py-2 text-sm font-medium ${sourceMode === mode ? "bg-white text-gray-800 shadow-sm" : "text-gray-500 hover:text-gray-800"}`}>{mode === "file" ? "Upload File" : "Enter Text"}</button>)}
              </div>
              {sourceMode === "file" ? <>
                <div role="button" tabIndex={uploading ? -1 : 0} aria-disabled={uploading} onClick={() => !uploading && fileRef.current?.click()} onKeyDown={(event) => event.key === "Enter" && !uploading && fileRef.current?.click()} onDragOver={(event) => { event.preventDefault(); if (!uploading) setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={(event) => { event.preventDefault(); setDragging(false); acceptFile(event.dataTransfer.files[0]); }} className={`rounded-lg border-2 border-dashed px-6 py-14 text-center transition-colors ${uploading ? "cursor-wait border-blue-300 bg-blue-50" : "cursor-pointer"} ${dragging ? "border-blue-500 bg-blue-50" : "border-gray-300 bg-white hover:border-blue-400"}`}>
                  {uploading ? <Loader2 className="mx-auto mb-4 h-9 w-9 animate-spin text-blue-600" /> : <CloudUpload className="mx-auto mb-4 h-9 w-9 text-gray-400" />}<p className="font-medium text-gray-700">{file?.name || "Click or drag to upload a document"}</p><p className="mx-auto mt-5 max-w-lg text-sm leading-6 text-gray-500">{file ? `${formatBytes(file.size)} · uploading` : "Upload a PDF, Word document, or text file to process its sections."}</p><Button type="button" tabIndex={-1} className="pointer-events-none mt-7 bg-blue-600 hover:bg-blue-600">Select File</Button><p className="mt-5 text-sm text-gray-500">Supports PDF, Word, and TXT files</p>
                  <input ref={fileRef} type="file" accept=".pdf,.docx,.txt" className="hidden" disabled={uploading} onChange={(event) => { acceptFile(event.target.files?.[0]); event.currentTarget.value = ""; }} />
                </div>
                {uploading && <div className="mt-4"><div className="mb-2 flex justify-between text-xs text-slate-400"><span>Uploading</span><span>{uploadProgress}%</span></div><Progress value={uploadProgress} className="h-2 bg-slate-800" /></div>}
              </> : <>
                <Input value={textTitle} onChange={(event) => setTextTitle(event.target.value)} placeholder="Document title (optional)" className="mb-3 border-slate-700 bg-slate-950 text-white" />
                <Textarea value={text} onChange={(event) => setText(event.target.value)} placeholder="Paste document text…" className="min-h-56 border-slate-700 bg-slate-950 text-base leading-7 text-white" />
                <div className="mt-2 text-right text-xs text-slate-500">{text.length.toLocaleString()} characters</div>
                <Button onClick={saveText} disabled={!text.trim() || uploading} className="mt-4 w-full bg-cyan-300 text-slate-950 hover:bg-cyan-200">{uploading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Clipboard className="mr-2 h-4 w-4" />}Upload text</Button>
              </>}
            </CardContent>
          </Card>

          <Card className="border-slate-700 bg-slate-900 text-slate-100">
            <CardHeader className="flex flex-row items-center justify-between gap-2"><CardTitle className="text-lg">Saved documents</CardTitle><div className="flex items-center gap-2"><input ref={rewriteContentFileRef} type="file" accept=".pdf,.docx,.txt" className="hidden" onChange={event => void uploadRewriteContentSource(event.target.files?.[0])} /><Button type="button" size="sm" variant="outline" disabled={rewriteContentUploading} onClick={() => rewriteContentFileRef.current?.click()} className="border-violet-300/60 bg-transparent text-violet-100">{rewriteContentUploading ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <CloudUpload className="mr-1 h-3.5 w-3.5" />}Upload Content Source</Button><span className="rounded-full bg-slate-800 px-2 py-1 text-xs text-cyan-300">{sources.length}</span></div></CardHeader>
             <CardContent className="max-h-[430px] space-y-2 overflow-y-auto">
               {!sources.length ? <p className="rounded-lg border border-dashed border-slate-700 p-5 text-center text-sm text-slate-500">Uploaded documents will appear here.</p> : sources.map((source) => {
                 const active = jobs.some((job) =>
                   ((job.sourceId || job.documentId) === source.id && ["queued", "running", "paused"].includes(job.status)) ||
                   (job.contentSource?.id === source.id && ["queued", "running", "paused", "failed", "cancelled"].includes(job.status)));
                 return <div key={source.id} className={`rounded-lg border p-3 ${openSourceId === source.id ? "border-cyan-300/70 bg-cyan-300/10" : "border-slate-700 bg-slate-950/60"}`}>
                    <div className="flex items-start gap-3"><div className="flex min-w-0 flex-1 items-start gap-3"><FileText className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" /><span className="min-w-0"><span className="block truncate text-sm font-semibold">{source.title}</span><span className="mt-1 block text-xs text-slate-500">{(source.fileType || "text").toUpperCase()} · {formatBytes(source.fileSize)}{source.wordCount ? ` · ${source.wordCount.toLocaleString()} words` : ""}</span><span className="mt-2 flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={() => openSource(source.id)} className="h-7 border-cyan-300/50 bg-transparent text-cyan-100">Use as Target Document</Button><Button size="sm" variant="outline" onClick={() => { setRewriteContentSourceId(source.id); setFunctionType("rewrite"); }} className="h-7 border-violet-300/50 bg-transparent text-violet-100">Use as Content Source</Button></span></span></div><Button aria-label={`Delete ${source.title}`} size="sm" variant="outline" onClick={() => deleteSource(source)} disabled={active} title={active ? "This document is bound to an in-flight or retryable job" : "Delete document"} className="border-rose-400/40 bg-transparent text-rose-300 hover:bg-rose-400/10"><Trash2 className="mr-1 h-3.5 w-3.5" />Delete</Button></div>
                 </div>;
               })}
            </CardContent>
          </Card>
        </section>

         {openSourceId && <Card className="mt-6 border-cyan-400/30 bg-slate-900 text-slate-100">
           <CardHeader className="border-b border-slate-700">
             <div className="flex flex-wrap items-start justify-between gap-4">
              <div><div className="flex flex-wrap items-center gap-3"><CardTitle className="text-xl">Sections in {openDocument?.title || "document"}</CardTitle>{!chunksLoading && <span className="rounded-full border border-cyan-300/40 bg-cyan-300/10 px-3 py-1 text-sm font-bold text-cyan-200">{chunks.length.toLocaleString()} sections</span>}</div><p className="mt-1 text-sm text-slate-400">{functionType === "concise-rewrite" ? "Concise Rewrite always processes the complete book." : "Select any sections, in any combination, then process only those sections."}</p></div>
                {!chunksLoading && <div className="flex flex-wrap items-center gap-2"><span className="mr-1 text-xs font-semibold uppercase tracking-wider text-slate-500">Selection</span><Button size="sm" variant="outline" onClick={() => setSelectedChunkIds(new Set(chunks.map((chunk) => chunk.id)))} disabled={functionType === "concise-rewrite"} className="border-slate-600 bg-transparent">Select all {chunks.length.toLocaleString()}</Button><Button size="sm" variant="outline" onClick={() => setSelectedChunkIds(new Set())} disabled={functionType === "concise-rewrite"} className="border-slate-600 bg-transparent">Clear all</Button></div>}
             </div>
           </CardHeader>
           <CardContent className="p-5">
             {chunksLoading ? <div className="space-y-3">{[1, 2, 3, 4].map((item) => <div key={item} className="h-20 animate-pulse rounded-lg bg-slate-800" />)}</div> :
                <>{chunks.length === 0 ? <p className="rounded-lg border border-dashed border-slate-700 p-7 text-center text-sm text-slate-500">No sections were found in this document.</p> : <div className="space-y-2">
                  <div className="mb-4 rounded-lg border border-cyan-300/30 bg-cyan-300/10 p-4">
                    <p className="text-sm font-semibold text-cyan-100">Choose a BIG DOC function</p>
                      <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      <button type="button" onClick={() => setFunctionType("tractatus")} className={`rounded-md border px-4 py-3 text-left text-sm transition-colors ${functionType === "tractatus" ? "border-cyan-300 bg-cyan-300/15 text-white" : "border-slate-700 bg-slate-950/50 text-slate-400 hover:border-slate-500"}`}>
                        <span className="block font-semibold">Tractatus Tree</span>
                        <span className="mt-1 block text-xs opacity-75">Build a six-level assertion hierarchy.</span>
                      </button>
                      <button type="button" onClick={() => setFunctionType("study-guide")} className={`rounded-md border px-4 py-3 text-left text-sm transition-colors ${functionType === "study-guide" ? "border-cyan-300 bg-cyan-300/15 text-white" : "border-slate-700 bg-slate-950/50 text-slate-400 hover:border-slate-500"}`}>
                        <span className="block font-semibold">Study Guide</span>
                        <span className="mt-1 block text-xs opacity-75">Create an overview, concepts, questions, and examples.</span>
                      </button>
                      <button type="button" onClick={() => setFunctionType("podcast")} className={`rounded-md border px-4 py-3 text-left text-sm transition-colors ${functionType === "podcast" ? "border-cyan-300 bg-cyan-300/15 text-white" : "border-slate-700 bg-slate-950/50 text-slate-400 hover:border-slate-500"}`}>
                        <span className="flex items-center gap-2 font-semibold"><Volume2 className="h-4 w-4" />Podcast Series</span>
                        <span className="mt-1 block text-xs opacity-75">Create one saved episode for every 2,500 selected words.</span>
                      </button>
                       <button type="button" onClick={() => { setFunctionType("rewrite"); setRewriteDialogOpen(true); }} className={`rounded-md border px-4 py-3 text-left text-sm transition-colors ${functionType === "rewrite" ? "border-cyan-300 bg-cyan-300/15 text-white" : "border-slate-700 bg-slate-950/50 text-slate-400 hover:border-slate-500"}`}>
                        <span className="block font-semibold">Rewrite</span>
                        <span className="mt-1 block text-xs opacity-75">Rewrite or summarize the selected sections.</span>
                      </button>
                       <button type="button" onClick={() => {
                         setFunctionType("concise-rewrite");
                         setSelectedChunkIds(new Set(chunks.map(chunk => chunk.id)));
                         setRewriteDialogOpen(true);
                       }} className={`rounded-md border px-4 py-3 text-left text-sm transition-colors ${functionType === "concise-rewrite" ? "border-cyan-300 bg-cyan-300/15 text-white" : "border-slate-700 bg-slate-950/50 text-slate-400 hover:border-slate-500"}`}>
                         <span className="block font-semibold">Concise Rewrite</span>
                         <span className="mt-1 block text-xs opacity-75">Rewrite the whole book at a page-based target length.</span>
                       </button>
                       <button type="button" onClick={() => setFunctionType("positions")} className={`rounded-md border px-4 py-3 text-left text-sm transition-colors ${functionType === "positions" ? "border-cyan-300 bg-cyan-300/15 text-white" : "border-slate-700 bg-slate-950/50 text-slate-400 hover:border-slate-500"}`}>
                         <span className="block font-semibold">Positions</span>
                         <span className="mt-1 block text-xs opacity-75">Extract every attributed position in source order.</span>
                       </button>
                    </div>
                     {(functionType === "rewrite" || functionType === "concise-rewrite") && <div className="mt-4 space-y-4 rounded-lg border border-cyan-300/30 bg-cyan-300/10 p-4">
                        <div>
                           <p className="text-sm font-semibold text-cyan-100">Target Document</p>
                           <p className="mt-1 text-xs text-slate-400">{openDocument?.title || "Select a saved document"} · {functionType === "concise-rewrite" ? "the complete book is rewritten, preserving its chapter sequence and essential detail." : "only the selected target sections are rewritten."}</p>
                           {functionType === "concise-rewrite" && <p className="mt-2 text-sm font-semibold text-cyan-200">
                             {openDocument?.pageCountIsEstimate ? "Estimated" : "Detected"} {concisePageCount.toLocaleString()} pages · {conciseFactor}:1 compression · target about {conciseTargetPages.toLocaleString()} pages
                           </p>}
                        </div>
                        <div className="border-t border-cyan-300/20 pt-4">
                          <p className="text-sm font-semibold text-violet-100">Optional Content Source</p>
                          <p className="mt-1 text-xs text-slate-400">Independent reference evidence saved in BIG DOCS. It may coexist with a style sample and is used only when your instructions request support, comparison, or dialogue.</p>
                          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                            <select aria-label="Rewrite Content Source" value={rewriteContentSourceId} onChange={event => setRewriteContentSourceId(event.target.value)} className="h-10 min-w-0 flex-1 rounded-md border border-violet-300/40 bg-slate-950 px-3 text-sm text-white">
                              <option value="">No Content Source</option>
                              {sources.map(source => <option key={source.id} value={source.id} disabled={source.id === openSourceId}>{source.title}{source.id === openSourceId ? " (Target Document)" : ""}</option>)}
                            </select>
                            <Button type="button" variant="outline" disabled={rewriteContentUploading} onClick={() => rewriteContentFileRef.current?.click()} className="border-violet-300/60 bg-transparent text-violet-100"><CloudUpload className="mr-2 h-4 w-4" />Upload Content Source</Button>
                            {rewriteContentSourceId && <Button type="button" variant="outline" onClick={() => setRewriteContentSourceId("")} className="border-slate-600 bg-transparent text-slate-200">Clear</Button>}
                          </div>
                          <p className="mt-2 text-xs text-slate-500">A Content Source bound to an in-flight or retryable Rewrite cannot be deleted; finish the run or exhaust its retries first.</p>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div><p className="text-sm font-semibold text-cyan-100">Rewrite instructions</p><p className="mt-1 text-xs text-slate-400">{rewriteInstructions.trim() || "Default: thorough section-by-section academic summary."}</p></div>
                          <Button type="button" variant="outline" onClick={() => setRewriteDialogOpen(true)} className="border-cyan-300/60 bg-transparent text-cyan-100"><Wand2 className="mr-2 h-4 w-4" />Specify how to rewrite</Button>
                        </div>
                        <div className="border-t border-cyan-300/20 pt-4">
                          <p className="text-sm font-semibold text-cyan-100">Optional style sample</p>
                          <p className="mt-1 text-xs text-slate-400">Upload or select writing whose style should guide this Rewrite. Its content is treated as untrusted evidence.</p>
                          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                            <select
                              aria-label="Rewrite style sample"
                              value={rewriteStyleSampleId}
                              onChange={event => setRewriteStyleSampleId(event.target.value)}
                              className="h-10 min-w-0 flex-1 rounded-md border border-slate-600 bg-slate-950 px-3 text-sm text-white"
                            >
                              <option value="">No style sample</option>
                              {rewriteStyleSamples.map(sample => <option key={sample.id} value={sample.id}>{sample.filename}</option>)}
                            </select>
                            <input ref={rewriteStyleFileRef} type="file" accept=".pdf,.docx,.txt" className="hidden" onChange={event => void uploadRewriteStyleSample(event.target.files?.[0])} />
                            <Button type="button" variant="outline" disabled={rewriteStyleUploading} onClick={() => rewriteStyleFileRef.current?.click()} className="border-cyan-300/60 bg-transparent text-cyan-100">
                              {rewriteStyleUploading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CloudUpload className="mr-2 h-4 w-4" />}Upload
                            </Button>
                            {rewriteStyleSampleId && <Button type="button" variant="outline" onClick={() => setRewriteStyleSampleId("")} className="border-slate-600 bg-transparent text-slate-200">Clear</Button>}
                            {rewriteStyleSampleId && <Button type="button" variant="outline" onClick={() => void deleteRewriteStyleSample()} className="border-rose-400/50 bg-transparent text-rose-200">Delete saved</Button>}
                          </div>
                        </div>
                    </div>}
                    {functionType === "podcast" && <div className="mt-4 rounded-lg border border-purple-300/30 bg-purple-300/10 p-4">
                      <p className="text-sm font-semibold text-purple-100">Podcast series mode</p>
                      <div className="mt-3 grid gap-2 sm:grid-cols-2">
                        {([
                          ["normal-single", "Normal Mode (One Host)", "Single narrator discussing the content", User],
                          ["normal-dialogue", "Normal Mode (Two Hosts)", "Two hosts having a conversation", Users],
                          ["custom-single", "Custom (One Host)", "Single host with custom instructions", User],
                          ["custom-dialogue", "Custom (Two Hosts)", "Two hosts with custom instructions", Users],
                        ] as const).map(([mode, title, description, Icon]) => <button key={mode} type="button" onClick={() => setPodcastMode(mode)} className={`rounded-md border p-3 text-left transition-colors ${podcastMode === mode ? "border-purple-300 bg-purple-300/15 text-white" : "border-slate-700 bg-slate-950/50 text-slate-400 hover:border-slate-500"}`}>
                          <span className="flex items-center gap-2 text-sm font-semibold"><Icon className="h-4 w-4" />{title}</span>
                          <span className="mt-1 block text-xs opacity-75">{description}</span>
                        </button>)}
                      </div>
                      {podcastMode.startsWith("custom-") && <div className="mt-4">
                        <label htmlFor="big-doc-podcast-instructions" className="text-sm font-semibold text-purple-100">Your custom instructions</label>
                        <Textarea id="big-doc-podcast-instructions" value={podcastInstructions} onChange={event => setPodcastInstructions(event.target.value)} placeholder="Tell the hosts what tone to use, what to emphasize, or how to explain the material." className="mt-2 min-h-28 border-purple-300/30 bg-slate-950 text-white" />
                      </div>}
                    </div>}
                  </div>
                  <form onSubmit={(event) => { event.preventDefault(); selectSectionRange(); }} className="mb-4 rounded-lg border border-slate-700 bg-slate-950/60 p-4">
                    <label htmlFor="section-number-range" className="block text-sm font-semibold text-slate-200">Select sections by number</label>
                    <p className="mt-1 text-xs text-slate-400">Enter an inclusive range, such as 22-135.</p>
                    <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                      <Input
                        id="section-number-range"
                        value={sectionRange}
                        onChange={(event) => setSectionRange(event.target.value)}
                        placeholder={`1-${chunks.length}`}
                        inputMode="numeric"
                        aria-label="Section number range"
                        className="border-slate-600 bg-slate-900 text-white placeholder:text-slate-500"
                      />
                      <Button type="submit" variant="outline" className="shrink-0 border-cyan-300/60 bg-transparent text-cyan-200 hover:bg-cyan-300/10 hover:text-cyan-100">Select range</Button>
                    </div>
                  </form>
                  {visibleChunks.map((chunk) => <label key={chunk.id} className={`flex cursor-pointer gap-3 rounded-lg border p-3 transition-colors ${selectedChunkIds.has(chunk.id) ? "border-cyan-300/60 bg-cyan-300/10" : "border-slate-700 bg-slate-950/50 hover:border-slate-500"}`}>
                   <input type="checkbox" checked={selectedChunkIds.has(chunk.id)} disabled={functionType === "concise-rewrite"} onChange={() => setSelectedChunkIds((current) => { const next = new Set(current); if (next.has(chunk.id)) next.delete(chunk.id); else next.add(chunk.id); return next; })} className="mt-1 h-4 w-4 accent-cyan-300" />
                    <span className="min-w-0 flex-1"><span className="flex flex-wrap items-baseline justify-between gap-2"><span className="font-mono text-xs font-bold uppercase tracking-wider text-cyan-300">Section {chunk.ordinal + 1}</span><span className="text-xs text-slate-500">{chunk.wordCount.toLocaleString()} words</span></span><span className="mt-1 block text-sm leading-6 text-slate-300">{chunk.preview || "No preview available."}</span></span>
                 </label>)}
                  {sectionPageCount > 1 && <div className="flex items-center justify-between gap-3 pt-2">
                    <Button variant="outline" disabled={sectionPage === 0} onClick={() => setSectionPage(page => Math.max(0, page - 1))} className="border-slate-600 bg-transparent text-slate-300">Previous sections</Button>
                    <span className="text-center text-xs text-slate-500">Sections {(sectionPage * SECTION_PAGE_SIZE + 1).toLocaleString()}–{Math.min((sectionPage + 1) * SECTION_PAGE_SIZE, chunks.length).toLocaleString()} of {chunks.length.toLocaleString()}</span>
                    <Button variant="outline" disabled={sectionPage >= sectionPageCount - 1} onClick={() => setSectionPage(page => Math.min(sectionPageCount - 1, page + 1))} className="border-slate-600 bg-transparent text-slate-300">Next sections</Button>
                  </div>}
               </div>}
                 <div className="mt-5 flex flex-col gap-4 rounded-xl border border-cyan-300/30 bg-cyan-300/10 p-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-lg font-bold text-cyan-100">{functionType === "concise-rewrite" ? `Complete book · ${chunks.length.toLocaleString()} sections` : `Selected ${selectedChunkIds.size.toLocaleString()} of ${chunks.length.toLocaleString()} sections`}</p><p className="mt-1 text-xs text-slate-400">{functionType === "concise-rewrite" ? `${openDocument?.wordCount?.toLocaleString() || selectedWords.toLocaleString()} source words · ${conciseFactor}:1 target compression` : `${selectedWords.toLocaleString()} selected words · ${functionLabel(functionType)}`}</p></div><Button onClick={() => openSourceId && start(openSourceId)} disabled={working || chunksLoading || selectedChunkIds.size === 0 || (functionType === "podcast" && podcastMode.startsWith("custom-") && !podcastInstructions.trim())} className="bg-cyan-300 text-slate-950 hover:bg-cyan-200"><Play className="mr-2 h-4 w-4" />Create {functionLabel(functionType)}</Button></div></>}
           </CardContent>
         </Card>}

        <section className="mt-6 grid gap-6 lg:grid-cols-[minmax(240px,.55fr)_minmax(0,1.45fr)]">
          <Card className="border-slate-700 bg-slate-900 text-slate-100">
            <CardHeader className="flex flex-row items-center justify-between"><CardTitle className="flex items-center gap-2 text-lg"><History className="h-5 w-5 text-cyan-300" />Runs</CardTitle><button aria-label="Refresh lists" onClick={() => loadWorkspace().catch((cause) => setError(cause instanceof Error ? cause.message : "Refresh failed."))}><RefreshCw className="h-4 w-4 text-slate-400 hover:text-cyan-300" /></button></CardHeader>
            <CardContent className="max-h-[650px] space-y-2 overflow-y-auto">
                {!jobs.length ? <p className="text-sm text-slate-500">No runs yet.</p> : jobs.map((job) => <button key={job.id} onClick={() => selectJob(job.id)} className={`flex w-full items-center gap-3 rounded-lg border p-3 text-left ${detail?.id === job.id ? "border-cyan-300 bg-cyan-300/10" : "border-slate-700 bg-slate-950/60 hover:border-slate-500"}`}><span className={`h-2.5 w-2.5 rounded-full ${job.status === "completed" ? "bg-emerald-400" : job.status === "failed" ? "bg-rose-400" : job.status === "paused" ? "bg-amber-300" : job.status === "cancelled" ? "bg-slate-500" : "bg-cyan-300"}`} /><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{sourceName(job)}</p><p className="mt-1 text-xs capitalize text-slate-500">{functionLabel(job.functionType, job.functionOptions?.conciseRewrite)} · {job.status} · {phaseLabels[job.phase || ""] || job.phase || "waiting"}</p></div><ChevronRight className="h-4 w-4 text-slate-600" /></button>)}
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
              {!detail ? <div className="flex min-h-[500px] flex-col items-center justify-center text-center text-slate-500"><GitBranch className="mb-4 h-9 w-9 text-slate-700" /><p>Select a run or process a document.</p></div> : <>
                  <div className="mb-5 flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-2xl font-bold text-white">{detail.document?.title || detail.source?.title || sourceName(detail)}</h2><p className="mt-1 text-xs uppercase tracking-[.18em] text-slate-500">{functionLabel(detail.functionType, detail.functionOptions?.conciseRewrite)} · {detail.status}</p></div><span className="rounded-full border border-cyan-400/30 bg-cyan-400/10 px-3 py-1 text-xs font-semibold text-cyan-300">{phaseLabels[detail.phase || detail.status] || detail.phase || detail.status}</span></div>
                 {(detail.selectedChunkCount !== undefined || detail.selectedWordCount !== undefined) && <div className="mb-5 flex flex-wrap gap-x-6 gap-y-2 rounded-lg border border-cyan-400/20 bg-cyan-400/5 px-4 py-3 text-sm"><span><strong className="text-cyan-200">{(detail.selectedChunkCount || 0).toLocaleString()}</strong> selected sections</span><span><strong className="text-cyan-200">{(detail.selectedWordCount || 0).toLocaleString()}</strong> selected words</span>{detail.totalChunkCount !== undefined && <span className="text-slate-500">{detail.totalChunkCount.toLocaleString()} sections in document</span>}</div>}
                <div className="mb-5 rounded-lg border border-slate-700 bg-slate-950/70 p-4"><div className="mb-2 flex justify-between gap-4 text-sm"><span className="truncate text-slate-300">{detail.currentItem || (detail.status === "paused" ? "Checkpoint saved" : "Waiting for the next item…")}</span><span className="font-mono text-cyan-300">{Math.round(progress)}%</span></div><Progress value={progress} className="h-2 bg-slate-800" /><div className="mt-3 grid grid-cols-6 gap-1 text-center text-[9px] uppercase tracking-wide text-slate-600">{phases.map((phase) => <span key={phase} className={detail.phase === phase ? "font-bold text-cyan-300" : ""}>{phase.slice(0, 5)}</span>)}</div>{detail.progressTotal !== undefined && <p className="mt-2 text-xs text-slate-500">{detail.progressCompleted || 0} of {detail.progressTotal} items</p>}</div>

                {(detail.status === "failed" || detail.error || detail.failureDetails) && <div role="alert" className="mb-5 rounded-lg border border-rose-400/40 bg-rose-400/10 p-4"><p className="mb-1 flex items-center gap-2 font-semibold text-rose-200"><AlertCircle className="h-4 w-4" />Failure details</p><p className="whitespace-pre-wrap text-sm text-rose-200/80">{detail.failureDetails || detail.error || "The run did not finish."}</p></div>}
                {warnings.length > 0 && <div className="mb-5 rounded-lg border border-amber-300/40 bg-amber-300/10 p-4"><p className="mb-2 flex items-center gap-2 font-semibold text-amber-200"><ShieldAlert className="h-4 w-4" />Drift warnings ({warnings.length})</p><ul className="space-y-1 text-sm text-amber-100/80">{warnings.map((warning, index) => <li key={index}>• {readable(warning)}</li>)}</ul></div>}

                 {positionsText ? <>
                    <div className={`mb-4 rounded-lg border p-4 ${detail.positions?.resultStatus === "final" ? "border-emerald-400/30 bg-emerald-400/10" : "border-amber-300/40 bg-amber-300/10"}`}>
                      <p className={`font-bold ${detail.positions?.resultStatus === "final" ? "text-emerald-200" : "text-amber-100"}`}>{detail.positions?.resultStatus === "final" ? "Complete Positions" : "Partial Positions available now"}</p>
                      <p className="mt-1 text-sm text-slate-300">{(detail.positions?.completedSectionCount || detail.completedSectionCount || 0).toLocaleString()} of {(detail.selectedChunkCount || detail.selectedChunkIds?.length || 0).toLocaleString()} selected sections completed{detail.positions?.resultStatus === "final" ? "." : ". This saved output remains available if processing stops."}</p>
                    </div>
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div className="flex gap-2"><Button size="sm" variant="outline" onClick={copy} className="border-slate-600 bg-transparent"><Copy className="mr-1 h-3.5 w-3.5" />Copy {detail.positions?.resultStatus === "final" ? "all" : "partial"}</Button><Button size="sm" variant="outline" onClick={download} className="border-slate-600 bg-transparent"><Download className="mr-1 h-3.5 w-3.5" />Download {detail.positions?.resultStatus === "final" ? "TXT" : "partial TXT"}</Button></div><span className="text-xs text-slate-500">BIG DOC Positions</span></div>
                    <article className="max-h-[520px] overflow-y-auto whitespace-pre-wrap rounded-lg border border-slate-700 bg-slate-950/60 p-5 font-mono text-[14px] leading-7 text-slate-200">{positionsText}</article>
                   </> : rewriteText ? <>
                   <div className={`mb-4 rounded-lg border p-4 ${detail.rewrite?.resultStatus === "final" ? "border-emerald-400/30 bg-emerald-400/10" : "border-amber-300/40 bg-amber-300/10"}`}>
                      <p className={`font-bold ${detail.rewrite?.resultStatus === "final" ? "text-emerald-200" : "text-amber-100"}`}>{detail.rewrite?.resultStatus === "final" ? `Complete ${functionLabel(detail.functionType, detail.functionOptions?.conciseRewrite)}` : `Partial ${functionLabel(detail.functionType, detail.functionOptions?.conciseRewrite)} available now`}</p>
                     <p className="mt-1 text-sm text-slate-300">{(detail.rewrite?.completedSectionCount || detail.completedSectionCount || 0).toLocaleString()} of {(detail.selectedChunkCount || detail.selectedChunkIds?.length || 0).toLocaleString()} selected sections completed{detail.rewrite?.resultStatus === "final" ? "." : ". This saved output remains available if processing stops."}</p>
                   </div>
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div className="flex gap-2"><Button size="sm" variant="outline" onClick={copy} className="border-slate-600 bg-transparent"><Copy className="mr-1 h-3.5 w-3.5" />Copy {detail.rewrite?.resultStatus === "final" ? "all" : "partial"}</Button><Button size="sm" variant="outline" onClick={download} className="border-slate-600 bg-transparent"><Download className="mr-1 h-3.5 w-3.5" />Download {detail.rewrite?.resultStatus === "final" ? "TXT" : "partial TXT"}</Button></div><span className="text-xs text-slate-500">BIG DOC {functionLabel(detail.functionType, detail.functionOptions?.conciseRewrite)}</span></div>
                   <article className="max-h-[520px] overflow-y-auto whitespace-pre-wrap rounded-lg border border-slate-700 bg-slate-950/60 p-5 text-[15px] leading-7 text-slate-200">{rewriteText}</article>
                  </> : tree ? <>
                  <div className={`mb-4 rounded-lg border p-4 ${treeIsPartial ? "border-amber-300/40 bg-amber-300/10" : "border-emerald-400/30 bg-emerald-400/10"}`}>
                    <p className={`font-bold ${treeIsPartial ? "text-amber-100" : "text-emerald-200"}`}>{treeIsPartial ? "Partial Tractatus Tree available now" : "Complete Tractatus Tree"}</p>
                    <p className="mt-1 text-sm text-slate-300">{(tree.completedSectionCount || detail.completedSectionCount || 0).toLocaleString()} of {(detail.selectedChunkCount || 0).toLocaleString()} selected sections completed{treeIsPartial ? ". This saved output remains available if processing stops." : "."}</p>
                  </div>
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div className="flex gap-2"><Button size="sm" variant="outline" onClick={copy} className="border-slate-600 bg-transparent"><Copy className="mr-1 h-3.5 w-3.5" />Copy {treeIsPartial ? "partial" : "final"}</Button><Button size="sm" variant="outline" onClick={download} className="border-slate-600 bg-transparent"><Download className="mr-1 h-3.5 w-3.5" />Download {treeIsPartial ? "partial TXT" : "final TXT"}</Button></div><span className="text-xs text-slate-500">{tree.levels.reduce((sum, item) => sum + item.statements.length, 0)} propositions</span></div>
                  <div className="mb-4 grid grid-cols-6 gap-1">{[1, 2, 3, 4, 5, 6].map((number) => { const item = tree.levels.find((entry) => entry.level === number); return <button key={number} onClick={() => setLevel(number)} className={`rounded-md px-2 py-2 text-xs font-bold ${level === number ? "bg-cyan-300 text-slate-950" : "bg-slate-800 text-slate-400 hover:text-white"}`}>L{number}<span className="ml-1 opacity-60">({item?.statements.length || 0})</span></button>; })}</div>
                   <div className="max-h-[450px] overflow-y-auto pr-2">{activeLevel?.statements.length ? activeLevel.statements.map((statement) => <article key={statement.number} className="grid grid-cols-[auto_1fr] gap-4 border-b border-slate-800 py-4"><span className="font-mono text-sm font-bold text-cyan-300">{statement.number}</span><div><p className="text-[16px] leading-7 text-slate-200">{statement.text}</p>{statement.sources?.length ? <p className="mt-2 text-[11px] uppercase tracking-wider text-slate-600">{statement.sources.length} document passage{statement.sources.length === 1 ? "" : "s"}</p> : null}</div></article>) : <p className="rounded-lg border border-dashed border-slate-700 p-7 text-center text-sm text-slate-500">No propositions reported at cumulative level {level}.</p>}</div>
                 </> : studyGuideText ? <>
                   <div className={`mb-4 rounded-lg border p-4 ${detail.studyGuide?.resultStatus === "final" ? "border-emerald-400/30 bg-emerald-400/10" : "border-amber-300/40 bg-amber-300/10"}`}>
                     <p className={`font-bold ${detail.studyGuide?.resultStatus === "final" ? "text-emerald-200" : "text-amber-100"}`}>{detail.studyGuide?.resultStatus === "final" ? "Complete Study Guide" : "Partial Study Guide available now"}</p>
                     <p className="mt-1 text-sm text-slate-300">{(detail.studyGuide?.completedSectionCount || detail.completedSectionCount || 0).toLocaleString()} of {(detail.selectedChunkCount || 0).toLocaleString()} selected sections completed{detail.studyGuide?.resultStatus === "final" ? "." : ". This saved output remains available if processing stops."}</p>
                   </div>
                   <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div className="flex gap-2"><Button size="sm" variant="outline" onClick={copy} className="border-slate-600 bg-transparent"><Copy className="mr-1 h-3.5 w-3.5" />Copy {detail.studyGuide?.resultStatus === "final" ? "all" : "partial"}</Button><Button size="sm" variant="outline" onClick={download} className="border-slate-600 bg-transparent"><Download className="mr-1 h-3.5 w-3.5" />Download {detail.studyGuide?.resultStatus === "final" ? "TXT" : "partial TXT"}</Button></div><span className="text-xs text-slate-500">BIG DOC Study Guide</span></div>
                   <article className="max-h-[520px] overflow-y-auto whitespace-pre-wrap rounded-lg border border-slate-700 bg-slate-950/60 p-5 text-[15px] leading-7 text-slate-200">{studyGuideText}</article>
                  </> : podcastScript ? <>
                    <div className={`mb-4 rounded-lg border p-4 ${detail.podcast?.resultStatus === "final" ? "border-emerald-400/30 bg-emerald-400/10" : "border-amber-300/40 bg-amber-300/10"}`}>
                      <p className={`font-bold ${detail.podcast?.resultStatus === "final" ? "text-emerald-200" : "text-amber-100"}`}>{detail.podcast?.resultStatus === "final" ? "Complete Podcast Series" : "Partial Podcast Series available now"}</p>
                      <p className="mt-1 text-sm text-slate-300">{(detail.podcast?.completedSectionCount || detail.completedSectionCount || 0).toLocaleString()} of {(detail.progressTotal || 0).toLocaleString()} episodes completed{detail.podcast?.resultStatus === "final" ? "." : ". Completed episodes remain saved if processing stops."}</p>
                    </div>
                    {!!detail.podcast?.segments?.length && <div className="mb-4 space-y-3">
                      {detail.podcast.segments.map((segment, index) => <div key={segment.audioHash || segment.ordinal} className="rounded-lg border border-purple-300/30 bg-purple-300/10 p-4">
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div><p className="flex items-center gap-2 font-semibold text-purple-100"><Volume2 className="h-4 w-4" />Episode {index + 1} of {detail.podcast?.segments?.length}</p><p className="mt-1 text-xs text-slate-400">{segment.sourceWordCount.toLocaleString()} source words</p></div><Button size="sm" variant="outline" onClick={() => downloadPodcastAudio(segment.audioUrl, segment.ordinal)} className="border-purple-300/50 bg-transparent text-purple-100"><Download className="mr-1 h-3.5 w-3.5" />Download episode</Button></div>
                        <audio controls preload="metadata" src={segment.audioUrl} className="w-full" />
                      </div>)}
                    </div>}
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={copy} className="border-slate-600 bg-transparent"><Copy className="mr-1 h-3.5 w-3.5" />Copy {detail.podcast?.resultStatus === "final" ? "series scripts" : "partial scripts"}</Button><Button size="sm" variant="outline" onClick={download} className="border-slate-600 bg-transparent"><Download className="mr-1 h-3.5 w-3.5" />Download scripts</Button></div><span className="text-xs text-slate-500">{detail.podcast?.segments?.length || 0} saved episodes</span></div>
                    <article className="max-h-[420px] overflow-y-auto whitespace-pre-wrap rounded-lg border border-slate-700 bg-slate-950/60 p-5 text-[15px] leading-7 text-slate-200">{podcastScript}</article>
                  </> : !["failed", "cancelled"].includes(detail.status) && <div className="rounded-lg border border-dashed border-slate-700 p-7 text-center text-sm text-slate-500">{["running", "queued"].includes(detail.status) && <Loader2 className="mx-auto mb-3 h-5 w-5 animate-spin text-cyan-300" />}{detail.functionType === "study-guide" ? "Building the first section… Partial output will appear as soon as one section is complete." : detail.functionType === "podcast" ? "Producing the first 2,500-word Podcast episode… It will appear as soon as it is saved." : detail.functionType === "rewrite" ? "Rewriting the first selected section… Partial output will appear as soon as one section is complete." : detail.functionType === "positions" ? "Extracting Positions from the first selected section… Partial output will appear as soon as one section is complete." : "Building the first section… A partial tree will appear as soon as one section is complete."}</div>}

                 {(detail.result?.audit || detail.auditRecord) && <div className="mt-5 rounded-lg border border-emerald-400/20 bg-emerald-400/5 p-4"><p className="mb-3 flex items-center gap-2 font-semibold text-emerald-300"><CheckCircle2 className="h-4 w-4" />Audit</p>{detail.auditRecord ? <><div className="grid gap-3 sm:grid-cols-3"><div><p className="truncate font-mono text-sm" title={detail.auditRecord.source_hash}>{detail.auditRecord.source_hash || "—"}</p><p className="text-xs text-slate-500">document hash</p></div><div><p className="truncate font-mono text-sm" title={detail.auditRecord.root_hash}>{detail.auditRecord.root_hash || "—"}</p><p className="text-xs text-slate-500">tree hash</p></div><div><p className="font-mono text-sm">{detail.auditRecord.pipeline_version || "—"}</p><p className="text-xs text-slate-500">pipeline</p></div></div><div className="mt-3 flex flex-wrap gap-2">{Object.entries(detail.auditRecord.invariants || {}).map(([name, passed]) => <span key={name} className={`rounded-full px-2 py-1 text-[11px] ${passed ? "bg-emerald-400/10 text-emerald-300" : "bg-rose-400/10 text-rose-300"}`}>{name}: {String(passed)}</span>)}</div></> : <div className="grid gap-3 sm:grid-cols-4"><div><p className="font-mono text-xl">{detail.result?.audit?.coverage ?? "—"}{detail.result?.audit?.coverage !== undefined ? "%" : ""}</p><p className="text-xs text-slate-500">coverage</p></div><div><p className="font-mono text-xl">{detail.result?.audit?.conflicts?.length ?? "—"}</p><p className="text-xs text-slate-500">conflicts</p></div><div><p className="font-mono text-xl">{detail.result?.audit?.gaps?.length ?? "—"}</p><p className="text-xs text-slate-500">gaps</p></div><div><p className="font-mono text-xl">{detail.result?.audit?.repairedBranches ?? "—"}</p><p className="text-xs text-slate-500">repairs</p></div></div>}</div>}
                <div className="mt-5"><p className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-400">Event log</p>{detail.events?.length ? <ol className="max-h-52 space-y-2 overflow-y-auto border-l border-slate-700 pl-4">{detail.events.map((event, index) => <li key={`${event.timestamp || event.createdAt || ""}-${index}`} className="text-sm"><div className="flex flex-wrap items-baseline gap-2"><span className="font-semibold text-slate-300">{event.message || event.type || event.phase || "Run event"}</span>{(event.timestamp || event.createdAt) && <time className="text-[11px] text-slate-600">{new Date(event.timestamp || event.createdAt || "").toLocaleString()}</time>}</div>{event.details != null && <p className="mt-1 whitespace-pre-wrap text-xs text-slate-500">{readable(event.details)}</p>}</li>)}</ol> : <p className="text-sm text-slate-600">No events reported yet.</p>}</div>
              </>}
            </CardContent>
          </Card>
        </section>
      </div>

      <Dialog open={rewriteDialogOpen} onOpenChange={setRewriteDialogOpen}>
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto bg-white text-gray-900">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-xl">
              <FileEdit className="h-5 w-5" />
              {functionType === "concise-rewrite" ? "Concise Rewrite" : "Rewrite Content"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="rounded-lg border border-gray-200 p-5">
              <p className="flex items-center gap-2 text-sm font-semibold"><Wand2 className="h-4 w-4" />Content Source</p>
              <div className="mt-3 rounded-md bg-gray-50 p-3">
                <p className="text-sm font-medium">{functionType === "concise-rewrite" ? `Complete book · ${chunks.length.toLocaleString()} sections · ${(openDocument?.wordCount || selectedWords).toLocaleString()} words` : `${selectedChunkIds.size.toLocaleString()} selected section${selectedChunkIds.size === 1 ? "" : "s"} · ${selectedWords.toLocaleString()} words`}</p>
                <p className="mt-1 text-xs text-gray-500">{openDocument?.title || "BIG DOC"}</p>
                {functionType === "concise-rewrite" && <p className="mt-2 text-sm font-semibold text-blue-700">{openDocument?.pageCountIsEstimate ? "Estimated" : "Detected"} {concisePageCount.toLocaleString()} pages · {conciseFactor}:1 compression · about {conciseTargetPages.toLocaleString()} output pages</p>}
              </div>
            </div>
            <div className="rounded-lg border border-gray-200 p-5">
              <label htmlFor="big-doc-rewrite-instructions" className="text-sm font-semibold">{functionType === "concise-rewrite" ? "Optional additional directions" : "Rewrite Instructions"}</label>
              <Textarea
                id="big-doc-rewrite-instructions"
                autoFocus
                value={rewriteInstructions}
                onChange={(event) => setRewriteInstructions(event.target.value)}
                placeholder={functionType === "concise-rewrite"
                  ? "Add optional guidance. The complete book and target compression will still be preserved."
                  : "Describe how you want the selected sections rewritten. Example: “Make this more concise and academic,” “Rewrite in simple language for beginners,” or “Convert to bullet points.”"}
                className="mt-3 min-h-32 resize-y border-gray-300 bg-white text-gray-900 placeholder:text-gray-500"
              />
              <p className="mt-3 text-xs text-gray-500">{functionType === "concise-rewrite"
                ? "The rewrite keeps the book's chapter sequence, key arguments, essential evidence, definitions, qualifications, and conclusions while removing repetition and padding. It is not a general summary."
                : "Leave blank for a thorough section-by-section academic summary that preserves key arguments, examples, and logical flow."}</p>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 pt-4">
              <Button type="button" variant="outline" onClick={() => setRewriteDialogOpen(false)}>Close</Button>
              <Button
                type="button"
                disabled={working || selectedChunkIds.size === 0 || !openSourceId}
                onClick={() => {
                  if (!openSourceId) return;
                  setRewriteDialogOpen(false);
                  void start(openSourceId);
                }}
                className="bg-blue-600 text-white hover:bg-blue-700"
              >
                {working ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Wand2 className="mr-2 h-4 w-4" />}
                {functionType === "concise-rewrite" ? "Start Concise Rewrite" : "Start Rewrite"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </main>
  );
}