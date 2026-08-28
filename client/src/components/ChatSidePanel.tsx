import { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { MessageSquare, Send, X, ChevronRight, Bot, User, Trash2, Copy } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useVisitor } from '@/contexts/VisitorContext';
import { apiRequest } from '@/lib/queryClient';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

interface ChatSidePanelProps {
  documentContent: string | null;
  documentTitle?: string;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function ChatSidePanel({ 
  documentContent, 
  documentTitle = 'Document',
  isOpen,
  onOpenChange
}: ChatSidePanelProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [selectedProvider, setSelectedProvider] = useState('openai');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const { toast } = useToast();
  const { user, updateCredits } = useVisitor();

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSendMessage = async () => {
    if (!inputMessage.trim() || isLoading) return;

    if (!documentContent) {
      toast({
        title: "No document loaded",
        description: "Please upload a document first to chat about it.",
        variant: "destructive",
      });
      return;
    }

    const userMessage: Message = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: inputMessage.trim(),
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMessage]);
    setInputMessage('');
    setIsLoading(true);

    try {
      // Build conversation history for context
      const conversationHistory = messages.map(msg => ({
        role: msg.role,
        content: msg.content
      }));

      const response = await apiRequest('POST', '/api/chat/contextual', {
        message: userMessage.content,
        documentContent: documentContent,
        documentTitle: documentTitle,
        conversationHistory: conversationHistory,
        provider: selectedProvider
      });

      const data = await response.json();

      const assistantMessage: Message = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: data.response,
        timestamp: new Date(),
      };

      setMessages(prev => [...prev, assistantMessage]);

      // Update credits if provided
      if (data.newBalance !== undefined) {
        updateCredits(data.newBalance);
      }

    } catch (error: any) {
      console.error('Chat error:', error);
      
      let errorMessage = "Failed to get response. Please try again.";
      if (error.message?.includes("Insufficient credits")) {
        errorMessage = "You don't have enough credits. Please add more credits to continue.";
      }
      
      toast({
        title: "Chat Error",
        description: errorMessage,
        variant: "destructive",
      });
      
      // Remove the user message on error
      setMessages(prev => prev.filter(m => m.id !== userMessage.id));
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const clearConversation = () => {
    setMessages([]);
    toast({
      title: "Conversation cleared",
      description: "Started a fresh conversation.",
    });
  };

  const copyMessage = (content: string) => {
    navigator.clipboard.writeText(content);
    toast({
      title: "Copied",
      description: "Message copied to clipboard.",
    });
  };

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  };

  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:w-[450px] p-0 flex flex-col">
        <SheetHeader className="px-4 py-3 border-b bg-gradient-to-r from-blue-50 to-indigo-50">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-blue-600" />
              <SheetTitle className="text-lg font-semibold">Document Chat</SheetTitle>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={clearConversation}
                className="text-gray-500 hover:text-gray-700"
                disabled={messages.length === 0}
                data-testid="button-clear-chat"
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>
          </div>
          
          {/* Provider Selection */}
          <div className="mt-2">
            <Select value={selectedProvider} onValueChange={setSelectedProvider}>
              <SelectTrigger className="w-full h-8 text-sm" data-testid="select-provider">
                <SelectValue placeholder="Select AI" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="openai">ZHI 1 (GPT-4o)</SelectItem>
                <SelectItem value="anthropic">ZHI 2 (Claude)</SelectItem>
                <SelectItem value="deepseek">ZHI 3 (DeepSeek)</SelectItem>
                <SelectItem value="perplexity">ZHI 4 (Perplexity)</SelectItem>
                <SelectItem value="grok">ZHI 5 (Grok)</SelectItem>
                <SelectItem value="venice">ZHI 6 (Venice)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </SheetHeader>

        {/* Document Context Indicator */}
        {documentContent && (
          <div className="px-4 py-2 bg-blue-50 border-b text-sm text-blue-700">
            <span className="font-medium">Context:</span> {documentTitle}
            <span className="text-blue-500 ml-2">
              ({Math.round(documentContent.length / 4)} tokens)
            </span>
          </div>
        )}

        {/* Messages Area */}
        <ScrollArea className="flex-1 px-4 py-3">
          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center text-gray-500 py-12">
              <MessageSquare className="w-12 h-12 mb-4 text-gray-300" />
              <p className="text-lg font-medium mb-2">Start a conversation</p>
              <p className="text-sm max-w-[280px]">
                Ask questions about your document. The AI will remember your conversation.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  {msg.role === 'assistant' && (
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center flex-shrink-0">
                      <Bot className="w-4 h-4 text-white" />
                    </div>
                  )}
                  
                  <div className={`max-w-[80%] ${msg.role === 'user' ? 'order-first' : ''}`}>
                    <div
                      className={`rounded-lg px-4 py-3 ${
                        msg.role === 'user'
                          ? 'bg-blue-600 text-white'
                          : 'bg-gray-100 text-gray-800'
                      }`}
                    >
                      <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-xs text-gray-400">{formatTime(msg.timestamp)}</span>
                      {msg.role === 'assistant' && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => copyMessage(msg.content)}
                          className="h-5 px-1 text-gray-400 hover:text-gray-600"
                          data-testid={`button-copy-message-${msg.id}`}
                        >
                          <Copy className="w-3 h-3" />
                        </Button>
                      )}
                    </div>
                  </div>

                  {msg.role === 'user' && (
                    <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center flex-shrink-0">
                      <User className="w-4 h-4 text-gray-600" />
                    </div>
                  )}
                </div>
              ))}
              
              {isLoading && (
                <div className="flex gap-3 justify-start">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center flex-shrink-0">
                    <Bot className="w-4 h-4 text-white" />
                  </div>
                  <div className="bg-gray-100 rounded-lg px-4 py-3">
                    <div className="flex space-x-1">
                      <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                      <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                      <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                    </div>
                  </div>
                </div>
              )}
              
              <div ref={messagesEndRef} />
            </div>
          )}
        </ScrollArea>

        {/* Input Area */}
        <div className="border-t p-4 bg-white">
          <div className="flex gap-2">
            <Textarea
              ref={textareaRef}
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={documentContent ? "Ask about your document..." : "Upload a document first..."}
              className="min-h-[80px] max-h-[160px] resize-none text-sm"
              disabled={isLoading || !documentContent}
              data-testid="input-chat-message"
            />
            <Button
              onClick={handleSendMessage}
              disabled={!inputMessage.trim() || isLoading || !documentContent}
              className="h-auto px-4"
              data-testid="button-send-message"
            >
              <Send className="w-4 h-4" />
            </Button>
          </div>
          
          {/* Quick prompts */}
          <div className="flex flex-wrap gap-2 mt-3">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setInputMessage("What is the main argument?")}
              className="text-xs"
              disabled={!documentContent}
              data-testid="button-quick-main-argument"
            >
              Main argument
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setInputMessage("Summarize the key points")}
              className="text-xs"
              disabled={!documentContent}
              data-testid="button-quick-summarize"
            >
              Key points
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setInputMessage("What are the author's assumptions?")}
              className="text-xs"
              disabled={!documentContent}
              data-testid="button-quick-assumptions"
            >
              Assumptions
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

// Floating trigger button component for use outside the sheet
export function ChatPanelTrigger({ 
  onClick, 
  hasDocument,
  messageCount = 0 
}: { 
  onClick: () => void;
  hasDocument: boolean;
  messageCount?: number;
}) {
  return (
    <Button
      onClick={onClick}
      className={`fixed bottom-6 right-6 w-14 h-14 rounded-full shadow-lg z-50 ${
        hasDocument 
          ? 'bg-blue-600 hover:bg-blue-700' 
          : 'bg-gray-400 cursor-not-allowed'
      }`}
      disabled={!hasDocument}
      data-testid="button-open-chat-panel"
    >
      <MessageSquare className="w-6 h-6" />
      {messageCount > 0 && (
        <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 rounded-full text-xs text-white flex items-center justify-center">
          {messageCount > 9 ? '9+' : messageCount}
        </span>
      )}
    </Button>
  );
}
