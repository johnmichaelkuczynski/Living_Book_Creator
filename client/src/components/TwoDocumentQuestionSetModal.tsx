import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useToast } from '@/hooks/use-toast';
import { X, Plus, Trash2, Save, FolderOpen, Loader2, Copy, Download, BookOpen } from 'lucide-react';

interface TwoDocumentQuestionSetModalProps {
  isOpen: boolean;
  onClose: () => void;
  documentA: any | null;
  documentB: any | null;
  selectedTextA: string;
  selectedTextB: string;
  provider: string;
}

interface QuestionSet {
  id?: number;
  name: string;
  questions: string[];
  answerLength: 'brief' | 'medium' | 'detailed';
  depthLevel: 'surface' | 'moderate' | 'deep';
  sophisticationLevel: 'general' | 'academic' | 'expert';
}

interface GeneratedAnswer {
  question: string;
  answer: string;
}

const COMPARISON_QUESTIONS = [
  "What are the main arguments of each text, and how do they relate to each other?",
  "Where do the two authors agree, and where do they fundamentally disagree?",
  "What assumptions does each author make, and are they compatible?",
  "How do the methodologies or approaches of the two texts differ?",
  "What would Author A say in response to Author B's main thesis?",
  "Which text provides stronger evidence for its claims, and why?",
  "How do the historical or intellectual contexts of these texts compare?",
  "What synthesis or higher understanding emerges from reading both texts together?"
];

export function TwoDocumentQuestionSetModal({ 
  isOpen, 
  onClose, 
  documentA,
  documentB,
  selectedTextA,
  selectedTextB,
  provider 
}: TwoDocumentQuestionSetModalProps) {
  const { toast } = useToast();
  const [selectedQuestions, setSelectedQuestions] = useState<string[]>([]);
  const [customQuestion, setCustomQuestion] = useState('');
  const [customQuestions, setCustomQuestions] = useState<string[]>([]);
  const [answerLength, setAnswerLength] = useState<'brief' | 'medium' | 'detailed'>('medium');
  const [depthLevel, setDepthLevel] = useState<'surface' | 'moderate' | 'deep'>('moderate');
  const [sophisticationLevel, setSophisticationLevel] = useState<'general' | 'academic' | 'expert'>('general');
  const [setName, setSetName] = useState('');
  const [savedSets, setSavedSets] = useState<QuestionSet[]>([]);
  const [isLoadingAnswers, setIsLoadingAnswers] = useState(false);
  const [generatedAnswers, setGeneratedAnswers] = useState<GeneratedAnswer[]>([]);
  const [showAnswers, setShowAnswers] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoadingSets, setIsLoadingSets] = useState(false);
  const [copied, setCopied] = useState(false);
  const [streamProgress, setStreamProgress] = useState<{ current: number; total: number; currentQuestion: string } | null>(null);
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  const titleA = documentA?.title || documentA?.originalName || 'Document A';
  const titleB = documentB?.title || documentB?.originalName || 'Document B';

  const cleanHtmlText = (html: string): string => {
    if (!html) return '';
    const doc = new DOMParser().parseFromString(html, 'text/html');
    return doc.body.textContent || doc.body.innerText || '';
  };

  const getConsolidatedContent = () => {
    let textA = selectedTextA;
    let textB = selectedTextB;
    
    const isDocumentAShort = !documentA?.isChunked || (documentA?.chunkCount || 1) <= 1;
    const isDocumentBShort = !documentB?.isChunked || (documentB?.chunkCount || 1) <= 1;
    
    if (!textA && isDocumentAShort && documentA?.content) {
      textA = cleanHtmlText(documentA.content);
    }
    
    if (!textB && isDocumentBShort && documentB?.content) {
      textB = cleanHtmlText(documentB.content);
    }
    
    return { textA, textB };
  };

  useEffect(() => {
    if (isOpen) {
      loadSavedSets();
    }
  }, [isOpen]);

  const loadSavedSets = async () => {
    setIsLoadingSets(true);
    try {
      const sessionToken = localStorage.getItem('sessionToken');
      if (!sessionToken) {
        setIsLoggedIn(false);
        setSavedSets([]);
        return;
      }
      
      setIsLoggedIn(true);
      
      const response = await fetch('/api/question-sets', {
        headers: {
          'Authorization': `Bearer ${sessionToken}`
        }
      });
      
      if (response.ok) {
        const sets = await response.json();
        setSavedSets(sets);
      } else if (response.status === 401) {
        setIsLoggedIn(false);
        setSavedSets([]);
      }
    } catch (error) {
      console.error('Error loading question sets:', error);
    } finally {
      setIsLoadingSets(false);
    }
  };

  const toggleQuestion = (question: string) => {
    setSelectedQuestions(prev => 
      prev.includes(question)
        ? prev.filter(q => q !== question)
        : [...prev, question]
    );
  };

  const addCustomQuestion = () => {
    if (customQuestion.trim() && !customQuestions.includes(customQuestion.trim())) {
      setCustomQuestions(prev => [...prev, customQuestion.trim()]);
      setCustomQuestion('');
    }
  };

  const removeCustomQuestion = (question: string) => {
    setCustomQuestions(prev => prev.filter(q => q !== question));
  };

  const getAllQuestions = () => {
    return [...selectedQuestions, ...customQuestions];
  };

  const handleSaveSet = async () => {
    const questions = getAllQuestions();
    if (questions.length === 0) {
      toast({
        title: "No questions selected",
        description: "Please select or add at least one question.",
        variant: "destructive"
      });
      return;
    }

    if (!setName.trim()) {
      toast({
        title: "Name required",
        description: "Please enter a name for this question set.",
        variant: "destructive"
      });
      return;
    }

    setIsSaving(true);
    try {
      const sessionToken = localStorage.getItem('sessionToken');
      if (!sessionToken) {
        toast({
          title: "Login required",
          description: "Please log in to save question sets.",
          variant: "destructive"
        });
        return;
      }

      const response = await fetch('/api/question-sets', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${sessionToken}`
        },
        body: JSON.stringify({
          name: setName.trim(),
          questions,
          answerLength,
          depthLevel,
          sophisticationLevel
        })
      });

      if (response.ok) {
        toast({
          title: "Question set saved",
          description: `"${setName}" has been saved successfully.`
        });
        loadSavedSets();
        setSetName('');
      } else {
        throw new Error('Failed to save');
      }
    } catch (error) {
      toast({
        title: "Save failed",
        description: "Could not save the question set. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleLoadSet = (set: QuestionSet) => {
    const comparisonInSet = set.questions.filter(q => COMPARISON_QUESTIONS.includes(q));
    const customInSet = set.questions.filter(q => !COMPARISON_QUESTIONS.includes(q));
    
    setSelectedQuestions(comparisonInSet);
    setCustomQuestions(customInSet);
    setAnswerLength(set.answerLength);
    setDepthLevel(set.depthLevel);
    setSophisticationLevel(set.sophisticationLevel);
    setSetName(set.name);
    
    toast({
      title: "Question set loaded",
      description: `"${set.name}" has been loaded.`
    });
  };

  const handleDeleteSet = async (setId: number) => {
    try {
      const sessionToken = localStorage.getItem('sessionToken');
      if (!sessionToken) return;

      const response = await fetch(`/api/question-sets/${setId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${sessionToken}`
        }
      });

      if (response.ok) {
        toast({
          title: "Set deleted",
          description: "Question set has been removed."
        });
        loadSavedSets();
      }
    } catch (error) {
      toast({
        title: "Delete failed",
        description: "Could not delete the question set.",
        variant: "destructive"
      });
    }
  };

  const handleGenerateAnswers = async () => {
    const questions = getAllQuestions();
    if (questions.length === 0) {
      toast({
        title: "No questions selected",
        description: "Please select or add at least one question.",
        variant: "destructive"
      });
      return;
    }

    const { textA, textB } = getConsolidatedContent();
    
    if (!textA || !textB) {
      toast({
        title: "Content required",
        description: "Please ensure both documents have content available.",
        variant: "destructive"
      });
      return;
    }

    setIsLoadingAnswers(true);
    setGeneratedAnswers([]);
    setStreamProgress(null);
    setShowAnswers(true);

    try {
      const sessionToken = localStorage.getItem('sessionToken');
      const headers: Record<string, string> = {
        'Content-Type': 'application/json'
      };
      if (sessionToken) {
        headers['Authorization'] = `Bearer ${sessionToken}`;
      }

      const documentContent = `DOCUMENT A: "${titleA}"\n\n${textA}\n\n${'─'.repeat(40)}\n\nDOCUMENT B: "${titleB}"\n\n${textB}`;

      const response = await fetch('/api/question-sets/generate-stream', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          questions,
          documentContent,
          provider,
          answerLength,
          depthLevel,
          sophisticationLevel,
          isComparison: true,
          titleA,
          titleB
        })
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to generate answers');
      }

      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error('No response body');
      }

      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const data = JSON.parse(line.slice(6));
              
              if (data.type === 'start') {
                setStreamProgress({ current: 0, total: data.total, currentQuestion: '' });
              } else if (data.type === 'progress') {
                setStreamProgress({ current: data.current, total: data.total, currentQuestion: data.question });
              } else if (data.type === 'answer') {
                setGeneratedAnswers(prev => {
                  const newAnswers = [...prev];
                  newAnswers[data.index] = { question: data.question, answer: data.answer };
                  return newAnswers;
                });
              } else if (data.type === 'complete') {
                setStreamProgress(null);
              }
            } catch (e) {
              console.error('Error parsing SSE data:', e);
            }
          }
        }
      }
      
      toast({
        title: "Answers generated",
        description: `Generated ${questions.length} comparative answers successfully.`
      });
    } catch (error) {
      toast({
        title: "Generation failed",
        description: error instanceof Error ? error.message : "Could not generate answers.",
        variant: "destructive"
      });
    } finally {
      setIsLoadingAnswers(false);
      setStreamProgress(null);
    }
  };

  const handleCopyAnswers = async () => {
    const text = generatedAnswers.map(a => `Q: ${a.question}\n\nA: ${a.answer}`).join('\n\n---\n\n');
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast({ title: "Copied to clipboard" });
  };

  const handleDownloadAnswers = () => {
    const text = `Comparative Analysis: ${titleA} vs ${titleB}\n${'='.repeat(50)}\n\n` +
      generatedAnswers.map(a => `Q: ${a.question}\n\nA: ${a.answer}`).join('\n\n---\n\n');
    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `comparison-${titleA.slice(0, 20)}-vs-${titleB.slice(0, 20)}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleClose = () => {
    setShowAnswers(false);
    setGeneratedAnswers([]);
    setStreamProgress(null);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
      data-testid="modal-two-document-question-set"
    >
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl w-full max-w-4xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between p-4 border-b dark:border-gray-700">
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-purple-600" />
            <h2 className="text-lg font-semibold dark:text-white">Comparative Question Set</h2>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-xs text-gray-500 dark:text-gray-400">
              {titleA} vs {titleB}
            </span>
            <Button variant="ghost" size="icon" onClick={handleClose} data-testid="button-close-question-set">
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div className="flex-1 overflow-hidden flex">
          {!showAnswers ? (
            <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
              <div className="flex-1 p-4 overflow-y-auto border-r dark:border-gray-700">
                <h3 className="font-medium mb-3 dark:text-white">Comparison Questions</h3>
                <div className="space-y-2 mb-6">
                  {COMPARISON_QUESTIONS.map((question, index) => (
                    <div key={index} className="flex items-start gap-2">
                      <Checkbox
                        id={`cq-${index}`}
                        checked={selectedQuestions.includes(question)}
                        onCheckedChange={() => toggleQuestion(question)}
                        data-testid={`checkbox-comparison-question-${index}`}
                      />
                      <Label htmlFor={`cq-${index}`} className="text-sm cursor-pointer dark:text-gray-300">
                        {question}
                      </Label>
                    </div>
                  ))}
                </div>

                <h3 className="font-medium mb-3 dark:text-white">Custom Questions</h3>
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">
                  Ask about both documents, or focus on one specifically
                </p>
                <div className="flex gap-2 mb-3">
                  <Input
                    value={customQuestion}
                    onChange={(e) => setCustomQuestion(e.target.value)}
                    placeholder="Add your own question..."
                    onKeyDown={(e) => e.key === 'Enter' && addCustomQuestion()}
                    data-testid="input-custom-comparison-question"
                    className="dark:bg-gray-700 dark:border-gray-600"
                  />
                  <Button 
                    onClick={addCustomQuestion} 
                    size="icon" 
                    variant="outline"
                    data-testid="button-add-comparison-question"
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
                
                {customQuestions.length > 0 && (
                  <div className="space-y-2">
                    {customQuestions.map((question, index) => (
                      <div key={index} className="flex items-center justify-between bg-gray-50 dark:bg-gray-700 p-2 rounded text-sm">
                        <span className="dark:text-gray-300">{question}</span>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6"
                          onClick={() => removeCustomQuestion(question)}
                          data-testid={`button-remove-custom-comparison-${index}`}
                        >
                          <Trash2 className="h-3 w-3 text-red-500" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="w-full lg:w-72 p-4 bg-gray-50 dark:bg-gray-900 overflow-y-auto">
                <h3 className="font-medium mb-3 dark:text-white">Answer Format</h3>
                
                <div className="space-y-4 mb-6">
                  <div>
                    <Label className="text-sm text-gray-600 dark:text-gray-400">Answer Length</Label>
                    <Select value={answerLength} onValueChange={(v) => setAnswerLength(v as any)}>
                      <SelectTrigger data-testid="select-comparison-answer-length" className="dark:bg-gray-800 dark:border-gray-600">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="brief">Brief (1-2 sentences)</SelectItem>
                        <SelectItem value="medium">Medium (paragraph)</SelectItem>
                        <SelectItem value="detailed">Detailed (multiple paragraphs)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label className="text-sm text-gray-600 dark:text-gray-400">Depth Level</Label>
                    <Select value={depthLevel} onValueChange={(v) => setDepthLevel(v as any)}>
                      <SelectTrigger data-testid="select-comparison-depth-level" className="dark:bg-gray-800 dark:border-gray-600">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="surface">Surface (overview)</SelectItem>
                        <SelectItem value="moderate">Moderate (balanced)</SelectItem>
                        <SelectItem value="deep">Deep (thorough analysis)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label className="text-sm text-gray-600 dark:text-gray-400">Sophistication</Label>
                    <Select value={sophisticationLevel} onValueChange={(v) => setSophisticationLevel(v as any)}>
                      <SelectTrigger data-testid="select-comparison-sophistication" className="dark:bg-gray-800 dark:border-gray-600">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="general">General audience</SelectItem>
                        <SelectItem value="academic">Academic</SelectItem>
                        <SelectItem value="expert">Expert level</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="border-t dark:border-gray-700 pt-4 mb-4">
                  <h3 className="font-medium mb-3 dark:text-white">Save / Load Sets</h3>
                  <div className="flex gap-2 mb-3">
                    <Input
                      value={setName}
                      onChange={(e) => setSetName(e.target.value)}
                      placeholder="Set name..."
                      data-testid="input-comparison-set-name"
                      className="dark:bg-gray-800 dark:border-gray-600"
                    />
                    <Button 
                      onClick={handleSaveSet} 
                      size="icon" 
                      variant="outline"
                      disabled={isSaving}
                      data-testid="button-save-comparison-set"
                    >
                      {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                    </Button>
                  </div>

                  {isLoadingSets ? (
                    <div className="flex justify-center py-4">
                      <Loader2 className="h-5 w-5 animate-spin text-gray-400" />
                    </div>
                  ) : savedSets.length > 0 ? (
                    <div className="space-y-2 max-h-40 overflow-y-auto">
                      {savedSets.map((set) => (
                        <div key={set.id} className="flex items-center justify-between bg-white dark:bg-gray-800 p-2 rounded border dark:border-gray-600 text-sm">
                          <button
                            className="text-left flex-1 hover:text-purple-600 dark:text-gray-300"
                            onClick={() => handleLoadSet(set)}
                            data-testid={`button-load-comparison-set-${set.id}`}
                          >
                            <FolderOpen className="h-3 w-3 inline mr-1" />
                            {set.name}
                          </button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6"
                            onClick={() => set.id && handleDeleteSet(set.id)}
                            data-testid={`button-delete-comparison-set-${set.id}`}
                          >
                            <Trash2 className="h-3 w-3 text-red-500" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  ) : !isLoggedIn ? (
                    <p className="text-sm text-amber-600 text-center py-2">Log in to save/load sets</p>
                  ) : (
                    <p className="text-sm text-gray-500 text-center py-2">No saved sets</p>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <ScrollArea className="flex-1 p-4">
              {streamProgress && (
                <div className="mb-4 p-3 bg-purple-50 dark:bg-purple-900/30 rounded-lg border border-purple-200 dark:border-purple-700">
                  <div className="flex items-center gap-2 mb-2">
                    <Loader2 className="h-4 w-4 animate-spin text-purple-600" />
                    <span className="text-sm font-medium text-purple-700 dark:text-purple-300">
                      Generating answer {streamProgress.current} of {streamProgress.total}
                    </span>
                  </div>
                  {streamProgress.currentQuestion && (
                    <p className="text-xs text-purple-600 dark:text-purple-400 truncate">
                      Current: {streamProgress.currentQuestion}
                    </p>
                  )}
                  <div className="mt-2 h-2 bg-purple-100 dark:bg-purple-800 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-purple-500 transition-all duration-300"
                      style={{ width: `${(streamProgress.current / streamProgress.total) * 100}%` }}
                    />
                  </div>
                </div>
              )}
              {isLoadingAnswers && generatedAnswers.length === 0 && !streamProgress ? (
                <div className="flex flex-col items-center justify-center py-12">
                  <Loader2 className="h-8 w-8 animate-spin text-purple-600 mb-4" />
                  <p className="text-gray-600 dark:text-gray-400">Starting comparative analysis...</p>
                  <p className="text-sm text-gray-400 dark:text-gray-500 mt-1">Connecting to AI service</p>
                </div>
              ) : (
                <div className="space-y-6">
                  {generatedAnswers.map((item, index) => (
                    item && (
                      <div key={index} className="border dark:border-gray-700 rounded-lg p-4 animate-in fade-in duration-300">
                        <h4 className="font-medium text-purple-700 dark:text-purple-400 mb-2">Q: {item.question}</h4>
                        <p className="text-gray-700 dark:text-gray-300 whitespace-pre-wrap">{item.answer}</p>
                      </div>
                    )
                  ))}
                </div>
              )}
            </ScrollArea>
          )}
        </div>

        <div className="p-4 border-t dark:border-gray-700 flex justify-between items-center bg-gray-50 dark:bg-gray-900">
          <div className="text-sm text-gray-500 dark:text-gray-400">
            {showAnswers && streamProgress 
              ? `${generatedAnswers.filter(Boolean).length} of ${streamProgress.total} answers generated`
              : `${getAllQuestions().length} question${getAllQuestions().length !== 1 ? 's' : ''} selected`
            }
          </div>
          <div className="flex gap-2">
            {showAnswers && generatedAnswers.length > 0 && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleCopyAnswers}
                  data-testid="button-copy-comparison-answers"
                >
                  <Copy className="h-4 w-4 mr-1" />
                  {copied ? 'Copied!' : 'Copy'}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleDownloadAnswers}
                  data-testid="button-download-comparison-answers"
                >
                  <Download className="h-4 w-4 mr-1" />
                  Download
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowAnswers(false)}
                  data-testid="button-back-to-comparison-questions"
                >
                  Back to Questions
                </Button>
              </>
            )}
            <Button
              onClick={handleGenerateAnswers}
              disabled={isLoadingAnswers || getAllQuestions().length === 0}
              className="bg-purple-600 hover:bg-purple-700"
              data-testid="button-generate-comparison-answers"
            >
              {isLoadingAnswers ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Generating...
                </>
              ) : (
                'Generate Answers'
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
