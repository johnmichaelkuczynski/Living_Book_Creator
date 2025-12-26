import { generateStrictOutline } from "./strictOutlineService";
import { chat } from "./openai";

export async function generateSummaryThesis(text: string): Promise<string> {
  const outline = await generateStrictOutline(text);

  const system = "You are an expert academic analyst. First, identify the main thesis/central argument of the text. Then provide a detailed summary covering all sections. Academic tone, thorough.";

  const prompt = `
Full original text:
${text}

Strict outline for complete coverage:
${JSON.stringify(outline)}

Output in this exact format:

Main Thesis:
[clear statement of the central thesis/argument]

Detailed Summary:
[paragraphs summarizing the text section by section, covering all key points, arguments, examples]

No other text.
`;

  const result = await chat(system, prompt, { temperature: 0.5, max_tokens: 16000 });

  return result.trim();
}