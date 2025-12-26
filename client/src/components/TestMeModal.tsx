import { useState, useEffect } from 'react';
import { X, Download, Copy, CheckCircle } from 'lucide-react';
import { Button } from './ui/button';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { RadioGroup, RadioGroupItem } from './ui/radio-group';
import { Label } from './ui/label';
import { Textarea } from './ui/textarea';
import { Slider } from './ui/slider';
import { Badge } from './ui/badge';
import { Progress } from './ui/progress';
import { useToast } from '@/hooks/use-toast';

interface Question {
  id: number;
  type: 'multiple_choice' | 'short_answer';
  question: string;
  options?: string[];
  correct_answer: string;
  explanation: string;
  category: string;
}

interface TestData {
  questions: Question[];
  categories: string[];
  textLength: number;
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
  }>;
  categoryScores: Record<string, { correct: number; total: number }>;
}

interface TestMeModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedText: string;
  isGenerating: boolean;
}

export default function TestMeModal({ isOpen, onClose, selectedText, isGenerating }: TestMeModalProps) {
  const [testData, setTestData] = useState<TestData | null>(null);
  const [userAnswers, setUserAnswers] = useState<Record<number, string>>({});
  const [results, setResults] = useState<GradingResult | null>(null);
  const [isGrading, setIsGrading] = useState(false);
  const [currentStep, setCurrentStep] = useState<'generate' | 'take' | 'results'>('generate');
  const [isGeneratingTest, setIsGeneratingTest] = useState(false);
  const [difficulty, setDifficulty] = useState([5]);
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (isOpen && selectedText) {
      setCurrentStep('generate');
    }
  }, [isOpen, selectedText]);

  useEffect(() => {
    if (!isOpen) {
      setTestData(null);
      setUserAnswers({});
      setResults(null);
      setCurrentStep('generate');
      setIsGeneratingTest(false);
      setDifficulty([5]);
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

  const getEstimatedQuestions = () => {
    const len = selectedText.length;
    if (len < 2500) return "~10";
    if (len < 7500) return "~15";
    if (len < 15000) return "~20";
    if (len < 30000) return "~25";
    return "~30";
  };

  const handleGenerateTest = async () => {
    setIsGeneratingTest(true);
    try {
      const response = await fetch('/api/generate-test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          selectedText,
          provider: 'openai',
          difficulty: difficulty[0]
        }),
      });

      if (!response.ok) throw new Error('Failed to generate test');

      const data = await response.json();
      setTestData(data);
      setCurrentStep('take');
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
      const response = await fetch('/api/grade-test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          questions: testData.questions,
          userAnswers,
          selectedText,
          provider: 'openai'
        }),
      });

      if (!response.ok) throw new Error('Failed to grade test');

      const gradingResults = await response.json();
      setResults(gradingResults);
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
    
    let text = `TEST RESULTS\n${"=".repeat(50)}\n\n`;
    text += `Score: ${results.score}/${results.totalQuestions} (${Math.round(results.score / results.totalQuestions * 100)}%)\n\n`;
    text += `CATEGORY BREAKDOWN:\n`;
    Object.entries(results.categoryScores).forEach(([cat, scores]) => {
      text += `  ${cat}: ${scores.correct}/${scores.total}\n`;
    });
    text += `\nDETAILED RESULTS:\n`;
    results.feedback.forEach((fb, idx) => {
      const q = testData.questions.find(q => q.id === fb.questionId);
      text += `\n${idx + 1}. [${q?.category}] ${q?.question}\n`;
      text += `   Your answer: ${fb.userAnswer}\n`;
      text += `   Correct: ${fb.isCorrect ? 'Yes' : 'No'}\n`;
      if (!fb.isCorrect) text += `   Correct answer: ${fb.correctAnswer}\n`;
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
    
    let text = `TEST RESULTS\n${"=".repeat(50)}\n\n`;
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
      if (q?.options) text += `Options:\n${q.options.join('\n')}\n\n`;
      text += `Your answer: ${fb.userAnswer || '(no answer)'}\n`;
      text += `Result: ${fb.isCorrect ? 'CORRECT' : 'INCORRECT'}\n`;
      if (!fb.isCorrect) text += `Correct answer: ${fb.correctAnswer}\n`;
      text += `\nExplanation: ${fb.explanation}\n`;
    });
    
    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `test-results-${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadTest = () => {
    if (!testData) return;
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    
    let text = `TEST - ${getDifficultyLabel(difficulty[0])} Level\n${"=".repeat(50)}\n\n`;
    testData.categories.forEach(category => {
      const catQuestions = testData.questions.filter(q => q.category === category);
      if (catQuestions.length === 0) return;
      text += `\n${category.toUpperCase()}\n${"-".repeat(40)}\n\n`;
      catQuestions.forEach((q, i) => {
        text += `${i + 1}. ${q.question}\n`;
        if (q.options) q.options.forEach(opt => { text += `   ${opt}\n`; });
        text += '\n';
      });
    });
    
    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `test-${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const getCategoryBadgeColor = (category: string) => {
    const colors: Record<string, string> = {
      'Factual Comprehension': 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200',
      'Conceptual Understanding': 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
      'Analysis & Interpretation': 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200',
      'Application & Synthesis': 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200',
      'Critical Evaluation': 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
    };
    return colors[category] || 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200';
  };

  const answeredCount = Object.keys(userAnswers).length;
  const totalQuestions = testData?.questions.length || 0;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" data-testid="test-me-modal">
      <Card className="w-full max-w-4xl max-h-[90vh] flex flex-col">
        <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
          <CardTitle className="text-lg">Test Me</CardTitle>
          <Button size="icon" variant="ghost" onClick={onClose} data-testid="button-close-test">
            <X className="h-4 w-4" />
          </Button>
        </CardHeader>
        
        <CardContent className="flex-1 overflow-hidden flex flex-col min-h-0">
          {currentStep === 'generate' && (
            <div className="space-y-6">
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
                    <li>Factual Comprehension</li>
                    <li>Conceptual Understanding</li>
                    <li>Analysis & Interpretation</li>
                    <li>Application & Synthesis</li>
                    <li>Critical Evaluation</li>
                  </ul>
                  <p className="text-xs text-muted-foreground mt-2">
                    Estimated: {getEstimatedQuestions()} questions (proportional to text length)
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
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-sm text-muted-foreground">
                    Progress: {answeredCount}/{totalQuestions} answered
                  </span>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={handleDownloadTest} data-testid="button-download-test">
                      <Download className="h-4 w-4 mr-1" />
                      Download
                    </Button>
                    <Button
                      onClick={handleSubmitTest}
                      disabled={isGrading || answeredCount === 0}
                      size="sm"
                      data-testid="button-submit-test"
                    >
                      {isGrading ? 'Grading...' : 'Submit Test'}
                    </Button>
                  </div>
                </div>
                <Progress value={(answeredCount / totalQuestions) * 100} className="h-2" />
              </div>
              
              <div className="flex-1 min-h-0 overflow-y-auto">
                <div className="space-y-4 pr-2">
                  {testData.questions.map((question, idx) => (
                    <div key={question.id} className="border rounded-lg p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2 flex-wrap">
                            <span className="font-medium text-sm">Q{idx + 1}</span>
                            <Badge className={`text-xs ${getCategoryBadgeColor(question.category)}`}>
                              {question.category}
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
                      
                      {question.type === 'short_answer' && (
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
              <div className="mb-4 space-y-4 flex-shrink-0">
                <div className="flex items-center justify-between gap-2 flex-wrap">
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
                
                <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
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
              
              <div className="flex-1 min-h-0 overflow-y-auto">
                <div className="space-y-4 pr-2">
                  {results.feedback.map((fb, idx) => {
                    const question = testData.questions.find(q => q.id === fb.questionId);
                    if (!question) return null;
                    
                    return (
                      <div 
                        key={fb.questionId} 
                        className={`border rounded-lg p-4 space-y-2 ${
                          fb.isCorrect 
                            ? 'border-green-200 bg-green-50 dark:border-green-800 dark:bg-green-950' 
                            : 'border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-950'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1 flex-wrap">
                              <span className="font-medium text-sm">Q{idx + 1}</span>
                              <Badge className={`text-xs ${getCategoryBadgeColor(question.category)}`}>
                                {question.category}
                              </Badge>
                              <Badge variant={fb.isCorrect ? "default" : "destructive"} className="text-xs">
                                {fb.isCorrect ? 'Correct' : 'Incorrect'}
                              </Badge>
                            </div>
                            <p className="text-sm font-medium">{question.question}</p>
                          </div>
                        </div>
                        
                        <div className="text-sm space-y-1">
                          <p><span className="text-muted-foreground">Your answer:</span> {fb.userAnswer}</p>
                          {!fb.isCorrect && (
                            <p><span className="text-muted-foreground">Correct answer:</span> {fb.correctAnswer}</p>
                          )}
                          <p className="text-muted-foreground italic">{fb.explanation}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
