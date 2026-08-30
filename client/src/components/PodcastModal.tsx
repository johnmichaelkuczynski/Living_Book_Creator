import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Volume2, Users, User, Settings, Loader2, Download, Copy, Check } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';

interface PodcastModalProps {
  isOpen: boolean;
  onClose: () => void;
  document: any;
  selectedText?: string;
}

type PodcastMode = 'normal-single' | 'normal-dialogue' | 'custom-single' | 'custom-dialogue';
type PodcastEpisode = {
  index: number;
  wordCount: number;
  script: string;
  audioUrl: string | null;
  filename: string | null;
  audioError?: string;
};

export default function PodcastModal({ isOpen, onClose, document, selectedText }: PodcastModalProps) {
  const [mode, setMode] = useState<PodcastMode>('normal-single');
  const [customInstructions, setCustomInstructions] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [episodes, setEpisodes] = useState<PodcastEpisode[]>([]);
  const [currentStep, setCurrentStep] = useState<'script' | 'audio' | 'complete'>('script');
  const [copiedEpisode, setCopiedEpisode] = useState<number | null>(null);
  const { toast } = useToast();
  const sourceContent = selectedText || document?.content || '';
  const sourceWordCount = (sourceContent.match(/\S+/g) || []).length;
  const expectedEpisodes = Math.max(1, Math.ceil(sourceWordCount / 2500));

  const releaseEpisodeAudio = (items: PodcastEpisode[]) => {
    items.forEach((episode) => {
      if (episode.audioUrl?.startsWith('blob:')) URL.revokeObjectURL(episode.audioUrl);
    });
  };

  const handleCopyScript = async (episode: PodcastEpisode) => {
    try {
      await navigator.clipboard.writeText(episode.script);
      setCopiedEpisode(episode.index);
      toast({
        title: "Copied!",
        description: "Script copied to clipboard",
      });
      setTimeout(() => setCopiedEpisode(null), 2000);
    } catch (err) {
      toast({
        title: "Failed to copy",
        description: "Please try selecting and copying manually",
        variant: "destructive",
      });
    }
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
    releaseEpisodeAudio(episodes);
    setEpisodes([]);
    
    try {
      // Generate podcast with single API call
      const response = await apiRequest('POST', '/api/generate-podcast', {
        selectedText: selectedText || document.content,
        provider: 'deepseek',
        type: mode.includes('dialogue') ? 'dialogue' : 'single',
        prompt: (mode === 'custom-single' || mode === 'custom-dialogue') ? customInstructions : null,
      });
      
      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Server error: ${response.status} - ${errorText}`);
      }
      
      const data = await response.json();
      if (!Array.isArray(data.episodes) || !data.episodes.length) {
        throw new Error('No Podcast episodes were returned');
      }
      const playableEpisodes: PodcastEpisode[] = await Promise.all(
        data.episodes.map(async (episode: PodcastEpisode) => {
          if (!episode.audioUrl) return episode;
          try {
            const audioResponse = await apiRequest('GET', episode.audioUrl);
            const audioBlob = await audioResponse.blob();
            return { ...episode, audioUrl: URL.createObjectURL(audioBlob) };
          } catch (error) {
            return {
              ...episode,
              audioUrl: null,
              audioError: error instanceof Error ? error.message : 'Could not load episode audio',
            };
          }
        }),
      );
      setEpisodes(playableEpisodes);
      setCurrentStep('complete');
      
      toast({
        title: "Podcast series generated",
        description: `${data.episodes.length} episode${data.episodes.length === 1 ? '' : 's'} ready`,
      });
      
    } catch (error) {
      console.error('Podcast generation error:', error);
      
      let errorMessage = "Please try again later.";
      if (error instanceof Error) {
        errorMessage = error.message;
      } else if (typeof error === 'string') {
        errorMessage = error;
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

  const resetModal = () => {
    setMode('normal-single');
    setCustomInstructions('');
    releaseEpisodeAudio(episodes);
    setEpisodes([]);
    setCurrentStep('script');
  };

  const handleClose = () => {
    resetModal();
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Volume2 className="w-5 h-5" />
            Generate Podcast
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Source Content Info */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Source Content</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-gray-600">
                {selectedText 
                  ? `Selected text: "${selectedText.substring(0, 100)}..."` 
                  : `Full document: ${document?.originalName || 'Untitled'}`
                }
              </p>
              <p className="mt-2 text-sm font-medium text-gray-800">
                {sourceWordCount.toLocaleString()} words · {expectedEpisodes} Podcast episode{expectedEpisodes === 1 ? '' : 's'}
              </p>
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
                  <h3 className="font-medium">Normal Mode (One Host)</h3>
                  <p className="text-sm text-gray-600 mt-1">Single narrator discussing the content</p>
                </CardContent>
              </Card>
              
              <Card 
                className={`cursor-pointer transition-all ${mode === 'normal-dialogue' ? 'ring-2 ring-primary' : ''}`}
                onClick={() => setMode('normal-dialogue')}
              >
                <CardContent className="p-4 text-center">
                  <Users className="w-8 h-8 mx-auto mb-2 text-primary" />
                  <h3 className="font-medium">Normal Mode (Two Hosts)</h3>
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
            </div>
          </div>

          {/* Custom Instructions */}
          {(mode === 'custom-single' || mode === 'custom-dialogue') && (
            <Card className="border-2 border-primary bg-blue-50">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Settings className="w-4 h-4" />
                  Your Custom Instructions
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Textarea
                  id="custom-instructions"
                  placeholder="Examples:
• Focus on the ethical implications and debate both sides
• Make it humorous and entertaining like a comedy podcast
• Explain it as if teaching to high school students
• Create a debate between a skeptic and a believer
• Summarize the key points in under 2 minutes
• Add historical context and compare to modern ideas"
                  value={customInstructions}
                  onChange={(e) => setCustomInstructions(e.target.value)}
                  className="min-h-[150px] bg-white"
                />
                <p className="text-xs text-gray-500 mt-2">
                  Tell the AI how you want your podcast to sound, what tone to use, or what aspects to focus on.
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
                      {currentStep === 'script' && `Generating ${expectedEpisodes}-episode Podcast series...`}
                      {currentStep === 'audio' && 'Converting to audio...'}
                    </p>
                    <p className="text-sm text-gray-600">
                      {currentStep === 'script' && 'Creating one episode for every 2,500 source words'}
                      {currentStep === 'audio' && 'Using Azure Speech Services to generate audio'}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {episodes.length > 0 && (
            <div className="space-y-4">
              <div className="rounded-md bg-green-50 p-3 text-sm font-medium text-green-800">
                Podcast Series: {episodes.length} episode{episodes.length === 1 ? '' : 's'}, with up to 2,500 source words per episode
              </div>
              {episodes.map((episode) => (
                <Card key={episode.index}>
                  <CardHeader className="flex flex-row items-center justify-between gap-3">
                    <div>
                      <CardTitle className="text-base">Episode {episode.index + 1} of {episodes.length}</CardTitle>
                      <p className="mt-1 text-xs text-gray-500">{episode.wordCount.toLocaleString()} source words</p>
                    </div>
                    <Button
                      onClick={() => handleCopyScript(episode)}
                      variant="outline"
                      size="sm"
                      className="flex items-center gap-2"
                      data-testid={`button-copy-podcast-episode-${episode.index + 1}`}
                    >
                      {copiedEpisode === episode.index ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />}
                      {copiedEpisode === episode.index ? 'Copied!' : 'Copy Script'}
                    </Button>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="max-h-48 overflow-y-auto rounded bg-gray-50 p-3 text-sm whitespace-pre-wrap">
                      {episode.script}
                    </div>
                    {episode.audioUrl ? (
                      <>
                        <audio src={episode.audioUrl} className="w-full" controls preload="metadata" />
                        <Button
                          onClick={() => {
                            const link = window.document.createElement('a');
                            link.href = episode.audioUrl!;
                            link.download = episode.filename || `podcast-episode-${episode.index + 1}.mp3`;
                            window.document.body.appendChild(link);
                            link.click();
                            window.document.body.removeChild(link);
                          }}
                          variant="outline"
                          className="flex items-center gap-2"
                          data-testid={`button-download-podcast-episode-${episode.index + 1}`}
                        >
                          <Download className="w-4 h-4" />
                          Download Episode {episode.index + 1}
                        </Button>
                      </>
                    ) : (
                      <p className="rounded bg-red-50 p-3 text-sm text-red-700">
                        Audio generation failed for this episode: {episode.audioError || 'Unknown error'}
                      </p>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {/* Action Buttons - Always visible at bottom */}
          <div className="flex-shrink-0 flex justify-between pt-4 border-t bg-white">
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
              {isGenerating ? 'Generating Series...' : 'Generate Podcast Series'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}