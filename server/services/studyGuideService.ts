import { generateStrictOutline } from "./strictOutlineService";
import { chat } from "./openai";

export async function generateStudyGuide(text: string): Promise<string> {
  const outline = await generateStrictOutline(text);

  const system = "You are an expert academic study guide creator. Produce a detailed, comprehensive study guide covering EVERY major idea in the text. Use the exact format: Overview (paragraph), Key Concepts (numbered list with bold term and definition), Important Questions (numbered), Relevant Examples and Analogies (numbered with bold label). End with the exact sentence: 'This study guide provides a comprehensive framework...'. Academic tone, thorough coverage.";

  const prompt = `
Full original text:
${text}

Strict outline (use to ensure complete coverage of all sections):
${JSON.stringify(outline)}

Generate the study guide in this exact format:

Overview
[2-3 paragraph detailed overview]

Key Concepts
1. **Term**: full definition/explanation
2. **Term**: full definition/explanation
... (cover ALL major concepts from every section)

Important Questions
1. Question covering key idea?
2. Question?
... (10-20 questions total, covering all sections)

Relevant Examples and Analogies
1. **Label**: detailed example or analogy from text
2. **Label**: detailed example or analogy
... (cover examples from all sections)

This study guide provides a comprehensive framework for understanding the nuanced discussions surrounding [main topic], equipping students with the ability to critically engage with these philosophical concepts.

Output ONLY the study guide, nothing else.
`;

  const result = await chat(system, prompt, { temperature: 0.5, max_tokens: 16000 });

  return result.trim();
}