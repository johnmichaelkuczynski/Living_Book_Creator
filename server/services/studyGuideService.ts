import { generateStrictOutline } from "./strictOutlineService";
import { chat } from "./openai";

export async function generateStudyGuide(text: string): Promise<string> {
  const outline = await generateStrictOutline(text);

  const system = "You are an expert academic study guide creator. Produce a structured study guide with Overview, Key Concepts (numbered list with definitions), Important Questions (numbered), Relevant Examples and Analogies (numbered). Use academic tone. Cover all sections thoroughly.";

  const prompt = `
Full original text:
${text}

Strict outline for structure:
${JSON.stringify(outline)}

Generate a complete study guide in this exact format:

Overview
[paragraph overview]

Key Concepts
1. **Concept**: definition/explanation
2. ...

Important Questions
1. Question?
2. ...

Relevant Examples and Analogies
1. **Example**: description
2. ...

End with: This study guide provides a comprehensive framework...

Output only the study guide, no extra text.
`;

  const result = await chat(system, prompt, { temperature: 0.6, max_tokens: 16000 });

  return result.trim();
}
