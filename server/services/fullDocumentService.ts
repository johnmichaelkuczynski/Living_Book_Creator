import { generateStrictOutline, StrictOutline } from "./strictOutlineService";
import { chat } from "./openai";

const defaultInstructions = `Precisely restructure and summarize the provided text into a concise, faithful prose document of approximately 8000 words. Preserve all key arguments, definitions, examples, critiques, and logical flow exactly as in the original. Do not add, expand, speculate, or omit any substantive content. Maintain rigorous academic tone and pure prose format.`;

export async function generateFullDocument(
  text: string, 
  customInstructions?: string,
  existingOutline?: StrictOutline
): Promise<{ document: string; outline: StrictOutline }> {
  const instructions = customInstructions || defaultInstructions;

  const outline = existingOutline || await generateStrictOutline(text);

  const sectionPromises = outline.sections.map(async (section) => {
    const system = "You are an expert rewriter. Use the full text and outline for global context. Follow instructions exactly. Output only the rewritten section prose.";

    const prompt = `
Full original text: ${text}

Strict outline: ${JSON.stringify(outline)}

Instructions: ${instructions}

Rewrite ONLY this section: 
Title: ${section.title}
Description: ${section.description}
Key themes: ${section.keyThemes.join(", ")}

Output pure prose, no titles or markers.
`;

    return await chat(system, prompt);
  });

  const rewrittenSections = await Promise.all(sectionPromises);

  return {
    document: rewrittenSections.join("\n\n"),
    outline
  };
}
