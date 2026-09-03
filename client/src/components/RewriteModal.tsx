import { useRef, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Copy, Download, X, FileEdit, Wand2, Upload } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import LoadingIndicator from './LoadingIndicator';

interface RewriteModalProps {
  isOpen: boolean;
  onClose: () => void;
  document: any;
  selectedText: string;
}

export default function RewriteModal({ isOpen, onClose, document, selectedText }: RewriteModalProps) {
  const [instructions, setInstructions] = useState('');
  const [rewrittenContent, setRewrittenContent] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [styleSample, setStyleSample] = useState<File | null>(null);
  const [contentSource, setContentSource] = useState<File | null>(null);
  const styleSampleInputRef = useRef<HTMLInputElement>(null);
  const contentSourceInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  // Clear rewritten content when modal opens to show fresh state
  // But keep instructions so user can modify them
  const handleOpen = () => {
    if (isOpen) {
      setRewrittenContent('');
    }
  };

  const handleGenerateRewrite = async () => {
    if (!document) {
      toast({
        title: "No Document",
        description: "Please upload a document first.",
        variant: "destructive",
      });
      return;
    }

    setIsGenerating(true);
    setRewrittenContent('');

    try {
      const payload = {
        documentId: document.id,
        selectedText: selectedText || '',
        instructions: instructions.trim(), // Empty string triggers default summary behavior
      };
      const requestOptions: RequestInit = styleSample || contentSource
        ? (() => {
            const formData = new FormData();
            formData.append('documentId', String(payload.documentId));
            formData.append('selectedText', payload.selectedText);
            formData.append('instructions', payload.instructions);
            if (styleSample) formData.append('styleSample', styleSample);
            if (contentSource) formData.append('contentSource', contentSource);
            return { method: 'POST', body: formData };
          })()
        : {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          };
      const response = await fetch('/api/rewrite-content', {
        ...requestOptions,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to rewrite content');
      }

      const data = await response.json();
      setRewrittenContent(data.rewrittenContent);

      const hasCustomInstructions = instructions.trim().length > 0;
      toast({
        title: hasCustomInstructions ? "Content Rewritten" : "Summary Generated",
        description: hasCustomInstructions 
          ? "Your content has been rewritten according to your instructions."
          : "A thorough summary covering all sections has been generated.",
      });
    } catch (error) {
      console.error('Rewrite error:', error);
      toast({
        title: "Rewrite Failed",
        description: error instanceof Error ? error.message : "Failed to process content. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleStyleSampleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] || null;
    if (!file) {
      setStyleSample(null);
      return;
    }
    const allowedExtensions = ['.pdf', '.doc', '.docx', '.txt'];
    const extension = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
    if (!allowedExtensions.includes(extension)) {
      event.target.value = '';
      setStyleSample(null);
      toast({
        title: "Invalid style sample",
        description: "Please select a PDF, DOC, DOCX, or TXT file.",
        variant: "destructive",
      });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      event.target.value = '';
      setStyleSample(null);
      toast({
        title: "Style sample too large",
        description: "Please select a style sample smaller than 5 MB.",
        variant: "destructive",
      });
      return;
    }
    setStyleSample(file);
  };

  const clearStyleSample = () => {
    setStyleSample(null);
    if (styleSampleInputRef.current) styleSampleInputRef.current.value = '';
  };

  const handleContentSourceChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] || null;
    if (!file) {
      setContentSource(null);
      return;
    }
    const allowedExtensions = ['.pdf', '.doc', '.docx', '.txt'];
    const extension = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
    if (!allowedExtensions.includes(extension)) {
      event.target.value = '';
      setContentSource(null);
      toast({
        title: "Invalid content source",
        description: "Please select a PDF, DOC, DOCX, or TXT file.",
        variant: "destructive",
      });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      event.target.value = '';
      setContentSource(null);
      toast({
        title: "Content source too large",
        description: "Please select a content source smaller than 5 MB.",
        variant: "destructive",
      });
      return;
    }
    setContentSource(file);
  };

  const clearContentSource = () => {
    setContentSource(null);
    if (contentSourceInputRef.current) contentSourceInputRef.current.value = '';
  };

  const handleCopyContent = () => {
    navigator.clipboard.writeText(rewrittenContent);
    toast({
      title: "Copied",
      description: "Rewritten content copied to clipboard.",
    });
  };

  const handleDownloadContent = () => {
    try {
      // Create download using a more robust approach
      const element = document.createElement('a');
      const file = new Blob([rewrittenContent], { type: 'text/plain' });
      element.href = URL.createObjectURL(file);
      element.download = `${document?.originalName || 'document'}_rewritten.txt`;
      element.style.display = 'none';
      
      document.body.appendChild(element);
      element.click();
      document.body.removeChild(element);
      URL.revokeObjectURL(element.href);
      
      toast({
        title: "Downloaded",
        description: "Rewritten content saved to your device.",
      });
    } catch (error) {
      console.error('Download error:', error);
      // Fallback: copy to clipboard
      try {
        navigator.clipboard.writeText(rewrittenContent);
        toast({
          title: "Content Copied",
          description: "Download failed, but content was copied to clipboard.",
        });
      } catch (clipboardError) {
        toast({
          title: "Download Failed",
          description: "Could not download or copy the file. Please try selecting and copying the text manually.",
          variant: "destructive",
        });
      }
    }
  };

  const handleClose = () => {
    // Don't clear instructions - allow user to modify them for rewrites
    // Only clear the rewritten content
    setRewrittenContent('');
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader className="flex-shrink-0">
          <DialogTitle className="flex items-center gap-2">
            <FileEdit className="w-5 h-5" />
            Rewrite Content
          </DialogTitle>
        </DialogHeader>
        
        <div className="flex-1 overflow-auto space-y-4">
          {/* Rewrite Target Indicator */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <Wand2 className="w-4 h-4" />
                Rewrite Target
              </CardTitle>
            </CardHeader>
            <CardContent>
              {selectedText ? (
                <div>
                  <Badge variant="secondary" className="mb-2">Selected Text ({selectedText.length} characters)</Badge>
                  <div className="p-3 bg-gray-50 rounded border text-sm max-h-32 overflow-auto">
                    {selectedText.substring(0, 200)}
                    {selectedText.length > 200 && '...'}
                  </div>
                </div>
              ) : (
                <div>
                  <Badge variant="outline" className="mb-2">Full Document</Badge>
                  <p className="text-sm text-gray-600">
                    No text selected. You can specify document sections (e.g., "Chapter 2", "Introduction") in your instructions below.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Instructions Input */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">Rewrite Instructions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-md border border-blue-200 bg-blue-50/60 p-3">
                <div className="mb-2 flex items-center gap-2">
                  <Upload className="h-4 w-4 text-blue-700" />
                  <span className="text-sm font-medium text-gray-900">Rewrite in the style of a sample</span>
                  <span className="text-xs text-gray-500">(optional)</span>
                </div>
                <Input
                  ref={styleSampleInputRef}
                  type="file"
                  accept=".pdf,.doc,.docx,.txt,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                  onChange={handleStyleSampleChange}
                  disabled={isGenerating}
                  className="bg-white"
                />
                <div className="mt-2 flex items-center justify-between gap-3">
                  <p className="text-xs text-gray-600">
                    Upload a PDF, DOC, DOCX, or TXT sample. Its writing style—not its subject matter—will guide the rewrite.
                  </p>
                  {styleSample && (
                    <Button type="button" variant="ghost" size="sm" onClick={clearStyleSample} disabled={isGenerating}>
                      Remove
                    </Button>
                  )}
                </div>
              </div>
              <div className="rounded-md border border-amber-200 bg-amber-50/60 p-3">
                <div className="mb-2 flex items-center gap-2">
                  <Upload className="h-4 w-4 text-amber-700" />
                  <span className="text-sm font-medium text-gray-900">Content Source</span>
                  <span className="text-xs text-gray-500">(optional)</span>
                </div>
                <Input
                  ref={contentSourceInputRef}
                  type="file"
                  accept=".pdf,.doc,.docx,.txt,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                  onChange={handleContentSourceChange}
                  disabled={isGenerating}
                  className="bg-white"
                />
                <div className="mt-2 flex items-center justify-between gap-3">
                  <p className="text-xs text-gray-600">
                    Upload reference evidence to use only when your rewrite instructions call for it.
                  </p>
                  {contentSource && (
                    <Button type="button" variant="ghost" size="sm" onClick={clearContentSource} disabled={isGenerating}>
                      Remove
                    </Button>
                  )}
                </div>
              </div>
              <Textarea
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder={selectedText 
                  ? "Describe how you want the selected text rewritten. Example: 'Make this more concise and academic', 'Rewrite in simple language for beginners', 'Convert to bullet points'..."
                  : "Specify which part of the document to rewrite and how. Example: 'Rewrite Chapter 2 to be more concise', 'Simplify the Introduction section', 'Convert the conclusion to bullet points'..."
                }
                className="min-h-[100px] resize-none"
                disabled={isGenerating}
              />
              <div className="flex justify-between items-center mt-3">
                <p className="text-xs text-gray-500">
                  {selectedText ? 'Working with selected text' : 'Specify document sections in your instructions'}
                </p>
                <Button
                  onClick={handleGenerateRewrite}
                  disabled={isGenerating}
                  className="flex items-center gap-2"
                >
                  {isGenerating ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-2 border-current border-t-transparent"></div>
                      Rewriting...
                    </>
                  ) : (
                    <>
                      <Wand2 className="w-4 h-4" />
                      Generate Rewrite
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Rewritten Content Display */}
          {(rewrittenContent || isGenerating) && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm flex items-center justify-between">
                  <span>Rewritten Content</span>
                  {rewrittenContent && (
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleCopyContent}
                        className="flex items-center gap-1"
                      >
                        <Copy className="w-3 h-3" />
                        Copy
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleDownloadContent}
                        className="flex items-center gap-1"
                      >
                        <Download className="w-3 h-3" />
                        Download
                      </Button>
                    </div>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {isGenerating ? (
                  <div className="flex items-center justify-center py-8">
                    <div className="text-center">
                      <div className="animate-spin rounded-full h-8 w-8 border-4 border-blue-500 border-t-transparent mx-auto"></div>
                      <p className="mt-3 text-sm text-gray-600">
                        Analyzing content and applying your instructions...
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="prose prose-sm max-w-none">
                    <div className="p-4 bg-gray-50 rounded border max-h-96 overflow-auto whitespace-pre-wrap text-gray-900 font-medium leading-relaxed">
                      {rewrittenContent}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>

        <div className="flex-shrink-0 flex justify-between gap-2 pt-4 border-t">
          <Button variant="outline" onClick={handleClose}>
            <X className="w-4 h-4 mr-2" />
            Close
          </Button>
          <Button 
            onClick={handleGenerateRewrite}
            disabled={isGenerating}
            className="flex items-center gap-2"
          >
            {isGenerating ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-2 border-current border-t-transparent"></div>
                Rewriting...
              </>
            ) : (
              <>
                <FileEdit className="w-4 h-4" />
                {rewrittenContent ? 'Rewrite Again' : 'Rewrite Content'}
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}