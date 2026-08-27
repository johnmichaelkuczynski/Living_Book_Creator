import { useState, useRef } from 'react';
import { Settings, Info, Send, FileText, RotateCcw, Upload, Mic, Volume2, FileEdit, GraduationCap, ClipboardCheck, Network, Quote, List, MessageSquare, Scale, HelpCircle, BookOpen, ListTree, FileOutput, X, Loader2, Edit3, GitBranch } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@/components/ui/resizable';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';
import FileUpload from '@/components/FileUpload';
import SmartDocumentViewer from '@/components/SmartDocumentViewer';
import ChunkedDocumentViewer from '@/components/ChunkedDocumentViewer';
import ChatInterface from '@/components/ChatInterface';
import TextSelectionHandler from '@/components/TextSelectionHandler';
import StudyGuideOutput from '@/components/StudyGuideOutput';
import SimpleStudyGuide from '@/components/SimpleStudyGuide';
import StudyGuideModal from '@/components/StudyGuideModal';
import TestMeModal from '@/components/TestMeModal';
import PodcastModal from '@/components/PodcastModal';
import RewriteModal from '@/components/RewriteModal';
import SummaryThesisModal from '@/components/SummaryThesisModal';
import ThesisDeepDiveModal from '@/components/ThesisDeepDiveModal';
import SuggestedReadingsModal from '@/components/SuggestedReadingsModal';
import PositionStatementModal from '@/components/PositionStatementModal';
import DialecticalAnalysisModal from '@/components/DialecticalAnalysisModal';
import ResizableChatPanel from '@/components/ResizableChatPanel';
import QuestionSetModal from '@/components/QuestionSetModal';
import StructuredDiagramModal from '@/components/StructuredDiagramModal';
import LargeDocumentWorkspace, { type CoherenceOperation } from '@/components/coherence/LargeDocumentWorkspace';
import zhiLogo from '@/assets/zhi-logo.png';

import LoadingIndicator from '@/components/LoadingIndicator';
// Import chunkDocument function - we'll implement a client-side version

export default function Home() {
  const [currentDocument, setCurrentDocument] = useState<any>(null);
  const [documentChunks, setDocumentChunks] = useState<any>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [message, setMessage] = useState('');
  const [selectedProvider, setSelectedProvider] = useState('openai');
  const [isRewritePanelOpen, setIsRewritePanelOpen] = useState(false);
  const [textInput, setTextInput] = useState('');
  const [inputMode, setInputMode] = useState<'upload' | 'text'>('upload');
  // const [showSelectionPopup, setShowSelectionPopup] = useState(false); // REMOVED
  const [selectedText, setSelectedText] = useState('');
  const [studyGuideContent, setStudyGuideContent] = useState('');
  const [showStudyGuide, setShowStudyGuide] = useState(false);
  const [showStudyGuideModal, setShowStudyGuideModal] = useState(false);
  const [isGeneratingStudyGuide, setIsGeneratingStudyGuide] = useState(false);

  const [isProcessingSelection, setIsProcessingSelection] = useState(false);
  const [podcastDialogue, setPodcastDialogue] = useState('');
  const [showPodcastModal, setShowPodcastModal] = useState(false);
  const [showRewriteModal, setShowRewriteModal] = useState(false);
  const [podcastType, setPodcastType] = useState<'standard' | 'modern'>('standard');
  const [summaryThesisContent, setSummaryThesisContent] = useState('');
  const [showSummaryThesis, setShowSummaryThesis] = useState(false);
  const [isGeneratingSummaryThesis, setIsGeneratingSummaryThesis] = useState(false);
  const [thesisDeepDiveContent, setThesisDeepDiveContent] = useState('');
  const [showThesisDeepDive, setShowThesisDeepDive] = useState(false);
  const [isGeneratingThesisDeepDive, setIsGeneratingThesisDeepDive] = useState(false);
  const [suggestedReadingsContent, setSuggestedReadingsContent] = useState('');
  const [showSuggestedReadings, setShowSuggestedReadings] = useState(false);
  const [isGeneratingSuggestedReadings, setIsGeneratingSuggestedReadings] = useState(false);
  const [showTestModal, setShowTestModal] = useState(false);
  const [showStructuredDiagram, setShowStructuredDiagram] = useState(false);
  const [isGeneratingTest, setIsGeneratingTest] = useState(false);
  const [positionStatementContent, setPositionStatementContent] = useState('');
  const [showPositionStatement, setShowPositionStatement] = useState(false);
  const [isGeneratingPositionStatement, setIsGeneratingPositionStatement] = useState(false);
  const [positionStatementWithQuotes, setPositionStatementWithQuotes] = useState(false);
  const [dialecticalAnalysisContent, setDialecticalAnalysisContent] = useState('');
  const [showDialecticalAnalysis, setShowDialecticalAnalysis] = useState(false);
  const [isGeneratingDialecticalAnalysis, setIsGeneratingDialecticalAnalysis] = useState(false);
  const [fontSize, setFontSize] = useState(16); // Font size in pixels
  const [isChatCollapsed, setIsChatCollapsed] = useState(false);
  const [showQuestionSetModal, setShowQuestionSetModal] = useState(false);
  const [strictOutline, setStrictOutline] = useState<any>(null);
  const [fullDocOutput, setFullDocOutput] = useState<string>("");
  const [customInstructions, setCustomInstructions] = useState<string>("");
  const [showOutlineFirst, setShowOutlineFirst] = useState<boolean>(true);
  const [isGeneratingOutline, setIsGeneratingOutline] = useState(false);
  const [isGeneratingFullDoc, setIsGeneratingFullDoc] = useState(false);
  const [showFullDocModal, setShowFullDocModal] = useState(false);
  const [coherenceRequest, setCoherenceRequest] = useState<{ operation: CoherenceOperation; instruction: string; token: number }>({
    operation: 'query',
    instruction: '',
    token: 0,
  });

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const chatSectionRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const handleFileUploaded = (document: any) => {
    setCurrentDocument(document);
    setDocumentChunks(document ? {
      totalWordCount: document.totalWords ?? 0,
      chunkCount: document.chunkCount ?? 1,
    } : null);
  };

  const openCoherenceWorkspace = (operation: CoherenceOperation, instruction = '') => {
    setCoherenceRequest({ operation, instruction, token: Date.now() });
  };

  const useCoherentPath = (operation: CoherenceOperation, text: string, instruction = '') => {
    if (!currentDocument?.id) return false;
    let words = text === currentDocument.content ? (currentDocument.totalWords ?? 0) : 0;
    if (!words) {
      const matcher = /\S+/g;
      while (words <= 3000 && matcher.exec(text)) words++;
    }
    if (words <= 3000) return false;
    openCoherenceWorkspace(operation, instruction);
    toast({
      title: "Coherent large-document processing",
      description: "This selection will use the resumable whole-document coherence engine.",
    });
    return true;
  };

  const handleFileInput = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      await handleFile(e.target.files[0]);
    }
  };

  const handleTextSubmit = async () => {
    if (!textInput.trim()) {
      toast({
        title: "Empty text",
        description: "Please enter some text before submitting.",
        variant: "destructive",
      });
      return;
    }

    setIsUploading(true);
    
    try {
      // Send text to backend for processing
      const response = await fetch('/api/documents/create-from-text', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          content: textInput.trim(),
          title: `Text Input (${new Date().toLocaleTimeString()})`
        }),
      });
      
      if (!response.ok) {
        throw new Error(`Text processing failed: ${response.statusText}`);
      }
      
      const result = await response.json();
      handleFileUploaded(result);
      setTextInput('');
      
      toast({
        title: "Text processed successfully",
        description: "Your text is ready for analysis.",
      });
      
    } catch (error) {
      console.error('Text processing error:', error);
      toast({
        title: "Text processing failed",
        description: "There was an error processing your text. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
    }
  };

  const handleFile = async (file: File) => {
    const maxSize = 250 * 1024 * 1024;
    const allowedTypes = ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/msword', 'text/plain'];
    
    if (file.size > maxSize) {
      toast({
        title: "File too large",
        description: "Please select a file smaller than 250MB.",
        variant: "destructive",
      });
      return;
    }
    
    if (!allowedTypes.includes(file.type)) {
      toast({
        title: "Invalid file type",
        description: "Please select a PDF, Word document, or text file.",
        variant: "destructive",
      });
      return;
    }
    
    setIsUploading(true);
    
    try {
      const formData = new FormData();
      formData.append('file', file);
      
      const response = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });
      
      if (!response.ok) {
        throw new Error(`Upload failed: ${response.statusText}`);
      }
      
      const result = await response.json();
      handleFileUploaded(result);
      
    } catch (error) {
      console.error('Upload error:', error);
      toast({
        title: "Upload failed",
        description: "There was an error uploading your document. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
    }
  };

  // Send message mutation
  const sendMessageMutation = useMutation({
    mutationFn: async (messageData: { content: string; selectedText: string }) => {
      const endpoint = currentDocument 
        ? `/api/chat/${currentDocument.id}/message`
        : '/api/chat/message';
      
      console.log('🔍 MUTATION - Sending to server:', {
        message: messageData.content,
        selectedText: messageData.selectedText ? `"${messageData.selectedText.substring(0, 100)}..."` : 'null'
      });
        
      const response = await apiRequest('POST', endpoint, {
        message: messageData.content,
        provider: selectedProvider,
        selectedText: messageData.selectedText || null,
      });
      return response.json();
    },
    onSuccess: (data) => {
      if (currentDocument) {
        queryClient.invalidateQueries({ queryKey: ['/api/chat/' + currentDocument.id + '/messages'] });
      } else {
        // Handle response for non-document chats
        toast({
          title: "AI Response",
          description: data.message,
        });
      }
      if (textareaRef.current) {
        textareaRef.current.focus();
      }
    },
    onError: (error: any) => {
      console.error('Send message error:', error);
      
      let errorTitle = "Error sending message";
      let errorDescription = "Failed to send message. Please try again.";
      
      if (error.message?.includes("Document not found")) {
        errorTitle = "Document not found";
        errorDescription = "The document you're trying to chat with no longer exists. Please refresh the page and upload your document again.";
        // Clear the current document to prevent further errors
        setCurrentDocument(null);
        setDocumentChunks(null);
      } else if (error.message?.includes("Invalid document ID")) {
        errorTitle = "Invalid document";
        errorDescription = "There's an issue with the document. Please refresh the page and try again.";
        setCurrentDocument(null);
        setDocumentChunks(null);
      } else {
        errorDescription = error.message || errorDescription;
      }
      
      toast({
        title: errorTitle,
        description: errorDescription,
        variant: "destructive",
      });
    },
  });

  const handleSendMessage = () => {
    if (!message.trim()) return;
    
    // Check if we have a current document and it's valid
    if (currentDocument && (!currentDocument.id || isNaN(currentDocument.id))) {
      toast({
        title: "Invalid document",
        description: "There's an issue with the current document. Please refresh the page and upload your document again.",
        variant: "destructive",
      });
      setCurrentDocument(null);
      setDocumentChunks(null);
      return;
    }
    
    // Capture selected text at the moment of sending
    const currentSelectedText = selectedText;
    console.log('🔍 SENDING MESSAGE WITH SELECTED TEXT:', currentSelectedText ? `"${currentSelectedText.substring(0, 100)}..."` : 'null');
    console.log('🔍 FULL SELECTED TEXT LENGTH:', currentSelectedText ? currentSelectedText.length : 0);
    console.log('🔍 CURRENT DOCUMENT ID:', currentDocument?.id);
    
    // Store the selected text to be used in the mutation
    const messageData = {
      content: message.trim(),
      selectedText: currentSelectedText
    };
    
    sendMessageMutation.mutate(messageData);
    // Clear message and selected text after sending
    setMessage('');
    setSelectedText('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleRewriteClick = () => {
    setIsRewritePanelOpen(true);
  };

  const handleCloseRewritePanel = () => {
    setIsRewritePanelOpen(false);
  };

  const handleStartFresh = () => {
    setCurrentDocument(null);
    setDocumentChunks(null);
    setMessage('');
    queryClient.clear();
    toast({
      title: "Fresh start",
      description: "All documents and conversation history cleared.",
    });
  };

  // Mutation to create document from AI message
  const createDocumentMutation = useMutation({
    mutationFn: async ({ title, content }: { title: string; content: string }) => {
      const response = await apiRequest('POST', '/api/documents/create-from-text', {
        title,
        content
      });
      return response.json();
    },
    onSuccess: (document: any) => {
      setCurrentDocument(document);
      queryClient.invalidateQueries({ queryKey: ['/api/documents'] });
      toast({
        title: "Document created",
        description: `"${document.originalName}" is now available for analysis and rewriting.`,
      });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to create document",
        description: error.message || "Please try again.",
        variant: "destructive",
      });
    }
  });

  const handleMessageToDocument = (content: string, title: string) => {
    createDocumentMutation.mutate({ title, content });
  };

  // Bottom toolbar handlers
  const handleStudyGuide = async (text?: string) => {
    // Use passed text, or selected text, or entire document content
    const textToUse = text || selectedText || currentDocument?.content || '';
    if (useCoherentPath('study-guide', textToUse)) return;
    console.log('🎯 HANDLE STUDY GUIDE - Called with text:', textToUse.substring(0, 100) + '...');
    
    if (!textToUse.trim()) {
      toast({
        title: "No document content",
        description: "Please upload a document first.",
        variant: "destructive",
      });
      return;
    }

    // Prevent multiple simultaneous requests
    if (isProcessingSelection) {
      console.log('❌ Already processing selection, skipping...');
      return;
    }

    console.log('🎯 Starting Study Guide generation process...');
    
    // Clear previous content and show modal immediately
    setStudyGuideContent('');
    setIsProcessingSelection(true);
    setIsGeneratingStudyGuide(true);
    setShowStudyGuideModal(true); // Open modal immediately with loading state
    
    console.log('🎯 Modal state set - showStudyGuideModal:', true, 'isGeneratingStudyGuide:', true);

    try {
      const response = await fetch('/api/study-guide', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          selectedText: textToUse,
          documentTitle: currentDocument?.originalName || 'Document',
          provider: selectedProvider
        }),
      });

      if (!response.ok) {
        throw new Error(`Failed to generate study guide: ${response.statusText}`);
      }

      const data = await response.json();
      console.log('Study guide received:', data.studyGuide);
      setStudyGuideContent(data.studyGuide);
      // Keep modal open - it's already open from earlier setShowStudyGuideModal(true)
      console.log('Study guide content loaded:', data.studyGuide.length, 'characters');

      toast({
        title: "Study Guide Generated",
        description: "Your personalized study guide is ready!",
      });

    } catch (error) {
      console.error('Study guide generation error:', error);
      toast({
        title: "Failed to generate study guide",
        description: "Please try again with a different text selection.",
        variant: "destructive",
      });
      setShowStudyGuideModal(false); // Close modal on error
    } finally {
      setIsGeneratingStudyGuide(false);
      setIsProcessingSelection(false);
    }
  };

  const handleTestMe = async (text?: string) => {
    // Use passed text, or selected text, or entire document content
    const textToUse = text || selectedText || currentDocument?.content || '';
    if (useCoherentPath('test', textToUse)) return;
    if (!textToUse?.trim()) {
      toast({
        title: "No document content",
        description: "Please upload a document first.",
        variant: "destructive",
      });
      return;
    }

    if (isProcessingSelection) {
      return;
    }

    // Update selectedText state so the modal can use it
    setSelectedText(textToUse);
    setIsGeneratingTest(true);
    setShowTestModal(true);
    
    try {
      // Modal will handle the generation process
    } catch (error) {
      console.error('Test generation error:', error);
      toast({
        title: "Error",
        description: "Failed to prepare test generation.",
        variant: "destructive",
      });
      setShowTestModal(false);
    } finally {
      setIsGeneratingTest(false);
    }
  };

  const handleStrictOutline = async () => {
    const textToUse = currentDocument?.content || '';
    if (useCoherentPath('outline', textToUse, customInstructions)) return;
    if (!textToUse.trim()) {
      toast({
        title: "No document content",
        description: "Please upload a document first.",
        variant: "destructive",
      });
      return;
    }

    setIsGeneratingOutline(true);
    setStrictOutline(null);
    setFullDocOutput('');

    try {
      const response = await fetch('/api/generate-strict-outline', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: textToUse }),
      });

      if (!response.ok) {
        throw new Error('Failed to generate outline');
      }

      const outline = await response.json();
      setStrictOutline(outline);
      setFullDocOutput(JSON.stringify(outline, null, 2));
      setShowFullDocModal(true);

      toast({
        title: "Strict Outline Generated",
        description: `${outline.sections?.length || 0} sections identified.`,
      });
    } catch (error) {
      console.error('Strict outline error:', error);
      toast({
        title: "Failed to generate outline",
        description: "Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsGeneratingOutline(false);
    }
  };

  const handleFullDocument = async () => {
    const textToUse = currentDocument?.content || '';
    if (useCoherentPath('rewrite', textToUse, customInstructions)) return;
    if (!textToUse.trim()) {
      toast({
        title: "No document content",
        description: "Please upload a document first.",
        variant: "destructive",
      });
      return;
    }

    setIsGeneratingFullDoc(true);
    setShowFullDocModal(true);

    try {
      // Always generate full document automatically (outline + full content)
      const response = await fetch('/api/generate-full-document', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          text: textToUse, 
          customInstructions: customInstructions || undefined,
          showOutlineFirst: false 
        }),
      });

      if (!response.ok) throw new Error('Failed to generate document');
      const data = await response.json();
      setStrictOutline(data.outline);
      setFullDocOutput(data.document);

      toast({
        title: "Full Document Generated",
        description: "Your restructured document is ready.",
      });
    } catch (error) {
      console.error('Full document error:', error);
      toast({
        title: "Failed to generate document",
        description: "Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsGeneratingFullDoc(false);
    }
  };

  const handleContinueFromOutline = async () => {
    if (!strictOutline) return;
    
    const textToUse = currentDocument?.content || '';
    setIsGeneratingFullDoc(true);

    try {
      const response = await fetch('/api/generate-full-document-from-outline', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          text: textToUse, 
          customInstructions: customInstructions || undefined,
          outline: strictOutline 
        }),
      });

      if (!response.ok) throw new Error('Failed to generate document');
      const data = await response.json();
      setFullDocOutput(data.document);

      toast({
        title: "Full Document Generated",
        description: "Your restructured document is ready.",
      });
    } catch (error) {
      console.error('Full document from outline error:', error);
      toast({
        title: "Failed to generate document",
        description: "Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsGeneratingFullDoc(false);
    }
  };

  const handlePodcast = async (type: 'standard' | 'modern', text?: string) => {
    // Use passed text, or selected text, or entire document content
    const textToUse = text || selectedText || currentDocument?.content || '';
    if (useCoherentPath('podcast', textToUse, type === 'modern' ? 'Modern reconstruction using adjacent scholarship.' : 'Standard summary dialogue.')) return;
    
    if (!textToUse.trim()) {
      toast({
        title: "No document content",
        description: "Please upload a document first.",
        variant: "destructive",
      });
      return;
    }

    // Prevent multiple simultaneous requests
    if (isProcessingSelection) {
      return;
    }

    setIsProcessingSelection(true);

    try {
      const podcastType = type === 'standard' ? 'Standard Summary Dialogue' : 'Modern Reconstruction (5 min)';
      
      toast({
        title: "Generating Podcast",
        description: `Creating ${podcastType} audio...`,
      });

      const prompt = type === 'standard' 
        ? `Create a podcast-style dialogue between two speakers discussing the ideas in the selected passage. One speaker should summarize the main points; the other should ask clarifying or challenging questions. Keep the tone intelligent, focused, and conversational.

IMPORTANT: Keep the total dialogue to approximately 450-500 words maximum to fit within a 3.5 minute podcast episode. Make it a complete, self-contained episode that naturally concludes within this timeframe.

Selected passage:
"""
${textToUse}
"""

Format the response as alternating speakers:
Speaker 1: [dialogue]
Speaker 2: [dialogue]
Speaker 1: [dialogue]
...`
        : `Create a podcast-style dialogue between two speakers. One speaker reconstructs the author's position based on the selected text; the other evaluates or updates that position using modern cognitive science, philosophy of mind, or adjacent fields. Avoid fluff. Focus on structure, function, and explanatory power.

IMPORTANT: Keep the total dialogue to approximately 450-500 words maximum to fit within a 3.5 minute podcast episode. Make it a complete, self-contained episode that naturally concludes within this timeframe.

Selected passage:
"""
${textToUse}
"""

Format the response as alternating speakers:
Speaker 1: [dialogue]
Speaker 2: [dialogue]
Speaker 1: [dialogue]
...`;

      const response = await fetch('/api/generate-podcast', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          selectedText: textToUse,
          documentTitle: currentDocument?.originalName || 'Document',
          provider: selectedProvider,
          type: type,
          prompt: prompt,
          voiceOptions: {
            speaker1: 'en-US-DavisNeural',
            speaker2: 'en-US-JennyNeural'
          }
        }),
      });

      if (!response.ok) {
        throw new Error(`Failed to generate podcast: ${response.statusText}`);
      }

      // Download the MP3 file directly
      const audioBlob = await response.blob();
      const url = URL.createObjectURL(audioBlob);
      
      const a = document.createElement('a');
      a.href = url;
      a.download = `podcast-${type}-${Date.now()}.mp3`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      
      toast({
        title: "Podcast Generated",
        description: `${podcastType} MP3 downloaded successfully!`,
      });

    } catch (error) {
      console.error('Podcast generation error:', error);
      toast({
        title: "Failed to generate podcast",
        description: "Please try again with a different text selection.",
        variant: "destructive",
      });
    } finally {
      setIsProcessingSelection(false);
    }
  };

  const handleSummaryThesis = async (text?: string) => {
    // Use passed text, or selected text, or entire document content
    const textToUse = text || selectedText || currentDocument?.content || '';
    if (useCoherentPath('summary', textToUse, 'Include the central thesis and its strongest supporting reasons.')) return;
    if (!textToUse.trim()) {
      toast({
        title: "No document content",
        description: "Please upload a document first.",
        variant: "destructive",
      });
      return;
    }

    // Prevent multiple simultaneous requests
    if (isProcessingSelection) {
      return;
    }

    // Update selectedText state
    setSelectedText(textToUse);
    
    // Clear previous content and show modal immediately
    setSummaryThesisContent('');
    setIsProcessingSelection(true);
    setIsGeneratingSummaryThesis(true);
    setShowSummaryThesis(true); // Open modal immediately with loading state

    try {
      const response = await fetch('/api/summary-thesis', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          selectedText: textToUse,
          provider: selectedProvider
        }),
      });

      if (!response.ok) {
        throw new Error(`Failed to generate summary+thesis: ${response.statusText}`);
      }

      const data = await response.json();
      setSummaryThesisContent(data.summaryThesis);
      
      toast({
        title: "Summary & Thesis Generated",
        description: "Your structured analysis is ready!",
      });
      
    } catch (error) {
      console.error('Summary+Thesis generation error:', error);
      toast({
        title: "Error generating summary+thesis",
        description: "Failed to generate analysis. Please try again.",
        variant: "destructive",
      });
      setShowSummaryThesis(false); // Close modal on error
    } finally {
      setIsGeneratingSummaryThesis(false);
      setIsProcessingSelection(false);
    }
  };

  const handlePositionStatement = async (text?: string, withQuotes: boolean = false) => {
    const textToUse = text || selectedText || currentDocument?.content || '';
    if (useCoherentPath('thesis-analysis', textToUse, withQuotes ? 'Extract positions with exact supporting quotations.' : 'Extract and assess the document’s positions.')) return;
    if (!textToUse.trim()) {
      toast({
        title: "No document content",
        description: "Please upload a document first.",
        variant: "destructive",
      });
      return;
    }

    if (isProcessingSelection) {
      return;
    }

    setSelectedText(textToUse);
    setPositionStatementContent('');
    setIsProcessingSelection(true);
    setIsGeneratingPositionStatement(true);
    setPositionStatementWithQuotes(withQuotes);
    setShowPositionStatement(true);

    try {
      const endpoint = withQuotes ? '/api/position-statement-quotes' : '/api/position-statement';
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          selectedText: textToUse,
          documentTitle: currentDocument?.originalName || 'Document',
          provider: selectedProvider
        }),
      });

      if (!response.ok) {
        throw new Error(`Failed to generate position statement: ${response.statusText}`);
      }

      const data = await response.json();
      const content = withQuotes ? data.positionStatementQuotes : data.positionStatement;
      setPositionStatementContent(content);
      
      toast({
        title: withQuotes ? "Position Statements with Quotes Generated" : "Position Statements Generated",
        description: "Your philosophical positions analysis is ready!",
      });
      
    } catch (error) {
      console.error('Position statement generation error:', error);
      toast({
        title: "Error generating position statement",
        description: "Failed to generate analysis. Please try again.",
        variant: "destructive",
      });
      setShowPositionStatement(false);
    } finally {
      setIsGeneratingPositionStatement(false);
      setIsProcessingSelection(false);
    }
  };

  const handleDialecticalAnalysis = async (text?: string) => {
    const textToUse = text || selectedText || currentDocument?.content || '';
    if (useCoherentPath('thesis-analysis', textToUse, 'Analyze tensions, objections, conflicts, and unresolved questions.')) return;
    if (!textToUse.trim()) {
      toast({
        title: "No document content",
        description: "Please upload a document first.",
        variant: "destructive",
      });
      return;
    }

    if (isProcessingSelection) {
      return;
    }

    setSelectedText(textToUse);
    setDialecticalAnalysisContent('');
    setIsProcessingSelection(true);
    setIsGeneratingDialecticalAnalysis(true);
    setShowDialecticalAnalysis(true);

    try {
      const response = await fetch('/api/dialectical-analysis', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          selectedText: textToUse,
          documentTitle: currentDocument?.originalName || 'Document',
          provider: selectedProvider
        }),
      });

      if (!response.ok) {
        throw new Error(`Failed to generate dialectical analysis: ${response.statusText}`);
      }

      const data = await response.json();
      setDialecticalAnalysisContent(data.dialecticalAnalysis);
      
      toast({
        title: "Dialectical Analysis Generated",
        description: "Critical analysis of tensions and contradictions is ready!",
      });
      
    } catch (error) {
      console.error('Dialectical analysis generation error:', error);
      toast({
        title: "Error generating analysis",
        description: "Failed to generate dialectical analysis. Please try again.",
        variant: "destructive",
      });
      setShowDialecticalAnalysis(false);
    } finally {
      setIsGeneratingDialecticalAnalysis(false);
      setIsProcessingSelection(false);
    }
  };

  const handleThesisDeepDive = async (text?: string, comparisonTarget?: string) => {
    // Use passed text, or selected text, or entire document content
    const textToUse = text || selectedText || currentDocument?.content || '';
    if (useCoherentPath('thesis-analysis', textToUse, comparisonTarget ? `Compare the thesis with ${comparisonTarget}.` : 'Perform a deep thesis analysis.')) return;
    if (!textToUse.trim()) {
      toast({
        title: "No document content",
        description: "Please upload a document first.",
        variant: "destructive",
      });
      return;
    }

    // Prevent multiple simultaneous requests
    if (isProcessingSelection) {
      return;
    }

    // Update selectedText state
    setSelectedText(textToUse);
    
    // Clear previous content and show modal immediately
    setThesisDeepDiveContent('');
    setIsProcessingSelection(true);
    setIsGeneratingThesisDeepDive(true);
    setShowThesisDeepDive(true); // Open modal immediately with loading state

    try {
      const response = await fetch('/api/generate-thesis-deep-dive', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          selectedText: textToUse,
          provider: selectedProvider,
          comparisonTarget: comparisonTarget
        }),
      });

      if (!response.ok) {
        throw new Error(`Failed to generate thesis deep-dive: ${response.statusText}`);
      }

      const data = await response.json();
      setThesisDeepDiveContent(data.thesisDeepDive);
      
      toast({
        title: "Thesis Deep-Dive Generated",
        description: comparisonTarget 
          ? `Comprehensive analysis with ${comparisonTarget} comparison ready!`
          : "Comprehensive thesis analysis ready!",
      });
      
    } catch (error) {
      console.error('Thesis Deep-Dive generation error:', error);
      toast({
        title: "Error generating thesis deep-dive",
        description: "Failed to generate analysis. Please try again.",
        variant: "destructive",
      });
      setShowThesisDeepDive(false); // Close modal on error
    } finally {
      setIsGeneratingThesisDeepDive(false);
      setIsProcessingSelection(false);
    }
  };

  const handleSuggestedReadings = async (text?: string) => {
    // Use passed text, or selected text, or entire document content
    const textToAnalyze = text || selectedText || currentDocument?.content || '';
    if (useCoherentPath('literature-review', textToAnalyze, 'Identify relevant literature, points of agreement, and limitations.')) return;
    if (!textToAnalyze.trim()) {
      toast({
        title: "No document content",
        description: "Please upload a document first.",
        variant: "destructive",
      });
      return;
    }

    console.log('📚 SUGGESTED READINGS CLICKED - Text length:', textToAnalyze.length);
    console.log('📚 HANDLE SUGGESTED READINGS - Called with text:', textToAnalyze.slice(0, 100) + '...');
    console.log('📚 Starting Suggested Readings generation process...');

    // Prevent multiple simultaneous requests
    if (isProcessingSelection) {
      return;
    }

    // Clear previous content and show modal immediately
    setSuggestedReadingsContent('');
    setIsProcessingSelection(true);
    setIsGeneratingSuggestedReadings(true);
    setShowSuggestedReadings(true); // Open modal immediately with loading state
    console.log('📚 Modal state set - showSuggestedReadings:', true, 'isGeneratingSuggestedReadings:', true);

    try {
      const response = await fetch('/api/generate-suggested-readings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          selectedText: textToAnalyze,
          provider: selectedProvider
        }),
      });

      if (!response.ok) {
        throw new Error(`Failed to generate suggested readings: ${response.statusText}`);
      }

      const data = await response.json();
      console.log('Suggested readings received:', data.suggestedReadings);
      setSuggestedReadingsContent(data.suggestedReadings);
      console.log('Suggested readings content loaded:', data.suggestedReadings.length, 'characters');
      
      toast({
        title: "Suggested Readings Generated",
        description: "Relevant academic works ready for review!",
      });
      
    } catch (error) {
      console.error('Suggested Readings generation error:', error);
      toast({
        title: "Error generating suggested readings",
        description: "Failed to generate reading list. Please try again.",
        variant: "destructive",
      });
      setShowSuggestedReadings(false); // Close modal on error
    } finally {
      setIsGeneratingSuggestedReadings(false);
      setIsProcessingSelection(false);
    }
  };

  const handleStructuredDiagram = async (text?: string) => {
    const textToAnalyze = text || selectedText || currentDocument?.content || '';
    if (useCoherentPath('diagram', textToAnalyze)) return;
    if (!textToAnalyze.trim()) {
      toast({
        title: "No document content",
        description: "Please upload a document first.",
        variant: "destructive",
      });
      return;
    }

    console.log('📊 STRUCTURED DIAGRAM CLICKED - Text length:', textToAnalyze.length);
    
    setSelectedText(textToAnalyze);
    setShowStructuredDiagram(true);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center gap-3">
              <a
                href="https://zhisystems.ai/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Visit ZHI Systems"
                title="Visit ZHI Systems"
                className="rounded-md ring-1 ring-gray-200 shadow-sm transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <img src={zhiLogo} alt="ZHI Systems" className="h-8 w-8 rounded-md object-cover" />
              </a>
              <a
                href="mailto:johnmichaelkuczynski@gmail.com"
                className="text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300 text-sm font-medium transition-colors"
              >
                Contact Us
              </a>
            </div>
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path>
                </svg>
              </div>
              <div>
                <h1 className="text-xl font-semibold text-gray-900">Living Book Creator</h1>
              </div>

            </div>
            <div className="flex items-center space-x-4">
              <Button
                variant="outline"
                onClick={() => window.location.href = '/diagnostic'}
                className="text-purple-700 border-purple-400 hover:bg-purple-50"
                data-testid="button-diagnostic"
              >
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19V6l12-3v13M9 19a3 3 0 11-6 0 3 3 0 016 0zm12-3a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                Diagnostic
              </Button>
              <Button 
                variant="outline" 
                onClick={() => window.location.href = '/compare'}
              >
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z"></path>
                </svg>
                Compare Docs
              </Button>
              <Button 
                variant="outline" 
                onClick={() => window.location.href = '/formatter'}
              >
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path>
                </svg>
                Formatter
              </Button>
              {currentDocument && (
                <Button 
                  variant="outline" 
                  onClick={handleStartFresh}
                  className="text-red-600 border-red-600 hover:bg-red-50"
                >
                  <RotateCcw className="w-4 h-4 mr-2" />
                  Start Fresh
                </Button>
              )}
              <Button 
                variant="default" 
                onClick={() => fileInputRef.current?.click()}
                className="bg-primary hover:bg-primary/90"
              >
                <FileText className="w-4 h-4 mr-2" />
                Upload Document
              </Button>
              <Button variant="ghost" size="sm">
                <Info className="w-5 h-5" />
              </Button>
              <Button variant="ghost" size="sm">
                <Settings className="w-5 h-5" />
              </Button>
            </div>
          </div>
        </div>
      </header>
      {currentDocument && (
        <div className="max-w-7xl mx-auto px-4 pt-3 sm:px-6 lg:px-8">
          <LargeDocumentWorkspace
            document={{
              id: currentDocument.id,
              originalName: currentDocument.originalName,
              totalWords: currentDocument.totalWords ?? currentDocument.content?.trim().split(/\s+/).filter(Boolean).length ?? 0,
              chunkCount: currentDocument.chunkCount ?? documentChunks?.chunkCount ?? 1,
            }}
            defaultOperation={coherenceRequest.operation}
            initialInstruction={coherenceRequest.instruction}
            openRequest={coherenceRequest.token || undefined}
          />
        </div>
      )}

      {/* Hidden file input */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileInput}
        accept=".pdf,.doc,.docx,.txt"
        className="hidden"
      />
      {/* Main Content with Resizable Panels */}
      <ResizablePanelGroup direction="horizontal" className="min-h-[calc(100vh-64px)]">
        {/* Document Panel */}
        <ResizablePanel defaultSize={70} minSize={40}>
          <div className="h-full overflow-auto p-6">
            {currentDocument ? (
              <div className="h-full flex flex-col">
                {/* Standing Whole-Document Action Buttons */}
                <Card className="mb-4">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm">Whole Document Actions</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-3 gap-2">
                      <Button 
                        onClick={() => {
                          if (useCoherentPath('rewrite', currentDocument.content, customInstructions)) return;
                          setSelectedText(currentDocument.content);
                          setShowRewriteModal(true);
                        }}
                        variant="outline"
                        size="sm"
                        className="flex items-center gap-2 border-green-300 text-green-700 hover:bg-green-50"
                        data-testid="button-rewrite-whole-doc"
                      >
                        <Edit3 className="w-4 h-4" />
                        Rewrite
                      </Button>
                      <Button 
                        onClick={() => {
                          if (useCoherentPath('podcast', currentDocument.content)) return;
                          setSelectedText(currentDocument.content);
                          setShowPodcastModal(true);
                        }}
                        variant="outline"
                        size="sm"
                        className="flex items-center gap-2"
                        data-testid="button-podcast-whole-doc"
                      >
                        <Mic className="w-4 h-4" />
                        Podcast
                      </Button>
                      <Button 
                        onClick={() => handleStudyGuide(currentDocument.content)}
                        variant="outline"
                        size="sm"
                        className="flex items-center gap-2"
                        data-testid="button-studyguide-whole-doc"
                      >
                        <GraduationCap className="w-4 h-4" />
                        Study Guide
                      </Button>
                      <Button 
                        onClick={() => handleTestMe(currentDocument.content)}
                        variant="outline"
                        size="sm"
                        className="flex items-center gap-2"
                        data-testid="button-testme-whole-doc"
                      >
                        <ClipboardCheck className="w-4 h-4" />
                        Test Me
                      </Button>
                      <Button 
                        onClick={() => handleSummaryThesis(currentDocument.content)}
                        variant="outline"
                        size="sm"
                        className="flex items-center gap-2"
                        data-testid="button-summarythesis-whole-doc"
                      >
                        <FileText className="w-4 h-4" />
                        Summary+Thesis
                      </Button>
                      <Button 
                        onClick={() => handlePositionStatement(currentDocument.content, false)}
                        variant="outline"
                        size="sm"
                        className="flex items-center gap-2"
                        data-testid="button-position-statement-whole-doc"
                      >
                        <List className="w-4 h-4" />
                        Positions
                      </Button>
                      <Button 
                        onClick={() => handlePositionStatement(currentDocument.content, true)}
                        variant="outline"
                        size="sm"
                        className="flex items-center gap-2"
                        data-testid="button-position-quotes-whole-doc"
                      >
                        <Quote className="w-4 h-4" />
                        Positions+Quotes
                      </Button>
                      <Button 
                        onClick={() => handleDialecticalAnalysis(currentDocument.content)}
                        variant="outline"
                        size="sm"
                        className="flex items-center gap-2 border-purple-300 text-purple-700 hover:bg-purple-50"
                        data-testid="button-dialectical-whole-doc"
                      >
                        <Scale className="w-4 h-4" />
                        Dialectical
                      </Button>
                      <Button 
                        onClick={() => {
                          if (useCoherentPath('test', currentDocument.content, 'Create a reusable question set with answers and rationales.')) return;
                          setShowQuestionSetModal(true);
                        }}
                        variant="outline"
                        size="sm"
                        className="flex items-center gap-2 border-blue-300 text-blue-700 hover:bg-blue-50"
                        data-testid="button-questionset-whole-doc"
                      >
                        <BookOpen className="w-4 h-4" />
                        Question Set
                      </Button>
                      <Button 
                        onClick={handleStrictOutline}
                        variant="outline"
                        size="sm"
                        className="flex items-center gap-2 border-green-300 text-green-700 hover:bg-green-50"
                        disabled={isGeneratingOutline}
                        data-testid="button-strict-outline-whole-doc"
                      >
                        {isGeneratingOutline ? <Loader2 className="w-4 h-4 animate-spin" /> : <ListTree className="w-4 h-4" />}
                        Strict Outline
                      </Button>
                      <Button 
                        onClick={handleFullDocument}
                        variant="outline"
                        size="sm"
                        className="flex items-center gap-2 border-orange-300 text-orange-700 hover:bg-orange-50"
                        disabled={isGeneratingFullDoc}
                        data-testid="button-full-document-whole-doc"
                      >
                        {isGeneratingFullDoc ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileOutput className="w-4 h-4" />}
                        Full Document
                      </Button>
                      <Button 
                        onClick={() => handleStructuredDiagram(currentDocument?.content)}
                        variant="outline"
                        size="sm"
                        className="flex items-center gap-2 border-indigo-300 text-indigo-700 hover:bg-indigo-50"
                        data-testid="button-structured-diagram-whole-doc"
                      >
                        <GitBranch className="w-4 h-4" />
                        Diagram
                      </Button>
                      <Button
                        onClick={() => openCoherenceWorkspace('query')}
                        variant="outline"
                        size="sm"
                        className="flex items-center gap-2 border-sky-300 text-sky-700 hover:bg-sky-50"
                        data-testid="button-query-whole-doc"
                      >
                        <HelpCircle className="w-4 h-4" />
                        Query
                      </Button>
                      <Button
                        onClick={() => openCoherenceWorkspace('tractatus-tree')}
                        variant="outline"
                        size="sm"
                        className="flex items-center gap-2 border-violet-300 text-violet-700 hover:bg-violet-50"
                        data-testid="button-tractatus-whole-doc"
                      >
                        <Network className="w-4 h-4" />
                        Tractatus Tree
                      </Button>
                    </div>
                    <div className="mt-3 space-y-2">
                      <Textarea
                        placeholder="Custom instructions for document generation (optional)"
                        value={customInstructions}
                        onChange={(e) => setCustomInstructions(e.target.value)}
                        className="text-sm"
                        rows={2}
                        data-testid="textarea-custom-instructions"
                      />
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          id="showOutlineFirst"
                          checked={showOutlineFirst}
                          onChange={(e) => setShowOutlineFirst(e.target.checked)}
                          className="rounded border-gray-300"
                          data-testid="checkbox-show-outline-first"
                        />
                        <label htmlFor="showOutlineFirst" className="text-xs text-gray-600">
                          Show outline before generation
                        </label>
                      </div>
                    </div>
                    <p className="text-xs text-gray-500 mt-2">Or select specific text below for targeted analysis</p>
                  </CardContent>
                </Card>

                {/* Font Size Controls */}
                <div className="flex items-center justify-end gap-3 mb-3 px-2">
                  <span className="text-sm text-gray-600">Font Size:</span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setFontSize(Math.max(12, fontSize - 2))}
                    disabled={fontSize <= 12}
                    className="w-8 h-8 p-0"
                    data-testid="button-font-decrease"
                  >
                    A-
                  </Button>
                  <span className="text-sm font-medium w-12 text-center">{fontSize}px</span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setFontSize(Math.min(28, fontSize + 2))}
                    disabled={fontSize >= 28}
                    className="w-8 h-8 p-0"
                    data-testid="button-font-increase"
                  >
                    A+
                  </Button>
                </div>

                <div className="flex-1 overflow-auto" style={{ fontSize: `${fontSize}px` }}>
                  <TextSelectionHandler
                    onDiscuss={(text) => {
                    // Set the selected text and prepare message
                    setSelectedText(text);
                    const discussMessage = `Discuss this with me: "${text.substring(0, 200)}${text.length > 200 ? '...' : ''}"`;
                    
                    // Scroll to chat section
                    chatSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    
                    // Send the message automatically after a brief delay
                    setTimeout(() => {
                      const messageData = {
                        content: discussMessage,
                        selectedText: text
                      };
                      sendMessageMutation.mutate(messageData);
                    }, 300);
                    }}
                    onRewrite={(text) => {
                      if (useCoherentPath('rewrite', text)) return;
                      setSelectedText(text);
                      setShowRewriteModal(true);
                    }}
                    onStudyGuide={handleStudyGuide}
                    onTestMe={handleTestMe}
                    onPodcast={(text) => {
                      if (useCoherentPath('podcast', text)) return;
                      setSelectedText(text);
                      setShowPodcastModal(true);
                    }}
                    onSummaryThesis={handleSummaryThesis}
                    onThesisDeepDive={handleThesisDeepDive}
                    onSuggestedReadings={handleSuggestedReadings}
                    onStructuredDiagram={handleStructuredDiagram}
                  >
                  <SmartDocumentViewer 
                    content={currentDocument.content}
                    onTextSelection={(text) => {
                      setSelectedText(text);
                      console.log('Text selected:', text.substring(0, 100) + '...');
                    }}
                  />
                </TextSelectionHandler>
                </div>
              </div>
            ) : (
              <Card className="h-full min-h-[500px] flex flex-col">
                <CardHeader>
                  <CardTitle className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <FileText className="w-5 h-5" />
                      Document Content
                    </div>

                  </CardTitle>
                </CardHeader>
                <CardContent className="flex-1 flex flex-col">
                  <Tabs 
                    value={inputMode} 
                    onValueChange={(value) => setInputMode(value as 'upload' | 'text')}
                    className="flex-1 flex flex-col"
                  >
                    <TabsList className="grid w-full grid-cols-2 mb-4">
                      <TabsTrigger value="upload" className="flex items-center gap-2">
                        <Upload className="w-4 h-4" />
                        Upload File
                      </TabsTrigger>
                      <TabsTrigger value="text" className="flex items-center gap-2">
                        <FileText className="w-4 h-4" />
                        Enter Text
                      </TabsTrigger>
                    </TabsList>
                    
                    <TabsContent value="upload" className="flex-1 flex items-center justify-center">
                      <div className="w-full h-full flex items-center justify-center">
                        <div
                          className="border-2 border-dashed rounded-lg p-4 md:p-8 text-center cursor-pointer transition-colors w-full min-h-[300px] md:min-h-[400px] flex items-center justify-center border-gray-300 dark:border-gray-600 hover:border-gray-400 dark:hover:border-gray-500 touch-manipulation select-none"
                          onClick={() => fileInputRef.current?.click()}
                          onDrop={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            const files = Array.from(e.dataTransfer.files);
                            if (files.length > 0) {
                              handleFile(files[0]);
                            }
                          }}
                          onDragEnter={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                          }}
                          onDragLeave={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                          }}
                          onDragOver={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                          }}
                        >
                          {isUploading ? (
                            <div className="space-y-2">
                              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                              <p className="text-sm text-gray-600 dark:text-gray-400">Uploading...</p>
                              <p className="text-xs text-gray-500">Large files may take up to 2 minutes</p>
                            </div>
                          ) : (
                            <div className="space-y-4">
                              <Upload className="w-12 h-12 mx-auto text-gray-400" />
                              <p className="text-lg font-medium text-gray-700 dark:text-gray-300">
                                Click or drag to upload a document
                              </p>
                              <p className="text-sm text-gray-500 dark:text-gray-400">
                                Upload a PDF, Word document, or text file to view its content with properly rendered mathematical notation.
                              </p>
                              <p className="text-xs text-gray-400 dark:text-gray-500">
                                Supports PDF, Word, and TXT files
                              </p>
                              <Button 
                                onClick={(e) => {
                                  e.stopPropagation();
                                  fileInputRef.current?.click();
                                }}
                                className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 touch-manipulation"
                              >
                                Select File
                              </Button>
                            </div>
                          )}
                        </div>
                      </div>
                    </TabsContent>
                    
                    <TabsContent value="text" className="flex-1 flex flex-col space-y-4">
                      <div className="flex justify-end">
                        <Button 
                          variant="outline" 
                          size="sm" 
                          onClick={() => setTextInput('')}
                          disabled={!textInput.trim()}
                          className="text-xs"
                          data-testid="button-clear-text-input"
                        >
                          Clear
                        </Button>
                      </div>
                      <Textarea
                        placeholder="Type or paste your text here..."
                        value={textInput}
                        onChange={(e) => setTextInput(e.target.value)}
                        className="flex-1 min-h-[350px] resize-vertical"
                        disabled={isUploading}
                        style={{
                          pointerEvents: 'auto',
                          userSelect: 'text',
                          WebkitUserSelect: 'text',
                          MozUserSelect: 'text',
                          msUserSelect: 'text',
                          position: 'relative',
                          zIndex: 100,
                          backgroundColor: 'white',
                          touchAction: 'manipulation'
                        }}
                        autoComplete="off"
                        spellCheck="true"
                        tabIndex={0}
                      />
                      <div className="flex items-center justify-between">
                        <p className="text-xs text-gray-500">
                          {textInput.length} characters • {textInput.trim().split(/\s+/).filter(word => word.length > 0).length} words
                        </p>
                        <Button 
                          onClick={handleTextSubmit} 
                          disabled={!textInput.trim() || isUploading}
                          className="flex items-center gap-2"
                        >
                          <FileText className="w-4 h-4" />
                          Process Text
                        </Button>
                      </div>
                    </TabsContent>
                  </Tabs>
                </CardContent>
              </Card>
            )}
          </div>
        </ResizablePanel>

        {/* Resize Handle */}
        <ResizableHandle withHandle />

        {/* Chat Panel */}
        <ResizablePanel 
          defaultSize={30} 
          minSize={isChatCollapsed ? 3 : 20}
          maxSize={isChatCollapsed ? 3 : 50}
          collapsible={true}
          collapsedSize={3}
        >
          <ResizableChatPanel
            documentContent={currentDocument?.content || null}
            documentId={currentDocument?.id}
            documentWordCount={currentDocument?.totalWords ?? 0}
            documentTitle={currentDocument?.originalName || 'Document'}
            isCollapsed={isChatCollapsed}
            onCollapsedChange={setIsChatCollapsed}
            onLargeDocumentQuery={(question) => openCoherenceWorkspace('query', question)}
          />
        </ResizablePanel>
      </ResizablePanelGroup>

      {/* Podcast Modal */}
      <PodcastModal
        isOpen={showPodcastModal}
        onClose={() => setShowPodcastModal(false)}
        document={currentDocument}
        selectedText={selectedText}
      />

      {/* Rewrite Modal */}
      <RewriteModal
        isOpen={showRewriteModal}
        onClose={() => setShowRewriteModal(false)}
        document={currentDocument}
        selectedText={selectedText}
      />

      {/* Study Guide Modal */}
      <StudyGuideModal
        isOpen={showStudyGuideModal}
        onClose={() => setShowStudyGuideModal(false)}
        content={studyGuideContent}
        isLoading={isGeneratingStudyGuide}
      />

      {/* Test Me Modal */}
      <TestMeModal
        isOpen={showTestModal}
        onClose={() => setShowTestModal(false)}
        selectedText={selectedText}
        isGenerating={isGeneratingTest}
      />

      {/* Summary+Thesis Modal */}
      <SummaryThesisModal
        isOpen={showSummaryThesis}
        onClose={() => setShowSummaryThesis(false)}
        selectedText={selectedText}
      />

      {/* Thesis Deep-Dive Modal */}
      <ThesisDeepDiveModal
        isOpen={showThesisDeepDive}
        onClose={() => setShowThesisDeepDive(false)}
        selectedText={selectedText}
        content={thesisDeepDiveContent}
        isLoading={isGeneratingThesisDeepDive}
        onRegenerate={handleThesisDeepDive}
      />

      {/* Suggested Readings Modal */}
      <SuggestedReadingsModal
        isOpen={showSuggestedReadings}
        onClose={() => setShowSuggestedReadings(false)}
        content={suggestedReadingsContent}
        isLoading={isGeneratingSuggestedReadings}
        selectedText={selectedText}
      />

      {/* Structured Diagram Modal */}
      <StructuredDiagramModal
        isOpen={showStructuredDiagram}
        onClose={() => setShowStructuredDiagram(false)}
        selectedText={selectedText}
      />

      {/* Position Statement Modal */}
      <PositionStatementModal
        isOpen={showPositionStatement}
        onClose={() => setShowPositionStatement(false)}
        content={positionStatementContent}
        isLoading={isGeneratingPositionStatement}
        withQuotes={positionStatementWithQuotes}
      />

      {/* Dialectical Analysis Modal */}
      <DialecticalAnalysisModal
        isOpen={showDialecticalAnalysis}
        onClose={() => setShowDialecticalAnalysis(false)}
        content={dialecticalAnalysisContent}
        isLoading={isGeneratingDialecticalAnalysis}
      />

      {/* Question Set Modal */}
      {currentDocument && (
        <QuestionSetModal
          isOpen={showQuestionSetModal}
          onClose={() => setShowQuestionSetModal(false)}
          documentContent={currentDocument.content}
          provider={selectedProvider}
        />
      )}

      {/* Full Document / Strict Outline Modal */}
      <Dialog open={showFullDocModal} onOpenChange={setShowFullDocModal}>
        <DialogContent className="max-w-4xl max-h-[90vh]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {strictOutline && !fullDocOutput.startsWith('{') ? (
                <>
                  <FileOutput className="w-5 h-5" />
                  Generated Document
                </>
              ) : (
                <>
                  <ListTree className="w-5 h-5" />
                  Strict Outline
                </>
              )}
            </DialogTitle>
          </DialogHeader>
          <ScrollArea className="max-h-[60vh]">
            {isGeneratingOutline || isGeneratingFullDoc ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-8 h-8 animate-spin text-primary" />
                <span className="ml-3 text-muted-foreground">
                  {isGeneratingOutline ? 'Generating outline...' : 'Generating document...'}
                </span>
              </div>
            ) : strictOutline && fullDocOutput.startsWith('{') ? (
              <div className="p-4 space-y-4" data-testid="output-strict-outline">
                {strictOutline.summary && (
                  <div className="bg-primary/10 p-4 rounded-md">
                    <h3 className="font-semibold text-sm text-primary mb-2">Summary</h3>
                    <p className="text-sm">{strictOutline.summary}</p>
                  </div>
                )}
                <div className="space-y-3">
                  <h3 className="font-semibold text-sm">Sections ({strictOutline.sections?.length || 0})</h3>
                  {strictOutline.sections?.map((section: { title: string; description: string; keyThemes?: string[] }, idx: number) => (
                    <div key={idx} className="border rounded-md p-3 bg-card">
                      <div className="flex items-start gap-2">
                        <span className="bg-primary text-primary-foreground text-xs font-bold px-2 py-1 rounded">
                          {idx + 1}
                        </span>
                        <div className="flex-1">
                          <h4 className="font-medium text-sm">{section.title}</h4>
                          <p className="text-sm text-muted-foreground mt-1">{section.description}</p>
                          {section.keyThemes && section.keyThemes.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-2">
                              {section.keyThemes.map((theme: string, themeIdx: number) => (
                                <span key={themeIdx} className="text-xs bg-muted px-2 py-0.5 rounded">
                                  {theme}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <pre className="whitespace-pre-wrap text-sm p-4 bg-muted rounded-md" data-testid="output-full-document">
                {fullDocOutput}
              </pre>
            )}
          </ScrollArea>
          <DialogFooter className="gap-2">
            {strictOutline && fullDocOutput.startsWith('{') && showOutlineFirst && (
              <Button 
                onClick={handleContinueFromOutline}
                disabled={isGeneratingFullDoc}
                data-testid="button-continue-from-outline"
              >
                {isGeneratingFullDoc ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin mr-2" />
                    Generating...
                  </>
                ) : (
                  'Continue to Full Document'
                )}
              </Button>
            )}
            <Button 
              variant="outline" 
              onClick={() => {
                navigator.clipboard.writeText(fullDocOutput);
                toast({ title: "Copied", description: "Content copied to clipboard." });
              }}
              data-testid="button-copy-output"
            >
              Copy
            </Button>
            <Button 
              variant="ghost" 
              onClick={() => setShowFullDocModal(false)}
              data-testid="button-close-full-doc-modal"
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </div>
  );
}
