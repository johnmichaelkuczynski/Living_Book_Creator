import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, CheckCircle2, XCircle, AlertTriangle, MinusCircle, Play, Home as HomeIcon } from "lucide-react";

type CheckStatus = "pass" | "fail" | "warn" | "skip";

interface DiagnosticCheck {
  id: string;
  category: string;
  name: string;
  status: CheckStatus;
  message: string;
  durationMs: number;
  detail?: string;
}

interface DiagnosticReport {
  startedAt: string;
  finishedAt: string;
  totalDurationMs: number;
  summary: { pass: number; fail: number; warn: number; skip: number; total: number };
  checks: DiagnosticCheck[];
}

function StatusIcon({ status }: { status: CheckStatus }) {
  if (status === "pass") return <CheckCircle2 className="w-5 h-5 text-green-600" />;
  if (status === "fail") return <XCircle className="w-5 h-5 text-red-600" />;
  if (status === "warn") return <AlertTriangle className="w-5 h-5 text-amber-500" />;
  return <MinusCircle className="w-5 h-5 text-gray-400" />;
}

function statusBadge(status: CheckStatus) {
  const map: Record<CheckStatus, string> = {
    pass: "bg-green-100 text-green-800 border-green-300",
    fail: "bg-red-100 text-red-800 border-red-300",
    warn: "bg-amber-100 text-amber-800 border-amber-300",
    skip: "bg-gray-100 text-gray-700 border-gray-300",
  };
  return map[status];
}

export default function DiagnosticPage() {
  const [running, setRunning] = useState(false);
  const [report, setReport] = useState<DiagnosticReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  const runDiagnostic = async () => {
    setRunning(true);
    setError(null);
    setReport(null);
    try {
      const r = await fetch("/api/diagnostics/run", { method: "POST" });
      if (!r.ok) throw new Error(`HTTP ${r.status}: ${await r.text()}`);
      const data = (await r.json()) as DiagnosticReport;
      setReport(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setRunning(false);
    }
  };

  const grouped = report
    ? report.checks.reduce<Record<string, DiagnosticCheck[]>>((acc, c) => {
        (acc[c.category] ||= []).push(c);
        return acc;
      }, {})
    : {};

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
                <Play className="w-4 h-4 text-white" />
              </div>
              <h1 className="text-xl font-semibold text-gray-900">Diagnostic Console</h1>
            </div>
            <div className="flex items-center space-x-3">
              <Button
                variant="outline"
                onClick={() => (window.location.href = "/")}
                data-testid="button-home"
              >
                <HomeIcon className="w-4 h-4 mr-2" />
                Home
              </Button>
              <Button
                onClick={runDiagnostic}
                disabled={running}
                data-testid="button-run-diagnostic"
              >
                {running ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Running…
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 mr-2" />
                    Run Full Diagnostic
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>About this diagnostic</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-gray-700 space-y-2">
            <p>
              This runs an end-to-end self-check of the application. It does <strong>not</strong> evaluate
              the quality of AI-generated content — it verifies the <strong>formal properties</strong> of
              the system.
            </p>
            <ul className="list-disc pl-5 space-y-1">
              <li><strong>System</strong> — environment variables, database connection, table reachability.</li>
              <li><strong>AI Providers</strong> — live "say OK" pings to Grok, OpenAI, Anthropic, DeepSeek, Perplexity.</li>
              <li><strong>Functional</strong> — actual HTTP calls to the app's own endpoints (upload, fetch, format, chat, study guide, test, outline, two-doc compare, visitor workspaces, session messages) to confirm submit / next-module-style flows respond correctly.</li>
            </ul>
            <p className="text-xs text-gray-500">
              A run takes ~10–60 seconds depending on provider response times. Each AI provider call is
              kept tiny (5 tokens) to minimize cost.
            </p>
          </CardContent>
        </Card>

        {!report && !running && !error && (
          <div className="text-center text-gray-500 py-12" data-testid="text-no-results">
            Press <strong>Run Full Diagnostic</strong> to begin.
          </div>
        )}

        {running && (
          <div className="text-center text-gray-600 py-12" data-testid="status-running">
            <Loader2 className="w-8 h-8 animate-spin mx-auto mb-3 text-primary" />
            Running checks across system, providers, and functional endpoints…
          </div>
        )}

        {error && (
          <Card className="border-red-300">
            <CardContent className="pt-6">
              <div className="flex items-start gap-3 text-red-700">
                <XCircle className="w-5 h-5 mt-0.5" />
                <div>
                  <div className="font-semibold">Diagnostic failed to run</div>
                  <div className="text-sm mt-1" data-testid="text-error">{error}</div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {report && (
          <>
            <Card>
              <CardHeader>
                <CardTitle>Summary</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  <div className="p-3 rounded border bg-green-50 border-green-200">
                    <div className="text-xs uppercase text-green-700">Passed</div>
                    <div className="text-2xl font-bold text-green-800" data-testid="summary-pass">{report.summary.pass}</div>
                  </div>
                  <div className="p-3 rounded border bg-red-50 border-red-200">
                    <div className="text-xs uppercase text-red-700">Failed</div>
                    <div className="text-2xl font-bold text-red-800" data-testid="summary-fail">{report.summary.fail}</div>
                  </div>
                  <div className="p-3 rounded border bg-amber-50 border-amber-200">
                    <div className="text-xs uppercase text-amber-700">Warnings</div>
                    <div className="text-2xl font-bold text-amber-800" data-testid="summary-warn">{report.summary.warn}</div>
                  </div>
                  <div className="p-3 rounded border bg-gray-50 border-gray-200">
                    <div className="text-xs uppercase text-gray-700">Skipped</div>
                    <div className="text-2xl font-bold text-gray-800" data-testid="summary-skip">{report.summary.skip}</div>
                  </div>
                  <div className="p-3 rounded border bg-blue-50 border-blue-200">
                    <div className="text-xs uppercase text-blue-700">Total</div>
                    <div className="text-2xl font-bold text-blue-800" data-testid="summary-total">{report.summary.total}</div>
                  </div>
                </div>
                <div className="mt-3 text-xs text-gray-500">
                  Completed in {(report.totalDurationMs / 1000).toFixed(1)}s · finished at {new Date(report.finishedAt).toLocaleTimeString()}
                </div>
              </CardContent>
            </Card>

            {Object.entries(grouped).map(([category, checks]) => (
              <Card key={category}>
                <CardHeader>
                  <CardTitle className="text-base">{category}</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    {checks.map((c) => (
                      <div
                        key={c.id}
                        className="flex items-start justify-between gap-3 p-3 border rounded hover:bg-gray-50"
                        data-testid={`check-${c.id}`}
                      >
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                          <div className="mt-0.5"><StatusIcon status={c.status} /></div>
                          <div className="min-w-0 flex-1">
                            <div className="font-medium text-sm text-gray-900 truncate">{c.name}</div>
                            <div className="text-xs text-gray-600 break-words">{c.message}</div>
                            {c.detail && (
                              <div className="text-xs text-gray-400 mt-0.5 font-mono break-all">{c.detail}</div>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-xs text-gray-500">{c.durationMs}ms</span>
                          <Badge variant="outline" className={statusBadge(c.status)}>
                            {c.status.toUpperCase()}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ))}
          </>
        )}
      </main>
    </div>
  );
}
