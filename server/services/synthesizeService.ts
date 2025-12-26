import { generateStrictOutline } from "./strictOutlineService";
import { chat } from "./openai";

const defaultInstructions = "Create as coherent as possible a fusion of the two texts.";

export async function synthesizeDocuments(
  documentA: string,
  documentB: string,
  titleA: string = "Document A",
  titleB: string = "Document B",
  customInstructions: string = ""
): Promise<string> {
  // Generate outlines for both documents
  const [outlineA, outlineB] = await Promise.all([
    generateStrictOutline(documentA),
    generateStrictOutline(documentB)
  ]);

  const instructions = customInstructions.trim() || defaultInstructions;

  const system = "You are an expert at synthesizing texts. Create original, unified works that fuse multiple sources into coherent wholes. Output only the synthesized content, no meta-commentary.";

  const prompt = `
DOCUMENT A: ${titleA}
Full text:
${documentA}

Outline A:
${JSON.stringify(outlineA)}

---

DOCUMENT B: ${titleB}
Full text:
${documentB}

Outline B:
${JSON.stringify(outlineB)}

---

INSTRUCTIONS: ${instructions}

Create a NEW, ORIGINAL work that:
1. Blends the themes, ideas, concepts from both documents
2. Creates something unified that wouldn't exist from reading either alone
3. Integrates elements from both sources into a coherent piece
4. Feels like a genuine synthesis where both documents merge into something original

Output ONLY the synthesized content. No introductions, explanations, or meta-commentary.
`;

  const result = await chat(system, prompt, { temperature: 0.7, max_tokens: 16000 });

  return result.trim();
}
