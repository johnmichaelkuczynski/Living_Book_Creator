import { generateStrictOutline } from "./strictOutlineService";
import { chat } from "./openai"; // or callLLM if that's the name

export async function rewriteText(text: string, userInstructions: string = ""): Promise<string> {
  const instructions = userInstructions.trim() || "Rewrite the text clearly and faithfully, preserving all content and meaning.";

  const outline = await generateStrictOutline(text);

  const system = `You are an expert text processor. Follow the user's instructions exactly.
Use the full text and outline for global context to ensure coherence and coverage.
Do not add, omit, or change meaning unless instructed.
Output ONLY the processed text — no explanations, no JSON, no markers.`;

  const prompt = `
Full original text:
${text}

Strict outline for structure and context:
${JSON.stringify(outline)}

User instructions:
${instructions}

Apply the instructions to the full text and output the result only.
`;

  const result = await chat(system, prompt, { temperature: 0.7, max_tokens: 16000 });

  return result.trim();
}

// Keep generateFullDocument as is (or remove if not needed separately)
export async function generateFullDocument(text: string, customInstructions?: string): Promise<string> {
  const instructions = customInstructions || "Precisely restructure into concise faithful prose (~8000 words), preserve all content, academic tone.";
  return await rewriteText(text, instructions);
}