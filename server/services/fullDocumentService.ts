import { generateStrictOutline } from "./strictOutlineService";
import { chat } from "./openai";

const defaultInstructions = `Precisely restructure and summarize the provided text into a concise, faithful prose document of approximately 8000 words. Preserve all key arguments, definitions, examples, critiques, and logical flow exactly as in the original. Do not add, expand, speculate, or omit any substantive content. Maintain rigorous academic tone and pure prose format.`;

const defaultRewriteInstructions = "Rewrite the provided text in a new style or format, preserving all key ideas and meaning.";

async function normalRewrite(text: string, userInstructions: string): Promise<string> {
  const outline = await generateStrictOutline(text);

  const sectionPromises = outline.sections.map(async (section) => {
    const system = "You are an expert rewriter. Use the full text and outline for global context. Follow user instructions exactly. Output only the rewritten section prose.";

    const prompt = `
Full text: ${text}

Strict outline: ${JSON.stringify(outline)}

User instructions: ${userInstructions}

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

export async function rewriteText(text: string, userInstructions: string): Promise<string> {
  if (!userInstructions.toLowerCase().includes("dialogue") && !userInstructions.toLowerCase().includes("dialog")) {
    return await normalRewrite(text, userInstructions);
  }

  const outline = await generateStrictOutline(text);

  const characters = "Alice (a sharp Kant scholar) and Bob (a sharp Hume scholar)";

  const system = `You are an expert philosophical playwright. Turn the entire document into a real, natural, back-and-forth dialogue between exactly two characters: ${characters}. 
They debate the ideas in the text. 
Use natural spoken language. 
Alice defends Kantian or anti-Humean positions, Bob defends Humean or anti-Kantian positions. 
They interrupt, challenge, concede, build on each other. 
NO narration, NO summaries, NO "Alice explained", NO bullet points. 
Only spoken lines with speaker names. 
Example:
Alice: But surely...
Bob: Hold on — Hume would say...`;

  const globalPrompt = `
Full original text: ${text}
Strict outline (use for structure and coverage): ${JSON.stringify(outline)}

Task: Turn the ENTIRE document into a single continuous, natural, dramatic dialogue between ${characters} only.
Cover every major idea and section from the outline.
Do not break into sections — output one flowing conversation.
Start directly with dialogue, no introduction.`;

  const raw = await chat(system, globalPrompt, { temperature: 0.8, max_tokens: 8000 });

  return raw.trim();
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