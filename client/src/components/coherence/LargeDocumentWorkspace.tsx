import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Download,
  FileText,
  GripHorizontal,
  Loader2,
  Minimize2,
  Play,
  RotateCcw,
  Square,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

export type CoherenceOperation =
  | "rewrite"
  | "podcast"
  | "test"
  | "outline"
  | "study-guide"
  | "literature-review"
  | "summary"
  | "thesis-analysis"
  | "diagram"
  | "document-chat"
  | "query"
  | "tractatus-tree"
  | "synthesize";

export interface CoherenceDocument {
  id: string | number;
  originalName: string;
  totalWords: number;
  chunkCount: number;
}

interface CoherencePlanResponse {
  order?: string[];
  segments?: number;
  estimatedModelCalls?: number;
  estimatedSeconds?: number;
  warning?: string;
}

interface CoherenceJobResponse {
  jobId?: string;
  id?: string;
  status?: "planned" | "skeleton" | "processing" | "synthesizing" | "cancelling" | "complete" | "failed" | "cancelled"
    | "queued" | "running" | "completed";
  phase?: string;
  current?: number;
  total?: number;
  warnings?: string[];
  driftAlerts?: string[];
  excerpts?: string[];
  provenance?: Array<{ kind: string; unitId?: string | null; checksum: string; data?: Record<string, unknown> }>;
  output?: string;
  finalOutput?: string;
  error?: string;
}

interface JobState {
  id: string;
  status: NonNullable<CoherenceJobResponse["status"]>;
  phase: string;
  current: number;
  total: number;
  warnings: string[];
  driftAlerts: string[];
  excerpts: string[];
  provenance: Array<{ kind: string; unitId?: string | null; checksum: string; data?: Record<string, unknown> }>;
  output: string;
}

export interface LargeDocumentWorkspaceProps {
  document: CoherenceDocument;
  defaultOperation?: CoherenceOperation;
  secondaryDocument?: CoherenceDocument;
  openRequest?: number;
  initialInstruction?: string;
}

const operations: Array<{ value: CoherenceOperation; label: string }> = [
  { value: "rewrite", label: "Rewrite" },
  { value: "podcast", label: "Podcast" },
  { value: "test", label: "Test" },
  { value: "outline", label: "Outline" },
  { value: "study-guide", label: "Study guide" },
  { value: "literature-review", label: "Literature review" },
  { value: "summary", label: "Summary" },
  { value: "thesis-analysis", label: "Thesis analysis" },
  { value: "diagram", label: "Diagram" },
  { value: "document-chat", label: "Document chat" },
  { value: "query", label: "Query" },
  { value: "tractatus-tree", label: "Tractatus Tree" },
  { value: "synthesize", label: "Synthesize" },
];

const LARGE_DOCUMENT_WORDS = 50_000;

function friendlyError(response: Response) {
  if (response.status === 401 || response.status === 403) return "This request is not available right now. Please try again in a moment.";
  if (response.status === 404) return "This document is no longer available. Please upload it again.";
  if (response.status === 413) return "This range is too large to process at once. Try a smaller range.";
  if (response.status >= 500) return "The coherence service is temporarily unavailable. Please try again shortly.";
  return "We could not complete that request. Please check the range and try again.";
}

function normalizeStatus(status?: CoherenceJobResponse["status"]): JobState["status"] {
  switch (status) {
    case "planned":
    case "skeleton":
    case "queued":
      return "queued";
    case "processing":
    case "synthesizing":
    case "cancelling":
    case "running":
      return "running";
    case "complete":
    case "completed":
      return "completed";
    case "failed":
    case "cancelled":
      return status;
    default:
      return "queued";
  }
}

function normalizeJob(data: CoherenceJobResponse, previous?: JobState): JobState | null {
  const id = data.jobId || data.id || previous?.id;
  if (!id) return null;
  return {
    id,
    status: data.status ? normalizeStatus(data.status) : previous?.status || "queued",
    phase: data.phase || previous?.phase || "Preparing document",
    current: data.current ?? previous?.current ?? 0,
    total: data.total ?? previous?.total ?? 0,
    warnings: data.warnings || previous?.warnings || [],
    driftAlerts: data.driftAlerts || previous?.driftAlerts || [],
    excerpts: data.excerpts || previous?.excerpts || [],
    provenance: data.provenance || previous?.provenance || [],
    output: data.finalOutput ?? data.output ?? previous?.output ?? "",
  };
}

export default function LargeDocumentWorkspace({
  document: sourceDocument,
  defaultOperation = "rewrite",
  secondaryDocument,
  openRequest,
  initialInstruction = "",
}: LargeDocumentWorkspaceProps) {
  const [open, setOpen] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [operation, setOperation] = useState<CoherenceOperation>(defaultOperation);
  const [provider, setProvider] = useState("openai");
  const [scope, setScope] = useState<"whole" | "range">("whole");
  const [fromSegment, setFromSegment] = useState(1);
  const [toSegment, setToSegment] = useState(Math.max(1, sourceDocument.chunkCount));
  const [instruction, setInstruction] = useState("");
  const [plan, setPlan] = useState<CoherencePlanResponse | null>(null);
  const [planLoading, setPlanLoading] = useState(false);
  const [job, setJob] = useState<JobState | null>(null);
  const [error, setError] = useState("");
  const [position, setPosition] = useState({ x: 24, y: 24 });
  const dragRef = useRef<{ startX: number; startY: number; originX: number; originY: number } | null>(null);
  const isComposite = Boolean(secondaryDocument);
  const totalWords = sourceDocument.totalWords + (secondaryDocument?.totalWords || 0);
  const totalSegments = sourceDocument.chunkCount + (secondaryDocument?.chunkCount || 0);
  const operationLabel = operations.find(item => item.value === operation)?.label ?? "operation";

  useEffect(() => {
    if (openRequest === undefined) return;
    setOperation(defaultOperation);
    setInstruction(initialInstruction);
    setOpen(true);
    setMinimized(false);
  }, [defaultOperation, initialInstruction, openRequest]);

  const selectedSegments = isComposite
    ? Math.max(1, totalSegments)
    : scope === "whole"
    ? Math.max(1, sourceDocument.chunkCount)
    : Math.max(1, toSegment - fromSegment + 1);
  const isActive = job?.status === "queued" || job?.status === "running";
  const downloadOutput = () => {
    if (!job?.output) return;
    const filenameBase = sourceDocument.originalName.replace(/\.[^.]+$/, "").replace(/[^\w.-]+/g, "_") || "document";
    const blob = new Blob([job.output], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = window.document.createElement("a");
    link.href = url;
    link.download = `${filenameBase}-${operation}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };
  const needsInstruction = operation === "query" || operation === "document-chat";
  const fallbackPlan = useMemo(() => ({
    order: ["Map document", `Process ${selectedSegments} segment${selectedSegments === 1 ? "" : "s"}`, "Check coherence", "Compose result"],
    segments: selectedSegments,
    estimatedModelCalls: Math.max(2, selectedSegments * 2 + 1),
    estimatedSeconds: Math.max(20, selectedSegments * 18),
    warning: totalWords >= LARGE_DOCUMENT_WORDS
      ? "Large document: smaller ranges reduce wait time and improve continuity."
      : undefined,
  }), [selectedSegments, totalWords]);
  const displayedPlan = plan || fallbackPlan;

  const requestPlan = useCallback(async () => {
    setPlanLoading(true);
    try {
      const response = await fetch(isComposite ? "/api/coherence/compare/plan" : `/api/documents/${encodeURIComponent(String(sourceDocument.id))}/coherence/plan`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(isComposite ? {
          documentIds: [sourceDocument.id, secondaryDocument!.id],
          operation,
          instruction: instruction.trim() || undefined,
          provider,
        } : {
          operation,
          provider,
          scope: scope === "whole" ? { type: "whole" } : { type: "range", fromSegment, toSegment },
          instruction: instruction.trim() || undefined,
        }),
      });
      if (!response.ok) throw new Error("plan");
      setPlan(await response.json() as CoherencePlanResponse);
    } catch {
      // The transparent local estimate remains useful when a server has not exposed planning yet.
      setPlan(null);
    } finally {
      setPlanLoading(false);
    }
  }, [fromSegment, instruction, isComposite, operation, provider, scope, secondaryDocument?.id, sourceDocument.id, toSegment]);

  useEffect(() => {
    if (!open || isActive) return;
    const timer = window.setTimeout(() => { void requestPlan(); }, 300);
    return () => window.clearTimeout(timer);
  }, [open, isActive, requestPlan]);

  useEffect(() => {
    if (!job || !isActive) return;
    let cancelled = false;
    const poll = async () => {
      try {
        const response = await fetch(`/api/coherence/jobs/${encodeURIComponent(job.id)}`);
        if (!response.ok) throw new Error("poll");
        const data = await response.json() as CoherenceJobResponse;
        if (!cancelled) setJob(previous => normalizeJob(data, previous || undefined));
      } catch {
        if (!cancelled) setError("Progress updates are temporarily unavailable. Your work may still be continuing.");
      }
    };
    void poll();
    const interval = window.setInterval(() => { void poll(); }, 1250);
    return () => { cancelled = true; window.clearInterval(interval); };
  }, [isActive, job?.id]);

  const start = async () => {
    if (needsInstruction && !instruction.trim()) {
      setError("Add a question or instruction before starting.");
      return;
    }
    setError("");
    try {
      const response = await fetch(isComposite ? "/api/coherence/compare" : `/api/documents/${encodeURIComponent(String(sourceDocument.id))}/coherence`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(isComposite ? {
          documentIds: [sourceDocument.id, secondaryDocument!.id],
          operation,
          instruction: instruction.trim() || undefined,
          provider,
        } : {
          operation,
          provider,
          scope: scope === "whole" ? { type: "whole" } : { type: "range", fromSegment, toSegment },
          instruction: instruction.trim() || undefined,
        }),
      });
      if (!response.ok) throw new Error(friendlyError(response));
      const data = await response.json() as CoherenceJobResponse;
      const next = normalizeJob(data);
      if (!next) throw new Error("The job could not be started. Please try again.");
      setJob(next);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The job could not be started. Please try again.");
    }
  };

  const jobAction = async (action: "cancel" | "resume") => {
    if (!job) return;
    setError("");
    try {
      const response = await fetch(`/api/coherence/jobs/${encodeURIComponent(job.id)}/${action}`, { method: "POST" });
      if (!response.ok) throw new Error(friendlyError(response));
      const data = await response.json() as CoherenceJobResponse;
      setJob(previous => normalizeJob(data, previous || undefined));
    } catch {
      setError(action === "cancel" ? "We could not cancel this job. Please try again." : "We could not resume this job. Please try again.");
    }
  };

  const onDragStart = (event: React.MouseEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest("button")) return;
    dragRef.current = { startX: event.clientX, startY: event.clientY, originX: position.x, originY: position.y };
    const move = (moveEvent: MouseEvent) => {
      if (!dragRef.current) return;
      setPosition({ x: Math.max(0, dragRef.current.originX + moveEvent.clientX - dragRef.current.startX), y: Math.max(0, dragRef.current.originY + moveEvent.clientY - dragRef.current.startY) });
    };
    const stop = () => { dragRef.current = null; window.removeEventListener("mousemove", move); };
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", stop, { once: true });
  };

  if (!open) {
    return (
      <Button variant="outline" size="sm" onClick={() => setOpen(true)} data-testid="button-open-coherence-workspace">
        <FileText className="w-4 h-4" /> Coherence workspace
      </Button>
    );
  }

  const progress = job?.total ? Math.min(100, Math.round((job.current / job.total) * 100)) : 0;
  const canRetry = job?.status === "failed" || job?.status === "cancelled";
  return (
    <section
      className="fixed z-50 flex min-h-[220px] min-w-[320px] max-w-[calc(100vw-16px)] flex-col overflow-auto rounded-lg border border-gray-200 bg-white shadow-xl"
      style={{ left: position.x, top: position.y, width: 500, height: minimized ? "auto" : 620, resize: minimized ? "none" : "both" }}
      aria-label="Large document coherence workspace"
      data-testid="coherence-workspace"
    >
      <div
        className="flex cursor-move items-center justify-between border-b bg-gradient-to-r from-blue-50 to-indigo-50 px-3 py-2"
        onMouseDown={onDragStart}
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft") setPosition(p => ({ ...p, x: Math.max(0, p.x - 10) }));
          if (event.key === "ArrowRight") setPosition(p => ({ ...p, x: p.x + 10 }));
          if (event.key === "ArrowUp") setPosition(p => ({ ...p, y: Math.max(0, p.y - 10) }));
          if (event.key === "ArrowDown") setPosition(p => ({ ...p, y: p.y + 10 }));
        }}
        tabIndex={0}
        role="toolbar"
        aria-label="Drag workspace with arrow keys"
      >
        <div className="flex min-w-0 items-center gap-2"><GripHorizontal className="h-4 w-4 text-gray-400" /><span className="truncate font-semibold text-gray-900">Large-document coherence</span></div>
        <div className="flex gap-1">
          <Button variant="ghost" size="icon" onClick={() => setMinimized(value => !value)} aria-label={minimized ? "Restore workspace" : "Minimize workspace"} data-testid="button-minimize-coherence"><Minimize2 /></Button>
          <Button variant="ghost" size="icon" onClick={() => setOpen(false)} aria-label="Close workspace" data-testid="button-close-coherence"><X /></Button>
        </div>
      </div>
      {!minimized && <div className="space-y-4 overflow-auto p-4">
        <div className="rounded-md border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900">
          <strong className="block">{sourceDocument.originalName}{secondaryDocument ? ` + ${secondaryDocument.originalName}` : ""}</strong>
          {totalWords.toLocaleString()} words · {totalSegments} segments
          {totalWords >= LARGE_DOCUMENT_WORDS && <p className="mt-2 flex gap-2"><AlertTriangle className="h-4 w-4 shrink-0" />For very large files, use smaller ranges when possible. TXT files generally provide the most reliable processing.</p>}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-medium text-gray-700">Operation
            <Select value={operation} onValueChange={(value) => setOperation(value as CoherenceOperation)}>
              <SelectTrigger className="mt-1" data-testid="select-coherence-operation"><SelectValue /></SelectTrigger>
              <SelectContent>{operations.filter(item => isComposite || item.value !== "synthesize").map(item => <SelectItem value={item.value} key={item.value}>{item.label}</SelectItem>)}</SelectContent>
            </Select>
          </label>
          <label className="text-sm font-medium text-gray-700">Model
            <Select value={provider} onValueChange={setProvider}>
              <SelectTrigger className="mt-1" data-testid="select-coherence-provider"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="openai">ZHI 1</SelectItem>
                <SelectItem value="anthropic">ZHI 2</SelectItem>
                <SelectItem value="deepseek">ZHI 3</SelectItem>
                <SelectItem value="perplexity">ZHI 4</SelectItem>
                <SelectItem value="grok">ZHI 5</SelectItem>
              </SelectContent>
            </Select>
          </label>
          {!isComposite && <fieldset className="rounded-md border p-2 text-sm"><legend className="px-1 font-medium">Scope</legend>
            <label className="mr-3"><input className="mr-1" type="radio" checked={scope === "whole"} onChange={() => setScope("whole")} data-testid="radio-scope-whole" />Whole document</label>
            <label><input className="mr-1" type="radio" checked={scope === "range"} onChange={() => setScope("range")} data-testid="radio-scope-range" />Segment range</label>
          </fieldset>}
        </div>
        {!isComposite && scope === "range" && <div className="grid grid-cols-2 gap-3">
          <label className="text-sm">From segment<input className="mt-1 h-10 w-full rounded-md border px-3" type="number" min={1} max={sourceDocument.chunkCount} value={fromSegment} onChange={e => setFromSegment(Math.max(1, Number(e.target.value)))} data-testid="input-segment-from" /></label>
          <label className="text-sm">To segment<input className="mt-1 h-10 w-full rounded-md border px-3" type="number" min={fromSegment} max={sourceDocument.chunkCount} value={toSegment} onChange={e => setToSegment(Math.max(fromSegment, Number(e.target.value)))} data-testid="input-segment-to" /></label>
        </div>}
        <label className="block text-sm font-medium text-gray-700">{needsInstruction ? "Question or instruction" : "Optional instruction"}
          <Textarea className="mt-1 min-h-[76px]" value={instruction} onChange={e => setInstruction(e.target.value)} placeholder={needsInstruction ? "What would you like to know?" : "Add constraints, audience, or emphasis…"} data-testid="input-coherence-instruction" />
        </label>
        <div className="rounded-md border bg-gray-50 p-3 text-sm" data-testid="coherence-plan">
          <div className="mb-1 flex justify-between font-medium"><span>Processing plan</span>{planLoading && <Loader2 className="h-4 w-4 animate-spin" />}</div>
          <p className="text-gray-600">{(displayedPlan.order || []).join(" → ")}</p>
          <p className="mt-1 text-gray-600">{displayedPlan.segments ?? selectedSegments} segments · about {displayedPlan.estimatedModelCalls ?? "—"} model calls · about {displayedPlan.estimatedSeconds ? `${Math.ceil(displayedPlan.estimatedSeconds / 60)} min` : "—"}</p>
          {displayedPlan.warning && <p className="mt-2 text-amber-700">{displayedPlan.warning}</p>}
        </div>
        {error && <p className="rounded-md bg-red-50 p-3 text-sm text-red-800" role="alert" data-testid="coherence-error">{error}</p>}
        {job && <div className="space-y-2 rounded-md border p-3" aria-live="polite" data-testid="coherence-progress">
          <div className="flex justify-between text-sm font-medium"><span>{job.phase}</span><span>{job.total ? `${job.current}/${job.total}` : job.status === "completed" ? "Complete" : job.status}</span></div>
          <Progress value={progress} />
          {job.warnings.concat(job.driftAlerts).map((notice, index) => <p key={`${notice}-${index}`} className="text-xs text-amber-700"><AlertTriangle className="mr-1 inline h-3 w-3" />{notice}</p>)}
          {job.excerpts.map((excerpt, index) => <p key={`${excerpt}-${index}`} className="border-l-2 border-blue-300 pl-2 text-sm text-gray-600">{excerpt}</p>)}
          {job.provenance.length > 0 && <details className="rounded border bg-gray-50 p-2 text-xs text-gray-600" data-testid="coherence-provenance">
            <summary className="cursor-pointer font-medium">Provenance · {job.provenance.length} recent artifacts</summary>
            {job.provenance.map((item, index) => <div key={`${item.checksum}-${index}`} className="mt-1 border-t pt-1">
              {item.kind} · {item.checksum.slice(0, 12)}
              {Array.isArray(item.data?.source) && <span> · {(item.data.source as Array<{ documentId: number; segmentIndex: number }>).map(source => `doc ${source.documentId} segment ${source.segmentIndex + 1}`).join(", ")}</span>}
            </div>)}
          </details>}
          {job.output && <pre className="max-h-48 overflow-auto whitespace-pre-wrap rounded bg-gray-50 p-3 text-sm" data-testid="coherence-final-output">{job.output}</pre>}
        </div>}
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => void start()} disabled={isActive} title={`Run ${operationLabel.toLowerCase()} using the current settings`} data-testid="button-start-coherence">
            <Play />{job?.status === "completed" ? "Run again" : `Run ${operationLabel}`}
          </Button>
          {job?.status === "completed" && job.output && <Button variant="outline" onClick={downloadOutput} data-testid="button-download-coherence">
            <Download />Download result
          </Button>}
          {isActive && <Button variant="outline" onClick={() => void jobAction("cancel")} data-testid="button-cancel-coherence"><Square />Cancel</Button>}
          {canRetry && <Button variant="outline" onClick={() => void jobAction("resume")} data-testid="button-resume-coherence"><RotateCcw />{job.status === "failed" ? "Retry" : "Resume"}</Button>}
          <Button variant="ghost" size="sm" onClick={() => setMinimized(true)} data-testid="button-hide-coherence"><ChevronDown />Hide</Button>
        </div>
      </div>}
      {minimized && <button className="flex items-center gap-2 px-4 py-2 text-left text-sm text-gray-600 hover:bg-gray-50" onClick={() => setMinimized(false)} data-testid="button-restore-coherence"><ChevronUp className="h-4 w-4" />{isActive ? `${job?.phase || "Working"}…` : "Restore workspace"}</button>}
    </section>
  );
}