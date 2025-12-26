import { generateStrictOutline } from "./strictOutlineService";
import { chat } from "./openai";

const defaultSummaryInstructions = "Provide a thorough podcast-style summary of the text, covering each section in detail with academic tone and natural spoken language.";

export async function generatePodcast(text: string, mode: 'single' | 'two' = 'two', userInstructions: string = ""): Promise<string> {
  const instructions = userInstructions.trim() || defaultSummaryInstructions;

  const outline = await generateStrictOutline(text);

  const system = mode === 'single' 
    ? "You are a professional podcast narrator. Deliver a natural, engaging spoken summary. Use conversational tone."
    : "You are an expert podcast host creating a dialogue between Host and Guest. Host leads, Guest analyzes. Natural back-and-forth, interruptions, questions. Cover all ideas.";

  const prompt = `
Full original text:
${text}

Strict outline for structure:
${JSON.stringify(outline)}

Mode: ${mode === 'single' ? 'Single narrator' : 'Two-person dialogue (Host and Guest)'}

Instructions:
${instructions}

Output ONLY the podcast script:
${mode === 'single' ? 'Narrator:' : 'Host:\nGuest:\nHost:'}
No intro, no outro, no markers except speaker names.
`;

  const result = await chat(system, prompt, { temperature: 0.8, max_tokens: 16000 });

  return result.trim();
}