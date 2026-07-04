import React, { useState } from 'react';
import { Dialog, DraggableDialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Volume2, Users, User, Settings, Loader2, MessageSquare, Download, Copy, Check } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';

interface TwoDocumentPodcastModalProps {
  isOpen: boolean;
  onClose: () => void;
  documentA: any | null;
  documentB: any | null;
  selectedTextA: string;
  selectedTextB: string;
}

type TwoDocPodcastMode = 'normal-single' | 'normal-dialogue' | 'custom-single' | 'custom-dialogue' | 'author-dialogue';

export function TwoDocumentPodcastModal({
  isOpen,
  onClose,
  documentA,
  documentB,
  selectedTextA,
  selectedTextB
}: TwoDocumentPodcastModalProps) {
  const [mode, setMode] = useState<TwoDocPodcastMode>('normal-dialogue');
  const [customInstructions, setCustomInstructions] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [podcastScript, setPodcastScript] = useState('');
  const [audioUrl, setAudioUrl] = useState('');
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentStep, setCurrentStep] = useState<'script' | 'audio' | 'complete'>('script');
  const [scriptCopied, setScriptCopied] = useState(false);
  
  const audioRef = React.useRef<HTMLAudioElement>(null);
  const { toast } = useToast();

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(podcastScript);
      setScriptCopied(true);
      toast({
        title: "Copied!",
        description: "Script copied to clipboard",
      });
      setTimeout(() => setScriptCopied(false), 2000);
    } catch (err) {
      toast({
        title: "Failed to copy",
        description: "Please try selecting and copying manually",
        variant: "destructive",
      });
    }
  };

  // Helper to get consolidated content
  const getConsolidatedContent = () => {
    let textA = selectedTextA;
    let textB = selectedTextB;
    
    const isDocumentAShort = !documentA?.isChunked || (documentA?.chunkCount || 1) <= 1;
    const isDocumentBShort = !documentB?.isChunked || (documentB?.chunkCount || 1) <= 1;
    
    if (!textA && isDocumentAShort && documentA?.content) {
      textA = documentA.content;
    }
    
    if (!textB && isDocumentBShort && documentB?.content) {
      textB = documentB.content;
    }
    
    return {
      textA,
      textB,
      titleA: documentA?.title || documentA?.originalName || 'Document A',
      titleB: documentB?.title || documentB?.originalName || 'Document B'
    };
  };

  const handleGeneratePodcast = async () => {
    if ((mode === 'custom-single' || mode === 'custom-dialogue') && !customInstructions.trim()) {
      toast({
        title: "Custom instructions required",
        description: "Please provide custom instructions for the podcast.",
        variant: "destructive",
      });
      return;
    }

    setIsGenerating(true);
    setCurrentStep('script');
    
    try {
      const { textA, textB, titleA, titleB } = getConsolidatedContent();
      
      let selectedText: string;
      let podcastType: string;
      let prompt: string | null = null;
      
      if (mode === 'author-dialogue') {
        // Special mode: dialogue between the two authors
        selectedText = `DOCUMENT A: "${titleA}"\n\n${textA}\n\n${'─'.repeat(40)}\n\nDOCUMENT B: "${titleB}"\n\n${textB}`;
        podcastType = 'author-dialogue';
        prompt = customInstructions.trim() || null;
      } else {
        // Regular consolidated mode
        selectedText = `DOCUMENT A: ${titleA}\n\n${textA}\n\n${'-'.repeat(80)}\n\nDOCUMENT B: ${titleB}\n\n${textB}`;
        podcastType = mode.includes('dialogue') ? 'dialogue' : 'single';
        prompt = (mode === 'custom-single' || mode === 'custom-dialogue') ? customInstructions : null;
      }
      
      const response = await apiRequest('POST', '/api/generate-podcast', {
        selectedText,
        provider: 'deepseek',
        type: podcastType,
        prompt,
        titleA,
        titleB
      });
      
      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Server error: ${response.status} - ${errorText}`);
      }
      
      const data = await response.json();
      setPodcastScript(data.script || 'Script generated successfully');
      setCurrentStep('audio');
      
      if (data.audioUrl) {
        setAudioUrl(data.audioUrl);
        setCurrentStep('complete');
      } else {
        throw new Error('No audio URL returned from podcast generation');
      }
      
      toast({
        title: "Podcast generated successfully",
        description: "Your podcast is ready to play!",
      });
      
    } catch (error) {
      console.error('Podcast generation error:', error);
      
      let errorMessage = "Please try again later.";
      if (error instanceof Error) {
        errorMessage = error.message;
      }
      
      toast({
        title: "Failed to generate podcast",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handlePlayPause = () => {
    if (!audioRef.current) return;
    
    if (isPlaying) {
      audioRef.current.pause();
    } else {
      audioRef.current.play();
    }
    setIsPlaying(!isPlaying);
  };

  const resetModal = () => {
    setMode('normal-dialogue');
    setCustomInstructions('');
    setPodcastScript('');
    setAudioUrl('');
    setIsPlaying(false);
    setCurrentStep('script');
  };

  const handleClose = () => {
    resetModal();
    onClose();
  };

  const { titleA, titleB } = getConsolidatedContent();

  return (
    <Dialog open={isOpen} onOpenChange={handleClose} modal={false}>
      <DraggableDialogContent className="max-w-4xl max-h-[90vh] flex flex-col gap-0 p-0 overflow-hidden">
        <DialogHeader data-dialog-drag-handle className="cursor-move select-none flex-shrink-0 p-6 pb-4 border-b">
          <DialogTitle className="flex items-center gap-2">
            <Volume2 className="w-5 h-5" />
            Two-Document Podcast
            <span className="text-xs font-normal text-muted-foreground ml-2">(drag to move)</span>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6 flex-1 overflow-y-auto p-6 pt-4">
          {/* Source Content Info */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Source Documents</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1">
              <p className="text-sm text-gray-600">Document A: {titleA}</p>
              <p className="text-sm text-gray-600">Document B: {titleB}</p>
            </CardContent>
          </Card>

          {/* Podcast Mode Selection */}
          <div className="space-y-4">
            <Label className="text-base font-medium">Podcast Mode</Label>
            <div className="grid grid-cols-2 gap-4">
              <Card 
                className={`cursor-pointer transition-all ${mode === 'normal-single' ? 'ring-2 ring-primary' : ''}`}
                onClick={() => setMode('normal-single')}
              >
                <CardContent className="p-4 text-center">
                  <User className="w-8 h-8 mx-auto mb-2 text-primary" />
                  <h3 className="font-medium">One Host</h3>
                  <p className="text-sm text-gray-600 mt-1">Single narrator discussing both documents</p>
                </CardContent>
              </Card>
              
              <Card 
                className={`cursor-pointer transition-all ${mode === 'normal-dialogue' ? 'ring-2 ring-primary' : ''}`}
                onClick={() => setMode('normal-dialogue')}
              >
                <CardContent className="p-4 text-center">
                  <Users className="w-8 h-8 mx-auto mb-2 text-primary" />
                  <h3 className="font-medium">Two Hosts</h3>
                  <p className="text-sm text-gray-600 mt-1">Two hosts having a conversation</p>
                </CardContent>
              </Card>

              <Card 
                className={`cursor-pointer transition-all ${mode === 'custom-single' ? 'ring-2 ring-primary' : ''}`}
                onClick={() => setMode('custom-single')}
              >
                <CardContent className="p-4 text-center">
                  <div className="flex items-center justify-center mb-2">
                    <User className="w-6 h-6 text-primary" />
                    <Settings className="w-4 h-4 text-primary ml-1" />
                  </div>
                  <h3 className="font-medium">Custom (One Host)</h3>
                  <p className="text-sm text-gray-600 mt-1">Single host with custom instructions</p>
                </CardContent>
              </Card>

              <Card 
                className={`cursor-pointer transition-all ${mode === 'custom-dialogue' ? 'ring-2 ring-primary' : ''}`}
                onClick={() => setMode('custom-dialogue')}
              >
                <CardContent className="p-4 text-center">
                  <div className="flex items-center justify-center mb-2">
                    <Users className="w-6 h-6 text-primary" />
                    <Settings className="w-4 h-4 text-primary ml-1" />
                  </div>
                  <h3 className="font-medium">Custom (Two Hosts)</h3>
                  <p className="text-sm text-gray-600 mt-1">Two hosts with custom instructions</p>
                </CardContent>
              </Card>

              {/* New Author Dialogue Mode - Full Width */}
              <Card 
                className={`cursor-pointer transition-all col-span-2 ${mode === 'author-dialogue' ? 'ring-2 ring-green-500 bg-green-50' : 'bg-gradient-to-r from-green-50 to-emerald-50'}`}
                onClick={() => setMode('author-dialogue')}
              >
                <CardContent className="p-4 text-center">
                  <MessageSquare className="w-8 h-8 mx-auto mb-2 text-green-600" />
                  <h3 className="font-medium text-green-800">Creative Dialogue: Authors Debate</h3>
                  <p className="text-sm text-green-700 mt-1">
                    The authors of Document A and Document B have a conversation, debating and discussing their ideas
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Custom Instructions - shown for custom modes and author-dialogue */}
          {(mode === 'custom-single' || mode === 'custom-dialogue' || mode === 'author-dialogue') && (
            <Card className={`border-2 ${mode === 'author-dialogue' ? 'border-green-500 bg-green-50' : 'border-primary bg-blue-50'}`}>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Settings className="w-4 h-4" />
                  {mode === 'author-dialogue' ? 'Custom Instructions (Optional)' : 'Your Custom Instructions'}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Textarea
                  placeholder={mode === 'author-dialogue' 
                    ? `Optional: Customize the author dialogue...\n• Focus on areas of disagreement\n• Have them find common ground\n• Make it more confrontational or friendly\n• Focus on specific topics from the documents`
                    : `Examples:\n• Focus on the ethical implications and debate both sides\n• Make it humorous and entertaining\n• Explain it as if teaching to students\n• Add historical context`
                  }
                  value={customInstructions}
                  onChange={(e) => setCustomInstructions(e.target.value)}
                  className="min-h-[120px] bg-white"
                />
                <p className="text-xs text-gray-500 mt-2">
                  {mode === 'author-dialogue' 
                    ? 'Optionally guide how the authors should interact, what topics to focus on, or the tone of their conversation.'
                    : 'Tell the AI how you want your podcast to sound, what tone to use, or what aspects to focus on.'
                  }
                </p>
              </CardContent>
            </Card>
          )}

          {/* Generation Progress */}
          {isGenerating && (
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <Loader2 className="w-5 h-5 animate-spin text-primary" />
                  <div>
                    <p className="font-medium">
                      {currentStep === 'script' && (mode === 'author-dialogue' ? 'Creating author dialogue...' : 'Generating podcast script...')}
                      {currentStep === 'audio' && 'Converting to audio...'}
                    </p>
                    <p className="text-sm text-gray-600">
                      {currentStep === 'script' && (mode === 'author-dialogue' ? 'Making the authors discuss their ideas' : 'Creating engaging content from your documents')}
                      {currentStep === 'audio' && 'Using Azure Speech Services to generate audio'}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Generated Script */}
          {podcastScript && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-sm">Generated Script</CardTitle>
                <Button
                  onClick={handleCopyScript}
                  variant="outline"
                  size="sm"
                  className="flex items-center gap-2"
                  data-testid="button-copy-script"
                >
                  {scriptCopied ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />}
                  {scriptCopied ? 'Copied!' : 'Copy Script'}
                </Button>
              </CardHeader>
              <CardContent>
                <div className="max-h-40 overflow-y-auto bg-gray-50 p-3 rounded text-sm whitespace-pre-wrap">
                  {podcastScript}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Audio Player */}
          {audioUrl && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm text-green-700 bg-green-50 p-2 rounded">
                  ✅ Podcast Generated Successfully
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-4">
                  <Button
                    onClick={handlePlayPause}
                    variant="default"
                    size="default"
                    className="flex items-center gap-2 bg-green-600 hover:bg-green-700"
                  >
                    {isPlaying ? 'Pause' : 'Play'}
                  </Button>
                  
                  <Button
                    onClick={() => {
                      const link = document.createElement('a');
                      link.href = audioUrl;
                      link.download = `podcast-${Date.now()}.mp3`;
                      document.body.appendChild(link);
                      link.click();
                      document.body.removeChild(link);
                    }}
                    variant="outline"
                    size="default"
                    className="flex items-center gap-2"
                    data-testid="button-download-podcast"
                  >
                    <Download className="w-4 h-4" />
                    Download
                  </Button>
                </div>
                
                <audio
                  ref={audioRef}
                  src={audioUrl}
                  onEnded={() => setIsPlaying(false)}
                  onPlay={() => setIsPlaying(true)}
                  onPause={() => setIsPlaying(false)}
                  className="w-full mt-4"
                  controls
                />
              </CardContent>
            </Card>
          )}

        </div>

        {/* Action Buttons - always visible, also draggable */}
        <div data-dialog-drag-handle className="cursor-move select-none flex-shrink-0 flex justify-between p-6 pt-4 border-t bg-white">
          <Button variant="outline" onClick={handleClose}>
            Close
          </Button>
          <Button 
            onClick={handleGeneratePodcast}
            disabled={isGenerating || ((mode === 'custom-single' || mode === 'custom-dialogue') && !customInstructions.trim())}
            className="flex items-center gap-2"
          >
            {isGenerating ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Volume2 className="w-4 h-4" />
            )}
            {isGenerating ? 'Generating...' : 'Generate Podcast'}
          </Button>
        </div>
      </DraggableDialogContent>
    </Dialog>
  );
}