import { chat } from "../../openai";

export interface StrictOutline {
  summary: string;
  sections: {
    title: string;
    description: string;
    keyThemes: string[];
  }[];
}

export async function generateStrictOutline(text: string): Promise<StrictOutline> {
  const system = "You are an expert structural analyst. Output ONLY valid JSON, no extra text.";

  const prompt = `
Full text: ${text}

Generate a strict outline of the entire text. Divide into logical sections with clear titles, brief descriptions, and key themes.

Output ONLY this JSON format:
{
  "summary": "one-sentence overall summary",
  "sections": [
    {
      "title": "Section Title",
      "description": "1-2 sentence description",
      "keyThemes": ["theme1", "theme2"]
    }
  ]
}
`;

  const raw = await chat(system, prompt);

  try {
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    return JSON.parse(raw);
  } catch {
    return { summary: "Failed to generate outline", sections: [] };
  }
}
