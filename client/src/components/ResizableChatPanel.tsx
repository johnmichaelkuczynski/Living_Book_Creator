import { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { MessageSquare, Send, Bot, User, Trash2, Copy, ChevronRight, ChevronLeft } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useVisitor } from '@/contexts/VisitorContext';
import { apiRequest } from '@/lib/queryClient';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

interface ResizableChatPanelProps {
  documentContent: string | null;
  documentTitle?: string;
  isCollapsed: boolean;
  onCollapsedChange: (collapsed: boolean) => void;
}

export default function ResizableChatPanel({ 
  documentContent, 
  documentTitle = 'Document',
  isCollapsed,
  onCollapsedChange
}: ResizableChatPanelProps) {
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

  if (isCollapsed) {
    return (
      <div className="h-full flex flex-col items-center py-4 bg-gray-50 border-l border-gray-200">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => onCollapsedChange(false)}
          className="mb-4"
          data-testid="button-expand-chat"
        >
          <ChevronLeft className="w-4 h-4" />
        </Button>
        <div className="writing-mode-vertical text-sm text-gray-500 font-medium">
          AI Chat Interface
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-white border-l border-gray-200">
      {/* Header */}
      <div className="px-4 py-3 border-b bg-gradient-to-r from-blue-50 to-indigo-50">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-blue-600" />
            <span className="font-semibold text-gray-900">AI Chat Interface</span>
          </div>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={clearConversation}
              className="text-blue-600 hover:text-blue-800 text-xs"
              disabled={messages.length === 0}
              data-testid="button-clear-chat"
            >
              Clear Chat
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onCollapsedChange(true)}
              className="text-gray-500 hover:text-gray-700"
              data-testid="button-collapse-chat"
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
        {documentContent && (
          <p className="text-sm text-gray-600 mt-1">
            Ask questions about {documentTitle}
          </p>
        )}
      </div>

      {/* AI Model Selector */}
      <div className="px-4 py-2 border-b bg-gray-50">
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

      {/* Welcome Message or Messages Area */}
      <ScrollArea className="flex-1">
        <div className="p-4">
          {messages.length === 0 ? (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
              <p className="font-semibold text-blue-900 mb-2">Welcome to {documentTitle}!</p>
              <p className="text-sm text-blue-800">
                This is a fully interactive text. Highlight any text to discuss, rewrite, or 
                generate tests/study guides. Ask me questions about academic writing 
                principles, essay assignments, or any content in the curriculum!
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
                  
                  <div className={`max-w-[85%] ${msg.role === 'user' ? 'order-first' : ''}`}>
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
        </div>
      </ScrollArea>

      {/* Input Area */}
      <div className="border-t p-4 bg-white">
        <div className="mb-2">
          <label className="text-sm font-medium text-gray-700">Your Message:</label>
        </div>
        <div className="relative">
          <Textarea
            ref={textareaRef}
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={documentContent ? "Ask a question about the document..." : "Upload a document first..."}
            className="min-h-[80px] max-h-[120px] resize-none text-sm pr-16"
            disabled={isLoading || !documentContent}
            data-testid="input-chat-message"
          />
          <Button
            onClick={handleSendMessage}
            disabled={!inputMessage.trim() || isLoading || !documentContent}
            className="absolute bottom-2 right-2 h-8 px-3 bg-blue-600 hover:bg-blue-700"
            data-testid="button-send-message"
          >
            <Send className="w-4 h-4 mr-1" />
            Send
          </Button>
        </div>
        <p className="text-xs text-gray-500 mt-2">
          Normal Mode: Type questions normally
        </p>
      </div>
    </div>
  );
}
