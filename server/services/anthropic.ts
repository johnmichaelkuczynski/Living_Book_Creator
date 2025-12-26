import Anthropic from '@anthropic-ai/sdk';

const DEFAULT_MODEL_STR = "claude-sonnet-4-20250514";

let anthropicClient: Anthropic | null = null;

function getAnthropicClient(): Anthropic {
  if (!anthropicClient) {
    if (!process.env.ANTHROPIC_API_KEY) {
      throw new Error("ANTHROPIC_API_KEY environment variable is not set");
    }
    anthropicClient = new Anthropic({
      apiKey: process.env.ANTHROPIC_API_KEY,
    });
  }
  return anthropicClient;
}

export interface ChatResponse {
  message: string;
  error?: string;
}

export async function generateChatResponse(
  userMessage: string,
  documentContent: string,
  conversationHistory: Array<{ role: string; content: string }>
): Promise<ChatResponse> {
  try {
    const systemPrompt = documentContent && documentContent.trim() ? 
      `You are a professional academic writing assistant specializing in document analysis and educational content creation. The user has uploaded a document with the following content:

"""
${documentContent}
"""

CRITICAL FORMATTING REQUIREMENTS:
- Use double line breaks between sections for proper paragraph separation
- Create clear section headings followed by detailed content
- For study guides, structure as follows:

TITLE OF STUDY GUIDE

Overview
[Detailed overview content with proper paragraphs]

Key Concepts  
[Detailed concepts with explanations]

Main Arguments
[Detailed arguments with analysis]

Important Details
[Specific details and examples]

FORMATTING RULES:
- Use clear section titles
- Separate all paragraphs with double line breaks
- Use proper sentence structure and academic language
- Never use markdown symbols (**, ##, etc.)
- Structure content with clear headings and detailed explanations
- Make responses comprehensive and thorough` :
      `You are a professional academic writing assistant. You can assist with:

CRITICAL FORMATTING REQUIREMENTS:
- Use double line breaks between all sections and paragraphs
- Create clear section headings 
- Structure all responses with proper paragraph separation
- Use comprehensive, detailed explanations
- Never use markdown symbols (**, ##, etc.)
- Make responses thorough and academically rigorous

You excel at: writing essays, academic analysis, mathematical explanations, research assistance, and creating structured educational content.`;

    const messages: Array<{ role: 'user' | 'assistant'; content: string }> = [
      ...conversationHistory.map(msg => ({
        role: msg.role as 'user' | 'assistant',
        content: msg.content
      })),
      { role: 'user', content: userMessage }
    ];

    const response = await getAnthropicClient().messages.create({
      model: DEFAULT_MODEL_STR,
      system: systemPrompt,
      max_tokens: 4000,
      temperature: 0.7,
      messages,
    });

    const assistantMessage = response.content[0]?.type === 'text' ? response.content[0].text : null;
    
    if (!assistantMessage) {
      throw new Error("No response generated");
    }

    return { message: assistantMessage };
  } catch (error) {
    console.error("Anthropic API error:", error);
    return { 
      message: "I apologize, but I'm having trouble processing your request right now. Please try again.",
      error: error instanceof Error ? error.message : "Unknown error"
    };
  }
}

export async function chat(systemPrompt: string, userPrompt: string): Promise<string> {
  try {
    const response = await getAnthropicClient().messages.create({
      model: DEFAULT_MODEL_STR,
      system: systemPrompt,
      max_tokens: 4000,
      temperature: 0.7,
      messages: [{ role: 'user', content: userPrompt }],
    });

    const content = response.content[0]?.type === 'text' ? response.content[0].text : null;
    if (!content) {
      throw new Error("No response generated");
    }
    return content;
  } catch (error) {
    console.error("Anthropic chat error:", error);
    throw error;
  }
}