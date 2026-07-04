import { useState, useEffect } from "react";
import { Dialog, DraggableDialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { X, Download, Copy, Loader2 } from "lucide-react";

interface DocumentAnalysis {
  title: string;
  domain: string;
  centralThesis: string;
  conflationCriticized: {
    claim: string;
    quote: string;
  };
  distinctionRestored: {
    falseClaim: string;
    trueClaim: string;
    explanation: string;
  };
  whatGetsRedeemed: string;
  keyMechanism: {
    label: string;
    description: string;
    quote: string;
  };
  evaluationSummary: string;
}

interface StructuralParallel {
  element: string;
  documentA: string;
  documentB: string;
}

interface KeyDivergence {
  title: string;
  documentA: { label: string; description: string };
  documentB: { label: string; description: string };
}

interface ComparativeDiagram {
  titleA: string;
  titleB: string;
  sharedTemplate: {
    description: string;
    steps: string[];
  };
  documentAAnalysis: DocumentAnalysis;
  documentBAnalysis: DocumentAnalysis;
  structuralParallels: StructuralParallel[];
  keyDivergences: KeyDivergence[];
  synthesis: {
    masterPrinciple: string;
    explanation: string;
    applicationA: string;
    applicationB: string;
  };
}

interface ComparativeDiagramModalProps {
  isOpen: boolean;
  onClose: () => void;
  textA: string;
  textB: string;
  titleA: string;
  titleB: string;
}

export default function ComparativeDiagramModal({
  isOpen,
  onClose,
  textA,
  textB,
  titleA,
  titleB
}: ComparativeDiagramModalProps) {
  const [diagram, setDiagram] = useState<ComparativeDiagram | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    if (isOpen && textA && textB && !diagram) {
      generateDiagram();
    }
  }, [isOpen, textA, textB]);

  useEffect(() => {
    if (!isOpen) {
      setDiagram(null);
      setError(null);
    }
  }, [isOpen]);

  const generateDiagram = async () => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/generate-comparative-diagram', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ textA, textB, titleA, titleB })
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to generate comparative diagram');
      }

      const data = await response.json();

      if (!data.diagram) {
        throw new Error('No diagram data received');
      }

      const parsedDiagram = JSON.parse(data.diagram);
      setDiagram(parsedDiagram);
    } catch (err) {
      console.error('Error generating diagram:', err);
      const message = err instanceof Error ? err.message : 'Failed to generate comparative diagram';
      setError(`${message}. Please try again.`);
    } finally {
      setIsLoading(false);
    }
  };

  const formatDiagramAsText = (d: ComparativeDiagram): string => {
    let text = `COMPARATIVE ANALYSIS: ${d.titleA} vs. ${d.titleB}\n`;
    text += `${'='.repeat(60)}\n\n`;

    text += `SHARED ARGUMENTATIVE TEMPLATE\n`;
    text += `${'-'.repeat(40)}\n`;
    text += `${d.sharedTemplate.description}\n\n`;
    d.sharedTemplate.steps.forEach((step, i) => {
      text += `${i + 1}. ${step}\n`;
    });
    text += `\n`;

    text += `DOCUMENT A: ${d.documentAAnalysis.title}\n`;
    text += `${'-'.repeat(40)}\n`;
    text += `Domain: ${d.documentAAnalysis.domain}\n`;
    text += `Central Thesis: ${d.documentAAnalysis.centralThesis}\n`;
    text += `Conflation Criticized: ${d.documentAAnalysis.conflationCriticized.claim}\n`;
    if (d.documentAAnalysis.conflationCriticized.quote) {
      text += `  Quote: "${d.documentAAnalysis.conflationCriticized.quote}"\n`;
    }
    text += `Distinction Restored:\n`;
    text += `  FALSE: ${d.documentAAnalysis.distinctionRestored.falseClaim}\n`;
    text += `  TRUE: ${d.documentAAnalysis.distinctionRestored.trueClaim}\n`;
    text += `  Explanation: ${d.documentAAnalysis.distinctionRestored.explanation}\n`;
    text += `What Gets Redeemed: ${d.documentAAnalysis.whatGetsRedeemed}\n`;
    text += `Key Mechanism: ${d.documentAAnalysis.keyMechanism.label}\n`;
    text += `  ${d.documentAAnalysis.keyMechanism.description}\n`;
    if (d.documentAAnalysis.keyMechanism.quote) {
      text += `  Quote: "${d.documentAAnalysis.keyMechanism.quote}"\n`;
    }
    text += `\n`;

    text += `DOCUMENT B: ${d.documentBAnalysis.title}\n`;
    text += `${'-'.repeat(40)}\n`;
    text += `Domain: ${d.documentBAnalysis.domain}\n`;
    text += `Central Thesis: ${d.documentBAnalysis.centralThesis}\n`;
    text += `Conflation Criticized: ${d.documentBAnalysis.conflationCriticized.claim}\n`;
    if (d.documentBAnalysis.conflationCriticized.quote) {
      text += `  Quote: "${d.documentBAnalysis.conflationCriticized.quote}"\n`;
    }
    text += `Distinction Restored:\n`;
    text += `  FALSE: ${d.documentBAnalysis.distinctionRestored.falseClaim}\n`;
    text += `  TRUE: ${d.documentBAnalysis.distinctionRestored.trueClaim}\n`;
    text += `  Explanation: ${d.documentBAnalysis.distinctionRestored.explanation}\n`;
    text += `What Gets Redeemed: ${d.documentBAnalysis.whatGetsRedeemed}\n`;
    text += `Key Mechanism: ${d.documentBAnalysis.keyMechanism.label}\n`;
    text += `  ${d.documentBAnalysis.keyMechanism.description}\n`;
    if (d.documentBAnalysis.keyMechanism.quote) {
      text += `  Quote: "${d.documentBAnalysis.keyMechanism.quote}"\n`;
    }
    text += `\n`;

    text += `ISOMORPHIC LOGICAL STRUCTURE\n`;
    text += `${'-'.repeat(40)}\n`;
    d.structuralParallels.forEach(p => {
      text += `${p.element}:\n`;
      text += `  ${d.titleA}: ${p.documentA}\n`;
      text += `  ${d.titleB}: ${p.documentB}\n\n`;
    });

    text += `KEY DIVERGENCES\n`;
    text += `${'-'.repeat(40)}\n`;
    d.keyDivergences.forEach(div => {
      text += `${div.title}:\n`;
      text += `  ${d.titleA}: ${div.documentA.label} - ${div.documentA.description}\n`;
      text += `  ${d.titleB}: ${div.documentB.label} - ${div.documentB.description}\n\n`;
    });

    text += `SYNTHESIS: THE MASTER PRINCIPLE\n`;
    text += `${'-'.repeat(40)}\n`;
    text += `${d.synthesis.masterPrinciple}\n\n`;
    text += `${d.synthesis.explanation}\n\n`;
    text += `${d.titleA}: ${d.synthesis.applicationA}\n`;
    text += `${d.titleB}: ${d.synthesis.applicationB}\n`;

    return text;
  };

  const handleCopy = () => {
    if (!diagram) return;

    const textContent = formatDiagramAsText(diagram);

    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(textContent);
      toast({
        title: "Copied",
        description: "Comparative diagram copied to clipboard"
      });
    }
  };

  const handleDownload = () => {
    if (!diagram) return;

    const textContent = formatDiagramAsText(diagram);
    const blob = new Blob([textContent], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);

    if (typeof window !== 'undefined') {
      const a = window.document.createElement('a');
      a.href = url;
      a.download = `comparative-diagram-${Date.now()}.txt`;
      window.document.body.appendChild(a);
      a.click();
      window.document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose} modal={false}>
      <DraggableDialogContent className="max-w-6xl p-0">
        <div className="flex flex-col max-h-[85vh] overflow-hidden">
          <DialogHeader data-dialog-drag-handle className="cursor-move select-none p-6 pb-4 border-b">
            <div className="flex items-center justify-between gap-2">
              <DialogTitle className="text-lg">Comparative Diagram</DialogTitle>
              <div className="flex items-center gap-2">
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={handleCopy}
                  disabled={!diagram}
                  data-testid="button-copy-comparative-diagram"
                >
                  <Copy className="w-4 h-4" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={handleDownload}
                  disabled={!diagram}
                  data-testid="button-download-comparative-diagram"
                >
                  <Download className="w-4 h-4" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={onClose}
                  data-testid="button-close-comparative-diagram"
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </DialogHeader>

          <div className="overflow-y-auto p-6 pt-4" style={{ maxHeight: 'calc(85vh - 80px)' }}>
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-12 space-y-4">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
              <p className="text-muted-foreground">Analyzing both documents...</p>
              <p className="text-sm text-muted-foreground">This may take a minute</p>
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center py-12 space-y-4">
              <p className="text-destructive">{error}</p>
              <Button onClick={generateDiagram} variant="outline">
                Try Again
              </Button>
            </div>
          ) : diagram ? (
            <div className="space-y-6 pb-4">
              {/* Title */}
              <div className="text-center">
                <h2 className="text-xl font-bold">Comparative Analysis</h2>
                <p className="text-muted-foreground text-sm">
                  "{diagram.titleA}" vs. "{diagram.titleB}"
                </p>
              </div>

              {/* Shared Template */}
              <div className="bg-amber-100 dark:bg-amber-900/30 rounded-lg p-4 border-2 border-amber-400">
                <h3 className="font-bold text-amber-800 dark:text-amber-200 mb-2">SHARED ARGUMENTATIVE TEMPLATE</h3>
                <p className="text-amber-700 dark:text-amber-300 mb-3">{diagram.sharedTemplate.description}</p>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
                  {diagram.sharedTemplate.steps.map((step, i) => (
                    <div key={i} className="bg-amber-200/50 dark:bg-amber-800/30 rounded p-2 border border-amber-300 dark:border-amber-600 text-sm">
                      <span className="font-bold text-amber-600 dark:text-amber-400">Step {i + 1}:</span>{' '}
                      <span className="text-amber-800 dark:text-amber-200">{step.replace(/^Step \d+:\s*/i, '')}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Two-Column Comparison */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Document A */}
                <div className="space-y-3">
                  <div className="bg-cyan-700 dark:bg-cyan-800 rounded-t-lg p-3 border-b-4 border-cyan-400">
                    <h3 className="font-bold text-white">{diagram.documentAAnalysis.title}</h3>
                    <p className="text-cyan-200 text-sm">{diagram.documentAAnalysis.domain}</p>
                  </div>

                  <div className="bg-muted/50 rounded-lg p-3 border-l-4 border-cyan-500">
                    <h4 className="font-bold text-cyan-600 dark:text-cyan-400 mb-1 text-sm">CENTRAL THESIS</h4>
                    <p className="text-sm">{diagram.documentAAnalysis.centralThesis}</p>
                  </div>

                  <div className="bg-muted/50 rounded-lg p-3 border-l-4 border-rose-500">
                    <h4 className="font-bold text-rose-600 dark:text-rose-400 mb-1 text-sm">THE CONFLATION CRITICIZED</h4>
                    <p className="text-sm mb-2">{diagram.documentAAnalysis.conflationCriticized.claim}</p>
                    {diagram.documentAAnalysis.conflationCriticized.quote && (
                      <div className="bg-background rounded p-2 text-xs italic border-l-2 border-emerald-500">
                        "{diagram.documentAAnalysis.conflationCriticized.quote}"
                      </div>
                    )}
                  </div>

                  <div className="bg-muted/50 rounded-lg p-3 border-l-4 border-emerald-500">
                    <h4 className="font-bold text-emerald-600 dark:text-emerald-400 mb-1 text-sm">THE DISTINCTION RESTORED</h4>
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      <div className="bg-background rounded p-2">
                        <span className="text-rose-500 font-semibold">FALSE:</span><br />
                        {diagram.documentAAnalysis.distinctionRestored.falseClaim}
                      </div>
                      <div className="bg-background rounded p-2">
                        <span className="text-emerald-500 font-semibold">TRUE:</span><br />
                        {diagram.documentAAnalysis.distinctionRestored.trueClaim}
                      </div>
                    </div>
                    <p className="text-muted-foreground text-xs mt-2">{diagram.documentAAnalysis.distinctionRestored.explanation}</p>
                  </div>

                  <div className="bg-muted/50 rounded-lg p-3 border-l-4 border-violet-500">
                    <h4 className="font-bold text-violet-600 dark:text-violet-400 mb-1 text-sm">WHAT GETS REDEEMED</h4>
                    <p className="text-sm">{diagram.documentAAnalysis.whatGetsRedeemed}</p>
                  </div>

                  <div className="bg-muted/50 rounded-lg p-3 border-l-4 border-amber-500">
                    <h4 className="font-bold text-amber-600 dark:text-amber-400 mb-1 text-sm">{diagram.documentAAnalysis.keyMechanism.label.toUpperCase()}</h4>
                    <p className="text-sm">{diagram.documentAAnalysis.keyMechanism.description}</p>
                    {diagram.documentAAnalysis.keyMechanism.quote && (
                      <div className="bg-background rounded p-2 text-xs italic border-l-2 border-emerald-500 mt-2">
                        "{diagram.documentAAnalysis.keyMechanism.quote}"
                      </div>
                    )}
                  </div>
                </div>

                {/* Document B */}
                <div className="space-y-3">
                  <div className="bg-violet-700 dark:bg-violet-800 rounded-t-lg p-3 border-b-4 border-violet-400">
                    <h3 className="font-bold text-white">{diagram.documentBAnalysis.title}</h3>
                    <p className="text-violet-200 text-sm">{diagram.documentBAnalysis.domain}</p>
                  </div>

                  <div className="bg-muted/50 rounded-lg p-3 border-l-4 border-violet-500">
                    <h4 className="font-bold text-violet-600 dark:text-violet-400 mb-1 text-sm">CENTRAL THESIS</h4>
                    <p className="text-sm">{diagram.documentBAnalysis.centralThesis}</p>
                  </div>

                  <div className="bg-muted/50 rounded-lg p-3 border-l-4 border-rose-500">
                    <h4 className="font-bold text-rose-600 dark:text-rose-400 mb-1 text-sm">THE CONFLATION CRITICIZED</h4>
                    <p className="text-sm mb-2">{diagram.documentBAnalysis.conflationCriticized.claim}</p>
                    {diagram.documentBAnalysis.conflationCriticized.quote && (
                      <div className="bg-background rounded p-2 text-xs italic border-l-2 border-emerald-500">
                        "{diagram.documentBAnalysis.conflationCriticized.quote}"
                      </div>
                    )}
                  </div>

                  <div className="bg-muted/50 rounded-lg p-3 border-l-4 border-emerald-500">
                    <h4 className="font-bold text-emerald-600 dark:text-emerald-400 mb-1 text-sm">THE DISTINCTION RESTORED</h4>
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      <div className="bg-background rounded p-2">
                        <span className="text-rose-500 font-semibold">FALSE:</span><br />
                        {diagram.documentBAnalysis.distinctionRestored.falseClaim}
                      </div>
                      <div className="bg-background rounded p-2">
                        <span className="text-emerald-500 font-semibold">TRUE:</span><br />
                        {diagram.documentBAnalysis.distinctionRestored.trueClaim}
                      </div>
                    </div>
                    <p className="text-muted-foreground text-xs mt-2">{diagram.documentBAnalysis.distinctionRestored.explanation}</p>
                  </div>

                  <div className="bg-muted/50 rounded-lg p-3 border-l-4 border-violet-500">
                    <h4 className="font-bold text-violet-600 dark:text-violet-400 mb-1 text-sm">WHAT GETS REDEEMED</h4>
                    <p className="text-sm">{diagram.documentBAnalysis.whatGetsRedeemed}</p>
                  </div>

                  <div className="bg-muted/50 rounded-lg p-3 border-l-4 border-amber-500">
                    <h4 className="font-bold text-amber-600 dark:text-amber-400 mb-1 text-sm">{diagram.documentBAnalysis.keyMechanism.label.toUpperCase()}</h4>
                    <p className="text-sm">{diagram.documentBAnalysis.keyMechanism.description}</p>
                    {diagram.documentBAnalysis.keyMechanism.quote && (
                      <div className="bg-background rounded p-2 text-xs italic border-l-2 border-emerald-500 mt-2">
                        "{diagram.documentBAnalysis.keyMechanism.quote}"
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Isomorphic Logical Structure Table */}
              <div>
                <h3 className="text-center font-bold mb-3">ISOMORPHIC LOGICAL STRUCTURE</h3>
                <div className="bg-muted/50 rounded-lg p-4 border overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b">
                        <th className="text-left p-2 text-muted-foreground">Structural Element</th>
                        <th className="text-left p-2 text-cyan-600 dark:text-cyan-400">{diagram.titleA}</th>
                        <th className="text-left p-2 text-violet-600 dark:text-violet-400">{diagram.titleB}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {diagram.structuralParallels.map((parallel, i) => (
                        <tr key={i} className="border-b border-muted">
                          <td className="p-2 text-amber-600 dark:text-amber-400 font-semibold">{parallel.element}</td>
                          <td className="p-2">{parallel.documentA}</td>
                          <td className="p-2">{parallel.documentB}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Key Divergences */}
              <div>
                <h3 className="text-center font-bold text-rose-600 dark:text-rose-400 mb-3">KEY DIVERGENCES</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {diagram.keyDivergences.map((div, i) => (
                    <div key={i} className="bg-muted/50 rounded-lg p-3 border border-rose-300 dark:border-rose-700">
                      <h4 className="font-bold text-rose-500 mb-2 text-sm">{div.title}</h4>
                      <p className="text-sm mb-1">
                        <span className="text-cyan-600 dark:text-cyan-400 font-medium">{diagram.titleA}:</span>{' '}
                        {div.documentA.label}
                      </p>
                      <p className="text-muted-foreground text-xs mb-2">{div.documentA.description}</p>
                      <p className="text-sm mb-1">
                        <span className="text-violet-600 dark:text-violet-400 font-medium">{diagram.titleB}:</span>{' '}
                        {div.documentB.label}
                      </p>
                      <p className="text-muted-foreground text-xs">{div.documentB.description}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Synthesis */}
              <div className="bg-emerald-100 dark:bg-emerald-900/30 rounded-lg p-4 border-2 border-emerald-400">
                <h3 className="font-bold text-emerald-800 dark:text-emerald-200 mb-2">SYNTHESIS: THE MASTER PRINCIPLE</h3>
                <div className="bg-emerald-200/50 dark:bg-emerald-800/30 rounded p-3 border border-emerald-300 dark:border-emerald-600 text-center mb-3">
                  <p className="font-semibold text-emerald-700 dark:text-emerald-300">{diagram.synthesis.masterPrinciple}</p>
                  <p className="text-emerald-600 dark:text-emerald-400 mt-2 text-sm">{diagram.synthesis.explanation}</p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                  <div className="bg-emerald-200/30 dark:bg-emerald-800/20 rounded p-2">
                    <span className="text-cyan-600 dark:text-cyan-400 font-bold">{diagram.titleA}:</span>{' '}
                    <span className="text-muted-foreground">{diagram.synthesis.applicationA}</span>
                  </div>
                  <div className="bg-emerald-200/30 dark:bg-emerald-800/20 rounded p-2">
                    <span className="text-violet-600 dark:text-violet-400 font-bold">{diagram.titleB}:</span>{' '}
                    <span className="text-muted-foreground">{diagram.synthesis.applicationB}</span>
                  </div>
                </div>
              </div>
            </div>
          ) : null}
          </div>
        </div>
      </DraggableDialogContent>
    </Dialog>
  );
}
