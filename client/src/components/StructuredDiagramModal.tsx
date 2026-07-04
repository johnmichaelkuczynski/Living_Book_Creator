import { useState, useEffect } from 'react';
import {
  Dialog,
  DraggableDialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Download, Copy, X, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface ArgumentStructure {
  mainThesis: string;
  subTheses: Array<{ label: string; content: string }>;
  supportingArguments: Array<{
    number: number;
    claim: string;
    reasoning: string;
    evidence: string;
  }>;
  auxiliaryArguments: Array<{ title: string; content: string }>;
  critiques: Array<{ claim: string; rebuttal: string }>;
  conclusion: string;
}

interface StructuredDiagramModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedText: string;
  isGenerating?: boolean;
}

export default function StructuredDiagramModal({
  isOpen,
  onClose,
  selectedText,
  isGenerating: externalIsGenerating
}: StructuredDiagramModalProps) {
  const [diagram, setDiagram] = useState<ArgumentStructure | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    if (isOpen && selectedText && !diagram) {
      generateDiagram();
    }
  }, [isOpen, selectedText]);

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
      const response = await fetch('/api/generate-structured-diagram', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ selectedText })
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to generate structured diagram');
      }

      const data = await response.json();
      
      if (!data.diagram) {
        throw new Error('No diagram data received');
      }
      
      const parsedDiagram = JSON.parse(data.diagram);
      
      if (!parsedDiagram.mainThesis || !parsedDiagram.supportingArguments) {
        throw new Error('Invalid diagram structure');
      }
      
      setDiagram(parsedDiagram);
    } catch (err) {
      console.error('Error generating diagram:', err);
      const message = err instanceof Error ? err.message : 'Failed to generate structured diagram';
      setError(`${message}. Please try again.`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = () => {
    if (!diagram) return;
    
    const textContent = formatDiagramAsText(diagram);
    
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(textContent);
      toast({
        title: "Copied",
        description: "Structured diagram copied to clipboard"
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
      a.download = `structured-diagram-${Date.now()}.txt`;
      window.document.body.appendChild(a);
      a.click();
      window.document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }
  };

  const formatDiagramAsText = (d: ArgumentStructure): string => {
    let text = '';
    
    text += '=== MAIN THESIS ===\n';
    text += d.mainThesis + '\n\n';
    
    text += '=== SUB-THESES ===\n';
    d.subTheses.forEach(st => {
      text += `${st.label}: ${st.content}\n`;
    });
    text += '\n';
    
    text += '=== SUPPORTING ARGUMENTS ===\n';
    d.supportingArguments.forEach(arg => {
      text += `${arg.number}. ${arg.claim}\n`;
      text += `   Reasoning: ${arg.reasoning}\n`;
      text += `   Evidence: ${arg.evidence}\n\n`;
    });
    
    text += '=== AUXILIARY ARGUMENTS ===\n';
    d.auxiliaryArguments.forEach(aux => {
      text += `${aux.title}\n`;
      text += `   ${aux.content}\n\n`;
    });
    
    if (d.critiques.length > 0) {
      text += '=== CRITIQUES & REBUTTALS ===\n';
      d.critiques.forEach(crit => {
        text += `Critique: ${crit.claim}\n`;
        text += `Rebuttal: ${crit.rebuttal}\n\n`;
      });
    }
    
    text += '=== CONCLUDING FORMULATION ===\n';
    text += d.conclusion;
    
    return text;
  };

  const isGeneratingState = externalIsGenerating || isLoading;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()} modal={false}>
      <DraggableDialogContent className="max-w-4xl p-0">
        <div className="flex flex-col max-h-[85vh] overflow-hidden">
          <DialogHeader data-dialog-drag-handle className="cursor-move select-none flex flex-row items-center justify-between gap-2 p-6 pb-4 border-b">
            <DialogTitle className="text-xl font-bold">Structured Argument Diagram</DialogTitle>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleCopy}
                disabled={!diagram || isGeneratingState}
                data-testid="button-copy-diagram"
              >
                <Copy className="w-4 h-4 mr-1" />
                Copy
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleDownload}
                disabled={!diagram || isGeneratingState}
                data-testid="button-download-diagram"
              >
                <Download className="w-4 h-4 mr-1" />
                Download
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={onClose}
                data-testid="button-close-diagram"
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
          </DialogHeader>

          <div className="overflow-y-auto p-6 pt-4" style={{ maxHeight: 'calc(85vh - 80px)' }}>
          {isGeneratingState ? (
            <div className="flex flex-col items-center justify-center py-16">
              <Loader2 className="w-8 h-8 animate-spin text-amber-500 mb-4" />
              <p className="text-muted-foreground">Analyzing argument structure...</p>
              <p className="text-sm text-muted-foreground mt-2">This may take a moment for longer texts</p>
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center py-16">
              <p className="text-destructive mb-4">{error}</p>
              <Button onClick={generateDiagram} variant="outline">
                Try Again
              </Button>
            </div>
          ) : diagram ? (
            <div className="space-y-6 pb-6">
              <div className="bg-amber-600 dark:bg-amber-700 rounded-lg p-6 shadow-lg border-2 border-amber-400">
                <h2 className="text-lg font-bold mb-3 text-slate-900 dark:text-slate-100">MAIN THESIS</h2>
                <p className="text-slate-900 dark:text-slate-100 font-medium text-lg">
                  {diagram.mainThesis}
                </p>
              </div>

              <div className="flex justify-center">
                <div className="w-1 h-8 bg-amber-500"></div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {diagram.subTheses.map((st, idx) => (
                  <div key={idx} className="bg-muted rounded-lg p-4 border-l-4 border-amber-500">
                    <h3 className="font-bold text-amber-600 dark:text-amber-400 mb-2">{st.label}</h3>
                    <p className="text-sm">{st.content}</p>
                  </div>
                ))}
              </div>

              <div className="flex justify-center">
                <div className="w-1 h-8 bg-cyan-500"></div>
              </div>

              <h2 className="text-center text-cyan-600 dark:text-cyan-400 font-bold text-lg">SUPPORTING ARGUMENTS</h2>

              <div className="space-y-4">
                {diagram.supportingArguments.map((arg) => (
                  <div key={arg.number} className="bg-card rounded-lg p-4 border border-cyan-600">
                    <div className="flex items-start gap-3">
                      <span className="bg-cyan-600 text-white font-bold rounded-full w-7 h-7 flex items-center justify-center shrink-0">
                        {arg.number}
                      </span>
                      <div className="flex-1">
                        <p className="font-semibold text-cyan-700 dark:text-cyan-300 mb-2">{arg.claim}</p>
                        <p className="text-muted-foreground text-sm mb-2">{arg.reasoning}</p>
                        <div className="bg-muted rounded p-3 text-sm italic border-l-2 border-emerald-500">
                          <span className="text-emerald-600 dark:text-emerald-400 font-semibold">Evidence: </span>
                          {arg.evidence}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-center">
                <div className="w-1 h-8 bg-rose-500"></div>
              </div>

              <h2 className="text-center text-rose-600 dark:text-rose-400 font-bold text-lg">AUXILIARY ARGUMENTS</h2>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {diagram.auxiliaryArguments.map((aux, idx) => (
                  <div key={idx} className="bg-card rounded-lg p-4 border border-rose-600">
                    <h4 className="font-bold text-rose-600 dark:text-rose-300 mb-2">{aux.title}</h4>
                    <p className="text-sm text-muted-foreground">{aux.content}</p>
                  </div>
                ))}
              </div>

              {diagram.critiques.length > 0 && (
                <>
                  <div className="flex justify-center">
                    <div className="w-1 h-8 bg-violet-500"></div>
                  </div>

                  <h2 className="text-center text-violet-600 dark:text-violet-400 font-bold text-lg">CRITIQUES & REBUTTALS</h2>

                  <div className="space-y-4">
                    {diagram.critiques.map((crit, idx) => (
                      <div key={idx} className="bg-card rounded-lg p-4 border border-violet-600">
                        <p className="font-semibold text-violet-600 dark:text-violet-300 mb-2">
                          Critique: {crit.claim}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          <span className="font-medium">Rebuttal: </span>{crit.rebuttal}
                        </p>
                      </div>
                    ))}
                  </div>
                </>
              )}

              <div className="bg-emerald-700 dark:bg-emerald-800 rounded-lg p-6 border-2 border-emerald-400">
                <h2 className="text-lg font-bold mb-3 text-emerald-100">CONCLUDING FORMULATION</h2>
                <p className="text-emerald-100 italic">
                  {diagram.conclusion}
                </p>
              </div>
            </div>
          ) : null}
          </div>
        </div>
      </DraggableDialogContent>
    </Dialog>
  );
}
