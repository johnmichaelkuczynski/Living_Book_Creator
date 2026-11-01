import { useEffect, useMemo, useState } from "react";
import { Copy, Download, GitBranch, Loader2, X } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";

interface Statement { number: string; text: string }
interface Level { level: number; statements: Statement[] }
interface Tree {
  title: string;
  levels: Level[];
  coverage?: { sourceCharacters: number; processedCharacters: number; sourceWords: number; chunkCount: number };
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  selectedText: string;
}

function formatTree(tree: Tree): string {
  return [
    "TRACTATUS TREE",
    "==============",
    "",
    ...(tree.coverage ? [
      `Source processed: ${tree.coverage.processedCharacters.toLocaleString()} of ${tree.coverage.sourceCharacters.toLocaleString()} characters; ${tree.coverage.sourceWords.toLocaleString()} words across ${tree.coverage.chunkCount} segments.`,
      "",
    ] : []),
    ...tree.levels.flatMap((level) => [
      `--- Level ${level.level} (${level.statements.length} statements) ---`,
      "",
      ...level.statements.map((statement) => `${statement.number} ${statement.text}`),
      "",
    ]),
  ].join("\n");
}

export default function TractatusTreeModal({ isOpen, onClose, selectedText }: Props) {
  const [tree, setTree] = useState<Tree | null>(null);
  const [activeLevel, setActiveLevel] = useState("1");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const { toast } = useToast();

  const generate = async () => {
    setLoading(true);
    setError(false);
    try {
      const response = await fetch("/api/generate-tractatus-tree", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ selectedText }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.tree) throw new Error();
      setTree(data.tree);
      setActiveLevel("1");
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && selectedText && !tree && !loading) generate();
  }, [isOpen, selectedText]);

  useEffect(() => {
    if (!isOpen) {
      setTree(null);
      setError(false);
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
    const link = document.createElement("a");
    link.href = url;
    link.download = "tractatus-tree.txt";
    link.click();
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
              <DialogDescription className={tree?.coverage ? "mt-2 text-xs" : "sr-only"}>
                {tree?.coverage
                  ? `Source processed: ${tree.coverage.processedCharacters.toLocaleString()} of ${tree.coverage.sourceCharacters.toLocaleString()} characters · ${tree.coverage.chunkCount} segments`
                  : "A cumulative hierarchy of propositions derived from the document."}
              </DialogDescription>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={copy} disabled={!tree}>
                <Copy className="mr-1 h-4 w-4" /> Copy
              </Button>
              <Button variant="outline" size="sm" onClick={download} disabled={!tree}>
                <Download className="mr-1 h-4 w-4" /> Download
              </Button>
              <Button variant="ghost" size="icon" onClick={onClose}><X className="h-4 w-4" /></Button>
            </div>
          </DialogHeader>

          {loading ? (
            <div className="flex flex-col items-center py-20">
              <Loader2 className="mb-4 h-9 w-9 animate-spin text-emerald-600" />
              <p className="font-medium">Constructing the Tractatus Tree…</p>
              <p className="mt-2 text-sm text-muted-foreground">Analyzing every source segment in order. Long books take several minutes.</p>
            </div>
          ) : error ? (
            <div className="flex flex-col items-center py-20">
              <p className="mb-4">The tree could not be completed.</p>
              <Button variant="outline" onClick={generate}>Try Again</Button>
            </div>
          ) : tree ? (
            <>
              <div className="border-b px-6 py-3">
                <Tabs value={activeLevel} onValueChange={setActiveLevel}>
                  <TabsList className="grid w-full grid-cols-6">
                    {tree.levels.map((item) => (
                      <TabsTrigger key={item.level} value={String(item.level)}>
                        Level {item.level} ({item.statements.length})
                      </TabsTrigger>
                    ))}
                  </TabsList>
                </Tabs>
              </div>
              <div className="overflow-y-auto p-6">
                <div className="space-y-2 font-serif">
                  {level?.statements.map((statement) => (
                    <div key={statement.number} className="grid grid-cols-[auto_1fr] gap-3 rounded-md px-3 py-2 hover:bg-muted/60">
                      <span className="font-semibold text-emerald-700">{statement.number}</span>
                      <p className="leading-7">{statement.text}</p>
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