export interface ChatResponse {
  message: string;
  error?: string;
}

const VENICE_BASE_URL = "https://api.venice.ai/api/v1";
const VENICE_DEFAULT_MODEL = "llama-3.3-70b";

function getKey(): string {
  const key = process.env.VENICE_API_KEY;
  if (!key) throw new Error("VENICE_API_KEY environment variable is not set");
  return key;
}

async function veniceRequest(messages: Array<{ role: string; content: string }>, maxTokens = 4000): Promise<string> {
  const response = await fetch(`${VENICE_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${getKey()}`,
    },
    body: JSON.stringify({
      model: VENICE_DEFAULT_MODEL,
      messages,
      max_tokens: maxTokens,
      temperature: 0.7,
    }),
  });

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(`Venice API error: ${response.status} ${text.slice(0, 200)}`);
  }

  const data: any = await response.json();
  const content = data?.choices?.[0]?.message?.content;
  if (!content) throw new Error("No response generated from Venice");
  return content;
}

export async function generateChatResponse(
  userMessage: string,
  documentContent: string,
  conversationHistory: Array<{ role: string; content: string }>,
): Promise<ChatResponse> {
  try {
    console.log(`🤖 VENICE (ZHI 6) SERVICE - Generating response for: "${userMessage.substring(0, 50)}..."`);

    const systemPrompt = documentContent && documentContent.trim()
      ? `You are a professional academic writing assistant. The user has uploaded a document with the following content:

"""
${documentContent}
"""

CRITICAL FORMATTING REQUIREMENTS:
- Use double line breaks between sections
- Create clear section headings
- Never use markdown symbols (**, ##, etc.)
- Provide comprehensive, rigorous responses`
      : `You are a professional academic writing assistant. Provide thorough, well-structured responses using double line breaks between sections and clear headings. Never use markdown symbols.`;

    const messages = [
      { role: "system", content: systemPrompt },
      ...conversationHistory.map((m) => ({ role: m.role, content: m.content })),
      { role: "user", content: userMessage },
    ];

    const assistantMessage = await veniceRequest(messages, 4000);
    console.log(`✅ VENICE RESPONSE: "${assistantMessage.substring(0, 100)}..."`);
    return { message: assistantMessage };
  } catch (error) {
    console.error("Venice API error:", error);
    return {
      message: "I apologize, but I'm having trouble processing your request right now. Please try again.",
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

export async function chat(systemPrompt: string, userPrompt: string): Promise<string> {
  return veniceRequest(
    [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
    4000,
  );
}
