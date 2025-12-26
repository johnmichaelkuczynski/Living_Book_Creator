import { generateStrictOutline } from "./strictOutlineService";
import { chat } from "./openai";

export async function generatePositionsWithQuotes(text: string): Promise<string> {
  const outline = await generateStrictOutline(text);

  const system = "You are an expert philosophical extractor. Identify ALL meaningful positions/claims in the text. For each, provide the exact quote(s) supporting it. Format exactly: numbered list, position in bold, then quotes indented under it. Be exhaustive, no repetitions, cover every section.";

  const prompt = `
Full original text:
${text}

Strict outline for complete coverage:
${JSON.stringify(outline)}

Extract positions with supporting quotes in this exact format:

1. **Position/Claim**: clear statement of the position
   - "Exact quote supporting it"
   - "Another exact quote if applicable"

2. **Next Position**: ...
   - "Quote"
   ...

Be thorough — dozens for long texts.
Use exact quotes, no paraphrase.
Infer author if needed (e.g., main author).
Numbered list only.
`;

  const result = await chat(system, prompt, { temperature: 0.5, max_tokens: 16000 });

  return result.trim();
}