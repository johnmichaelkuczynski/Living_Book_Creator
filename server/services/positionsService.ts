import { generateStrictOutline } from "./strictOutlineService";
import { chat } from "./openai";

export async function generatePositions(text: string): Promise<string> {
  const outline = await generateStrictOutline(text);

  const system = "You are an expert philosophical position extractor. Identify ALL meaningful positions/claims in the text. Use format: 'Author | exact quote or close paraphrase | section/topic'. Be exhaustive, no repetitions, cover every section.";

  const prompt = `
Full original text:
${text}

Strict outline for complete coverage:
${JSON.stringify(outline)}

Extract ALL positions in this exact format:
Author | exact text | topic/section

One per line, numbered list.
Be thorough — extract dozens for long texts.
Infer author if not explicit (e.g., main author or 'the text').
Use exact quotes where possible.
No summaries, only the list.
`;

  const result = await chat(system, prompt, { temperature: 0.5, max_tokens: 16000 });

  return result.trim();
}