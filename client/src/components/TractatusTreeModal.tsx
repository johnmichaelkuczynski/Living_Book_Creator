import { useEffect, useMemo, useState } from "react";
import { Copy, Download, GitBranch, Loader2, X } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";

interface TractatusNode {
  number: string;
  statement: string;
}

interface TractatusLevel {
  level: number;
  nodes: TractatusNode[];
}

interface TractatusTree {
  title: string;
  levels: TractatusLevel[];
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  selectedText: string;
}

function formatTree(tree: TractatusTree) {
  return [
    "TRACTATUS TREE",
    "==============",
    "",
    ...tree.levels.flatMap((level) => [
      `--- Level ${level.level} (${level.nodes.length} statements) ---`,
      "",
      ...level.nodes.map((node) => `${node.number} ${node.statement}`),
      "",
    ]),
  ].join("\n");
}

export default function TractatusTreeModal({ isOpen, onClose, selectedText }: Props) {
  const [tree, setTree] = useState<TractatusTree | null>(null);
  const [activeLevel, setActiveLevel] = useState("1");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { toast } = useToast();

  const generate = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/generate-tractatus-tree", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ selectedText }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Failed to generate Tractatus Tree");
      setTree(data.tree);
      setActiveLevel("1");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Failed to generate Tractatus Tree");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && selectedText && !tree && !isLoading) generate();
  }, [isOpen, selectedText]);

  useEffect(() => {
    if (!isOpen) {
      setTree(null);
      setError(null);
      setActiveLevel("1");
    }
  }, [isOpen]);

  const level = useMemo(
    () => tree?.levels.find((item) => item.level === Number(activeLevel)),
    [tree, activeLevel],
  );

  const copy = async () => {
    if (!tree) return;
    await navigator.clipboard.writeText(formatTree(tree));
    toast({ title: "Copied", description: "Tractatus Tree copied to clipboard." });
  };

  const download = () => {
    if (!tree) return;
    const url = URL.createObjectURL(new Blob([formatTree(tree)], { type: "text/plain" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `tractatus-tree-${Date.now()}.txt`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-5xl p-0">
        <div className="flex max-h-[88vh] flex-col overflow-hidden">
          <DialogHeader className="flex flex-row items-center justify-between border-b p-6 pb-4">
            <div>
              <DialogTitle className="flex items-center gap-2 text-xl">
                <GitBranch className="h-5 w-5 text-emerald-600" />
                Tractatus Tree{tree?.title ? ` — ${tree.title}` : ""}
              </DialogTitle>
              <DialogDescription className="sr-only">
                Six cumulative levels of Wittgenstein-numbered propositions derived from the selected document.
              </DialogDescription>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={copy} disabled={!tree}>
                <Copy className="mr-1 h-4 w-4" /> Copy
              </Button>
              <Button variant="outline" size="sm" onClick={download} disabled={!tree}>
                <Download className="mr-1 h-4 w-4" /> Download
              </Button>
              <Button variant="ghost" size="icon" onClick={onClose}>
                <X className="h-4 w-4" />
              </Button>
            </div>
          </DialogHeader>

          {isLoading ? (
            <div className="flex flex-col items-center py-20">
              <Loader2 className="mb-4 h-9 w-9 animate-spin text-emerald-600" />
              <p className="font-medium">Building the Tractatus Tree…</p>
              <p className="mt-2 text-sm text-muted-foreground">Reconstructing six cumulative levels</p>
            </div>
          ) : error ? (
            <div className="flex flex-col items-center py-20">
              <p className="mb-4 text-destructive">{error}</p>
              <Button variant="outline" onClick={generate}>Try Again</Button>
            </div>
          ) : tree ? (
            <>
              <div className="border-b px-6 py-3">
                <Tabs value={activeLevel} onValueChange={setActiveLevel}>
                  <TabsList className="grid w-full grid-cols-6">
                    {tree.levels.map((item) => (
                      <TabsTrigger key={item.level} value={String(item.level)}>
                        Level {item.level} ({item.nodes.length})
                      </TabsTrigger>
                    ))}
                  </TabsList>
                </Tabs>
              </div>
              <div className="overflow-y-auto p-6">
                <div className="space-y-2 font-serif">
                  {level?.nodes.map((node) => (
                    <div key={node.number} className="grid grid-cols-[auto_1fr] gap-3 rounded-md px-3 py-2 hover:bg-muted/60">
                      <span className="font-semibold text-emerald-700">{node.number}</span>
                      <p className="leading-7">{node.statement}</p>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}