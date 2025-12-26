import { generateStrictOutline } from "./strictOutlineService";
import { chat } from "./openai";

const defaultSummaryInstructions = `Provide a thorough, comprehensive summary of the text. 
Cover EACH section and chapter in detail - do not skip any part.
Preserve all key arguments, definitions, examples, critiques, and logical flow.
Maintain academic tone and ensure nothing important is omitted.
The summary should be extensive enough to capture the full depth of the original.`;

export async function rewriteText(text: string, userInstructions: string = ""): Promise<string> {
  const hasCustomInstructions = userInstructions.trim().length > 0;
  const instructions = hasCustomInstructions ? userInstructions.trim() : defaultSummaryInstructions;

  const outline = await generateStrictOutline(text);

  const systemPrompt = hasCustomInstructions
    ? "You are an expert text processor. Follow the user's instructions exactly. Use the full text and outline for global context to ensure coherence. Output only the result - no commentary."
    : "You are an expert academic summarizer. Create a thorough summary that covers EVERY section of the document. Use the outline to ensure complete coverage. Output only the summary - no commentary.";

  const prompt = `
Full original text:
${text}

Strict outline (use to ensure complete coverage):
${JSON.stringify(outline)}

${hasCustomInstructions ? `User Instructions:\n${instructions}` : `Task: Write a thorough summary covering each section/chapter listed in the outline above. Be comprehensive - do not skip any part.`}

Output only the result.
`;

  const result = await chat(systemPrompt, prompt, { temperature: 0.6, max_tokens: 16000 });

  return result.trim();
}