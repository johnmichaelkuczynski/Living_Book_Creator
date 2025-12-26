import { generateStrictOutline } from "./strictOutlineService";
import { chat } from "./openai";

const defaultInstructions = `Precisely restructure and summarize the provided text into a concise, faithful prose document of approximately 8000 words. Preserve all key arguments, definitions, examples, critiques, and logical flow exactly as in the original. Do not add, expand, speculate, or omit any substantive content. Maintain rigorous academic tone and pure prose format.`;

const defaultRewriteInstructions = "Rewrite the provided text in a new style or format, preserving all key ideas and meaning.";

// Outline-aware rewrite function for selected text or full document
export async function rewriteText(text: string, customInstructions?: string): Promise<string> {
  const instructions = customInstructions || defaultRewriteInstructions;

  const outline = await generateStrictOutline(text);

  const sectionPromises = outline.sections.map(async (section) => {
    const system = "You are an expert rewriter. Use the full text and outline for global context. Follow user instructions exactly. Output only the rewritten section prose.";

    const prompt = `
Full text: ${text}

Strict outline: ${JSON.stringify(outline)}

User instructions: ${instructions}

Rewrite ONLY this section: 
Title: ${section.title}
Description: ${section.description}
Key themes: ${section.keyThemes.join(", ")}

Output pure prose, no titles or markers.
`;

    return await chat(system, prompt);
  });

  const rewrittenSections = await Promise.all(sectionPromises);

  return rewrittenSections.join("\n\n");
}

export async function generateFullDocument(text: string, customInstructions?: string): Promise<string> {
  const instructions = customInstructions || defaultInstructions;

  const outline = await generateStrictOutline(text);

  // Optional: show outline first if toggle on (handle in UI later)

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

  return rewrittenSections.join("\n\n");
}