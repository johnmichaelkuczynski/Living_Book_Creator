import { useState, useEffect } from 'react';
import { X, Download, ChevronRight, CheckCircle, XCircle, Copy } from 'lucide-react';
import { Button } from './ui/button';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { RadioGroup, RadioGroupItem } from './ui/radio-group';
import { Label } from './ui/label';
import { Textarea } from './ui/textarea';
import { ScrollArea } from './ui/scroll-area';
import { Separator } from './ui/separator';
import { Slider } from './ui/slider';
import { Badge } from './ui/badge';
import { Progress } from './ui/progress';
import { useToast } from '@/hooks/use-toast';

interface TestQuestion {
  id: number;
  type: 'multiple_choice' | 'short_answer' | 'comparison' | 'synthesis';
  question: string;
  options?: string[];
  correct_answer: string;
  explanation: string;
  category: string;
  documentFocus: 'A' | 'B' | 'Both';
}

interface TestData {
  questions: TestQuestion[];
  metadata: {
    titleA: string;
    titleB: string;
    totalQuestions: number;
    categoryCounts: Record<string, number>;
  };
}

interface GradingResult {
  score: number;
  totalQuestions: number;
  feedback: Array<{
    questionId: number;
    isCorrect: boolean;
    userAnswer: string;
    correctAnswer: string;
    explanation: string;
    category: string;
  }>;
  categoryScores: Record<string, { correct: number; total: number }>;
}

interface TwoDocumentTestMeModalProps {
  isOpen: boolean;
  onClose: () => void;
  documentA: any | null;
  documentB: any | null;
  selectedTextA: string;
  selectedTextB: string;
}

export default function TwoDocumentTestMeModal({ 
  isOpen, 
  onClose, 
  documentA,
  documentB,
  selectedTextA,
  selectedTextB
}: TwoDocumentTestMeModalProps) {
  const { toast } = useToast();
  const [testData, setTestData] = useState<TestData | null>(null);
  const [userAnswers, setUserAnswers] = useState<Record<number, string>>({});
  const [results, setResults] = useState<GradingResult | null>(null);
  const [currentStep, setCurrentStep] = useState<'generate' | 'take' | 'results'>('generate');
  const [isGeneratingTest, setIsGeneratingTest] = useState(false);
  const [isGrading, setIsGrading] = useState(false);
  const [difficulty, setDifficulty] = useState([5]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [copied, setCopied] = useState(false);

  const titleA = documentA?.title || documentA?.originalName || 'Document A';
  const titleB = documentB?.title || documentB?.originalName || 'Document B';

  const cleanHtmlText = (html: string): string => {
    if (!html) return '';
    const doc = new DOMParser().parseFromString(html, 'text/html');
    return doc.body.textContent || doc.body.innerText || '';
  };

  const getDocumentContent = () => {
    let textA = selectedTextA;
    let textB = selectedTextB;
    
    if (!textA && documentA?.content) {
      textA = cleanHtmlText(documentA.content);
    }
    if (!textB && documentB?.content) {
      textB = cleanHtmlText(documentB.content);
    }
    
    return { textA, textB };
  };

  useEffect(() => {
    if (!isOpen) {
      setTestData(null);
      setUserAnswers({});
      setResults(null);
      setCurrentStep('generate');
      setIsGeneratingTest(false);
      setDifficulty([5]);
      setCurrentQuestionIndex(0);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const getDifficultyLabel = (level: number) => {
    switch (level) {
      case 1: return "Remedial";
      case 2: return "Basic";
      case 3: return "Elementary";
      case 4: return "Intermediate";
      case 5: return "Standard";
      case 6: return "Advanced";
      case 7: return "Expert";
      case 8: return "Graduate";
      case 9: return "Professional";
      case 10: return "PhD Level";
      default: return "Standard";
    }
  };

  const handleGenerateTest = async () => {
    const { textA, textB } = getDocumentContent();
    
    if (!textA || !textB) {
      toast({
        title: "Missing content",
        description: "Both documents are required to generate a test.",
        variant: "destructive"
      });
      return;
    }

    setIsGeneratingTest(true);
    try {
      const response = await fetch('/api/two-doc-test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          documentA: textA,
          documentB: textB,
          titleA,
          titleB,
          difficulty: difficulty[0]
        }),
      });

      if (!response.ok) throw new Error('Failed to generate test');

      const data = await response.json();
      setTestData(data);
      setCurrentStep('take');
      setCurrentQuestionIndex(0);
      
      toast({
        title: "Test generated",
        description: `${data.questions.length} questions across ${Object.keys(data.metadata.categoryCounts).length} categories`
      });
    } catch (error) {
      console.error('Error generating test:', error);
      toast({
        title: "Error",
        description: "Failed to generate test. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsGeneratingTest(false);
    }
  };

  const handleSubmitTest = async () => {
    if (!testData) return;

    setIsGrading(true);
    try {
      const response = await fetch('/api/two-doc-test/grade', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          questions: testData.questions,
          userAnswers
        }),
      });

      if (!response.ok) throw new Error('Failed to grade test');

      const gradingData = await response.json();
      setResults(gradingData);
      setCurrentStep('results');
    } catch (error) {
      console.error('Error grading test:', error);
      toast({
        title: "Error",
        description: "Failed to grade test. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsGrading(false);
    }
  };

  const handleCopyResults = () => {
    if (!results || !testData) return;
    if (typeof navigator === 'undefined' || !navigator.clipboard) {
      toast({ title: "Clipboard not available", variant: "destructive" });
      return;
    }
    
    let text = `TWO-DOCUMENT TEST RESULTS\n`;
    text += `${"=".repeat(50)}\n\n`;
    text += `Documents: "${titleA}" vs "${titleB}"\n`;
    text += `Score: ${results.score}/${results.totalQuestions} (${Math.round(results.score / results.totalQuestions * 100)}%)\n\n`;
    
    text += `CATEGORY BREAKDOWN:\n`;
    Object.entries(results.categoryScores).forEach(([cat, scores]) => {
      text += `  ${cat}: ${scores.correct}/${scores.total}\n`;
    });
    
    text += `\nDETAILED RESULTS:\n`;
    results.feedback.forEach((fb, idx) => {
      const q = testData.questions.find(q => q.id === fb.questionId);
      text += `\n${idx + 1}. ${q?.question}\n`;
      text += `   Your answer: ${fb.userAnswer}\n`;
      text += `   Correct: ${fb.isCorrect ? 'Yes' : 'No'}\n`;
      if (!fb.isCorrect) {
        text += `   Correct answer: ${fb.correctAnswer}\n`;
      }
      text += `   Explanation: ${fb.explanation}\n`;
    });
    
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast({ title: "Copied to clipboard" });
  };

  const handleDownloadResults = () => {
    if (!results || !testData) return;
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      toast({ title: "Download not available", variant: "destructive" });
      return;
    }
    
    let text = `TWO-DOCUMENT TEST RESULTS\n`;
    text += `${"=".repeat(50)}\n\n`;
    text += `Documents: "${titleA}" vs "${titleB}"\n`;
    text += `Difficulty: ${getDifficultyLabel(difficulty[0])}\n`;
    text += `Score: ${results.score}/${results.totalQuestions} (${Math.round(results.score / results.totalQuestions * 100)}%)\n\n`;
    
    text += `CATEGORY BREAKDOWN:\n`;
    Object.entries(results.categoryScores).forEach(([cat, scores]) => {
      const pct = Math.round(scores.correct / scores.total * 100);
      text += `  ${cat}: ${scores.correct}/${scores.total} (${pct}%)\n`;
    });
    
    text += `\n${"=".repeat(50)}\nDETAILED RESULTS\n${"=".repeat(50)}\n`;
    
    results.feedback.forEach((fb, idx) => {
      const q = testData.questions.find(q => q.id === fb.questionId);
      text += `\n--- Question ${idx + 1} [${q?.category}] ---\n`;
      text += `Q: ${q?.question}\n\n`;
      if (q?.options) {
        text += `Options:\n${q.options.join('\n')}\n\n`;
      }
      text += `Your answer: ${fb.userAnswer || '(no answer)'}\n`;
      text += `Result: ${fb.isCorrect ? 'CORRECT' : 'INCORRECT'}\n`;
      if (!fb.isCorrect) {
        text += `Correct answer: ${fb.correctAnswer}\n`;
      }
      text += `\nExplanation: ${fb.explanation}\n`;
    });
    
    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `two-doc-test-results-${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const getFocusBadgeColor = (focus: string) => {
    switch (focus) {
      case 'A': return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200';
      case 'B': return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200';
      default: return 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200';
    }
  };

  const answeredCount = Object.keys(userAnswers).length;
  const totalQuestions = testData?.questions.length || 0;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" data-testid="two-doc-test-modal">
      <Card className="w-full max-w-4xl max-h-[90vh] flex flex-col">
        <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
          <CardTitle className="text-lg">
            Two-Document Test
          </CardTitle>
          <Button size="icon" variant="ghost" onClick={onClose} data-testid="button-close-test">
            <X className="h-4 w-4" />
          </Button>
        </CardHeader>
        
        <CardContent className="flex-1 overflow-hidden flex flex-col">
          {currentStep === 'generate' && (
            <div className="space-y-6">
              <div className="space-y-2">
                <h3 className="font-medium">Comparing:</h3>
                <div className="flex flex-wrap gap-2">
                  <Badge variant="outline" className="bg-blue-50 dark:bg-blue-950">{titleA}</Badge>
                  <span className="text-muted-foreground">vs</span>
                  <Badge variant="outline" className="bg-green-50 dark:bg-green-950">{titleB}</Badge>
                </div>
              </div>
              
              <div className="space-y-4">
                <div>
                  <Label className="text-sm font-medium mb-2 block">
                    Difficulty Level: {getDifficultyLabel(difficulty[0])} ({difficulty[0]}/10)
                  </Label>
                  <Slider
                    value={difficulty}
                    onValueChange={setDifficulty}
                    min={1}
                    max={10}
                    step={1}
                    className="w-full"
                    data-testid="slider-difficulty"
                  />
                  <div className="flex justify-between text-xs text-muted-foreground mt-1">
                    <span>Remedial</span>
                    <span>PhD Level</span>
                  </div>
                </div>
                
                <div className="bg-muted/50 rounded-md p-4 space-y-2">
                  <h4 className="font-medium text-sm">Test Categories:</h4>
                  <ul className="text-sm text-muted-foreground space-y-1">
                    <li>Document A Comprehension (4 questions)</li>
                    <li>Document B Comprehension (4 questions)</li>
                    <li>Comparative Analysis (6 questions)</li>
                    <li>Critical Evaluation (6 questions)</li>
                    <li>Synthesis & Integration (6 questions)</li>
                    <li>Application & Implications (6 questions)</li>
                  </ul>
                  <p className="text-xs text-muted-foreground mt-2">
                    Total: ~32 questions covering both documents comprehensively
                  </p>
                </div>
              </div>
              
              <Button 
                onClick={handleGenerateTest} 
                disabled={isGeneratingTest}
                className="w-full"
                data-testid="button-generate-test"
              >
                {isGeneratingTest ? 'Generating Test...' : 'Generate Test'}
              </Button>
            </div>
          )}

          {currentStep === 'take' && testData && (
            <div className="flex flex-col h-full min-h-0">
              <div className="mb-4 space-y-2 flex-shrink-0">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">
                    Progress: {answeredCount}/{totalQuestions} answered
                  </span>
                  <Button
                    onClick={handleSubmitTest}
                    disabled={isGrading || answeredCount === 0}
                    size="sm"
                    data-testid="button-submit-test"
                  >
                    {isGrading ? 'Grading...' : 'Submit Test'}
                  </Button>
                </div>
                <Progress value={(answeredCount / totalQuestions) * 100} className="h-2" />
              </div>
              
              <div className="flex-1 min-h-0 overflow-y-auto">
                <div className="space-y-6 pr-2">
                  {testData.questions.map((question, idx) => (
                    <div key={question.id} className="border rounded-lg p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <span className="font-medium text-sm">Q{idx + 1}</span>
                            <Badge variant="secondary" className="text-xs">{question.category}</Badge>
                            <Badge className={`text-xs ${getFocusBadgeColor(question.documentFocus)}`}>
                              {question.documentFocus === 'A' ? titleA : 
                               question.documentFocus === 'B' ? titleB : 'Both'}
                            </Badge>
                          </div>
                          <p className="text-sm">{question.question}</p>
                        </div>
                        {userAnswers[question.id] && (
                          <CheckCircle className="h-4 w-4 text-green-500 flex-shrink-0" />
                        )}
                      </div>
                      
                      {question.type === 'multiple_choice' && question.options && (
                        <RadioGroup
                          value={userAnswers[question.id] || ''}
                          onValueChange={(value) => setUserAnswers(prev => ({ ...prev, [question.id]: value }))}
                          className="space-y-2"
                        >
                          {question.options.map((option, optIdx) => (
                            <div key={optIdx} className="flex items-center space-x-2">
                              <RadioGroupItem value={option} id={`q${question.id}-opt${optIdx}`} />
                              <Label htmlFor={`q${question.id}-opt${optIdx}`} className="text-sm cursor-pointer">
                                {option}
                              </Label>
                            </div>
                          ))}
                        </RadioGroup>
                      )}
                      
                      {(question.type === 'short_answer' || question.type === 'comparison' || question.type === 'synthesis') && (
                        <Textarea
                          placeholder="Type your answer here..."
                          value={userAnswers[question.id] || ''}
                          onChange={(e) => setUserAnswers(prev => ({ ...prev, [question.id]: e.target.value }))}
                          className="min-h-[80px]"
                          data-testid={`textarea-answer-${question.id}`}
                        />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {currentStep === 'results' && results && testData && (
            <div className="flex flex-col h-full min-h-0">
              <div className="mb-4 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-2xl font-bold">
                      {results.score}/{results.totalQuestions}
                    </h3>
                    <p className="text-muted-foreground">
                      {Math.round(results.score / results.totalQuestions * 100)}% correct
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={handleCopyResults} data-testid="button-copy-results">
                      <Copy className="h-4 w-4 mr-1" />
                      {copied ? 'Copied!' : 'Copy'}
                    </Button>
                    <Button variant="outline" size="sm" onClick={handleDownloadResults} data-testid="button-download-results">
                      <Download className="h-4 w-4 mr-1" />
                      Download
                    </Button>
                  </div>
                </div>
                
                <div className="grid grid-cols-2 gap-2">
                  {Object.entries(results.categoryScores).map(([category, scores]) => (
                    <div key={category} className="bg-muted/50 rounded p-2">
                      <div className="text-xs text-muted-foreground truncate">{category}</div>
                      <div className="font-medium text-sm">
                        {scores.correct}/{scores.total} ({Math.round(scores.correct / scores.total * 100)}%)
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              
              <Separator className="my-2" />
              
              <ScrollArea className="flex-1">
                <div className="space-y-4 pr-4">
                  {results.feedback.map((fb, idx) => {
                    const question = testData.questions.find(q => q.id === fb.questionId);
                    return (
                      <div key={fb.questionId} className={`border rounded-lg p-4 ${fb.isCorrect ? 'border-green-200 bg-green-50/50 dark:border-green-800 dark:bg-green-950/20' : 'border-red-200 bg-red-50/50 dark:border-red-800 dark:bg-red-950/20'}`}>
                        <div className="flex items-start gap-2 mb-2">
                          {fb.isCorrect ? (
                            <CheckCircle className="h-5 w-5 text-green-500 flex-shrink-0" />
                          ) : (
                            <XCircle className="h-5 w-5 text-red-500 flex-shrink-0" />
                          )}
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="font-medium text-sm">Q{idx + 1}</span>
                              <Badge variant="secondary" className="text-xs">{fb.category}</Badge>
                            </div>
                            <p className="text-sm">{question?.question}</p>
                          </div>
                        </div>
                        
                        <div className="ml-7 space-y-2 text-sm">
                          <div>
                            <span className="text-muted-foreground">Your answer: </span>
                            <span className={fb.isCorrect ? 'text-green-700 dark:text-green-300' : 'text-red-700 dark:text-red-300'}>
                              {fb.userAnswer || '(no answer)'}
                            </span>
                          </div>
                          {!fb.isCorrect && (
                            <div>
                              <span className="text-muted-foreground">Correct answer: </span>
                              <span className="text-green-700 dark:text-green-300">{fb.correctAnswer}</span>
                            </div>
                          )}
                          <div className="text-muted-foreground text-xs mt-2">
                            {fb.explanation}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </ScrollArea>
              
              <div className="mt-4 pt-4 border-t flex justify-between">
                <Button variant="outline" onClick={() => {
                  setUserAnswers({});
                  setResults(null);
                  setCurrentStep('take');
                }} data-testid="button-retake-test">
                  Retake Test
                </Button>
                <Button variant="outline" onClick={() => {
                  setTestData(null);
                  setUserAnswers({});
                  setResults(null);
                  setCurrentStep('generate');
                }} data-testid="button-new-test">
                  New Test
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
