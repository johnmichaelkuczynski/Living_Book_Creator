import { generateStrictOutline } from "./strictOutlineService";
import { chat } from "./openai";

const defaultSummaryInstructions = "Provide a thorough summary of the text, covering each section/chapter in detail. Preserve all key arguments, examples, and logical flow. Use academic tone.";

export async function rewriteText(text: string, userInstructions: string = ""): Promise<string> {
  const instructions = userInstructions.trim() || defaultSummaryInstructions;

  const outline = await generateStrictOutline(text);

  const system = "You are an expert text processor. Follow the instructions exactly. Use the full text and outline for global context to ensure complete coverage and coherence. Output only the result.";

  const prompt = `
Full original text:
${text}

Strict outline for structure:
${JSON.stringify(outline)}

Instructions:
${instructions}

Apply the instructions to the text. If summarizing, be thorough and cover every section. Output only the result.
`;

  const result = await chat(system, prompt, { temperature: 0.6, max_tokens: 16000 });

  return result.trim();
}
