import { chat } from "./openai";
import { generateStrictOutline } from "./strictOutlineService";

interface DiagramSection {
  type: 'thesis' | 'subthesis' | 'argument' | 'auxiliary' | 'critique' | 'conclusion';
  title: string;
  content: string;
}

interface ArgumentStructure {
  mainThesis: string;
  subTheses: Array<{ label: string; content: string }>;
  supportingArguments: Array<{
    number: number;
    claim: string;
    reasoning: string;
    evidence: string;
  }>;
  auxiliaryArguments: Array<{ title: string; content: string }>;
  critiques: Array<{ claim: string; rebuttal: string }>;
  conclusion: string;
}

function calculateComplexity(textLength: number): { sections: number; argumentsPerSection: number } {
  if (textLength < 3000) {
    return { sections: 1, argumentsPerSection: 3 };
  } else if (textLength < 8000) {
    return { sections: 2, argumentsPerSection: 4 };
  } else if (textLength < 15000) {
    return { sections: 3, argumentsPerSection: 5 };
  } else if (textLength < 30000) {
    return { sections: 4, argumentsPerSection: 6 };
  } else {
    return { sections: 5, argumentsPerSection: 7 };
  }
}

async function extractMainThesis(text: string, outline: any): Promise<string> {
  const system = "You are an expert at identifying the central thesis of academic arguments. Be precise and comprehensive.";
  
  const prompt = `
FULL TEXT:
${text.slice(0, 20000)}

DOCUMENT OUTLINE:
${JSON.stringify(outline)}

Identify the MAIN THESIS of this text. The main thesis is the central argument or claim that the entire text is trying to establish.

Output ONLY the thesis statement in 1-3 sentences. Be precise and capture the full meaning. Do not include any introduction like "The main thesis is...". Just state the thesis directly.
`;

  const result = await chat(system, prompt, { temperature: 0.3, max_tokens: 500 });
  return result.trim();
}

async function extractSubTheses(text: string, outline: any, mainThesis: string): Promise<Array<{ label: string; content: string }>> {
  const system = "You are an expert at identifying sub-theses that support main arguments. Output valid JSON only.";
  
  const prompt = `
FULL TEXT:
${text.slice(0, 20000)}

DOCUMENT OUTLINE:
${JSON.stringify(outline)}

MAIN THESIS:
${mainThesis}

Identify the SUB-THESES that support the main thesis. Sub-theses are the major supporting claims that, if true, would help establish the main thesis.

Output as JSON array (2-4 sub-theses):
[
  {
    "label": "SUB-THESIS A",
    "content": "Clear statement of the sub-thesis"
  }
]
`;

  const result = await chat(system, prompt, { temperature: 0.3, max_tokens: 1000 });
  
  try {
    const jsonMatch = result.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    return JSON.parse(result);
  } catch {
    return [
      { label: "SUB-THESIS A", content: "Primary supporting claim" },
      { label: "SUB-THESIS B", content: "Secondary supporting claim" }
    ];
  }
}

async function extractSupportingArguments(
  text: string, 
  outline: any, 
  mainThesis: string, 
  sectionIndex: number,
  totalSections: number,
  argumentsPerSection: number
): Promise<Array<{ number: number; claim: string; reasoning: string; evidence: string }>> {
  const system = "You are an expert at analyzing argumentative structure. Output valid JSON only.";
  
  const startNum = sectionIndex * argumentsPerSection + 1;
  const chunkSize = Math.floor(text.length / totalSections);
  const textChunk = text.slice(sectionIndex * chunkSize, (sectionIndex + 1) * chunkSize + 500);
  
  const prompt = `
FULL TEXT SECTION (${sectionIndex + 1} of ${totalSections}):
${textChunk}

DOCUMENT OUTLINE:
${JSON.stringify(outline)}

MAIN THESIS:
${mainThesis}

Extract ${argumentsPerSection} SUPPORTING ARGUMENTS from this section of the text. Each argument should:
1. State a clear claim that supports the main thesis
2. Explain the reasoning/logic behind the claim
3. Include relevant evidence or quotes from the text (use "Author:" or "Text:" prefix for quotes)

Output as JSON array:
[
  {
    "number": ${startNum},
    "claim": "Clear statement of the argument",
    "reasoning": "Why this supports the thesis - the logical connection",
    "evidence": "Quote or paraphrase from the text with attribution"
  }
]

Generate exactly ${argumentsPerSection} arguments numbered starting from ${startNum}.
`;

  const result = await chat(system, prompt, { temperature: 0.4, max_tokens: 3000 });
  
  try {
    const jsonMatch = result.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    return JSON.parse(result);
  } catch {
    return Array.from({ length: argumentsPerSection }, (_, i) => ({
      number: startNum + i,
      claim: `Supporting argument ${startNum + i}`,
      reasoning: "Logical connection to thesis",
      evidence: "Evidence from text"
    }));
  }
}

async function extractAuxiliaryArguments(text: string, outline: any, mainThesis: string): Promise<Array<{ title: string; content: string }>> {
  const system = "You are an expert at identifying auxiliary or secondary arguments. Output valid JSON only.";
  
  const prompt = `
FULL TEXT:
${text.slice(0, 20000)}

DOCUMENT OUTLINE:
${JSON.stringify(outline)}

MAIN THESIS:
${mainThesis}

Identify AUXILIARY ARGUMENTS in the text. These are supporting points that answer "why" questions about the thesis:
- Why is this approach necessary?
- Why does this mechanism work?
- What enables the main claim to be true?

Output as JSON array (2-4 auxiliary arguments):
[
  {
    "title": "Why [aspect]?",
    "content": "Brief explanation"
  }
]
`;

  const result = await chat(system, prompt, { temperature: 0.4, max_tokens: 1500 });
  
  try {
    const jsonMatch = result.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    return JSON.parse(result);
  } catch {
    return [
      { title: "Why This Approach?", content: "Explanation from text" },
      { title: "Why It Works?", content: "Mechanism explanation" }
    ];
  }
}

async function extractCritiques(text: string, outline: any, mainThesis: string): Promise<Array<{ claim: string; rebuttal: string }>> {
  const system = "You are an expert at identifying critiques and rebuttals in academic arguments. Output valid JSON only.";
  
  const prompt = `
FULL TEXT:
${text.slice(0, 20000)}

DOCUMENT OUTLINE:
${JSON.stringify(outline)}

MAIN THESIS:
${mainThesis}

Identify any CRITIQUES or COUNTER-ARGUMENTS that the author addresses or that could be raised against the thesis. For each, include the author's rebuttal if provided.

Output as JSON array (1-3 critiques):
[
  {
    "claim": "The critique or counter-argument",
    "rebuttal": "The author's response or how the thesis addresses this"
  }
]

If the text doesn't contain explicit critiques, identify potential objections and how the author's argument implicitly addresses them.
`;

  const result = await chat(system, prompt, { temperature: 0.4, max_tokens: 2000 });
  
  try {
    const jsonMatch = result.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    return JSON.parse(result);
  } catch {
    return [
      { claim: "Potential objection", rebuttal: "How the argument addresses it" }
    ];
  }
}

async function generateConcludingFormulation(text: string, mainThesis: string, subTheses: any[], supportingArguments: any[]): Promise<string> {
  const system = "You are an expert at synthesizing academic arguments into clear concluding formulations.";
  
  const prompt = `
MAIN THESIS:
${mainThesis}

SUB-THESES:
${subTheses.map(s => `- ${s.label}: ${s.content}`).join('\n')}

KEY SUPPORTING ARGUMENTS:
${supportingArguments.slice(0, 5).map(a => `- ${a.claim}`).join('\n')}

ORIGINAL TEXT (first portion):
${text.slice(0, 5000)}

Write a CONCLUDING FORMULATION that elegantly synthesizes the entire argument. This should be a single, comprehensive paragraph (3-5 sentences) that captures the essence of the complete argument. 

Write it as a direct statement, not as a meta-commentary. Make it quotable and memorable.
`;

  const result = await chat(system, prompt, { temperature: 0.5, max_tokens: 500 });
  return result.trim();
}

export async function generateStructuredDiagram(text: string): Promise<string> {
  console.log(`Generating structured diagram for ${text.length} character document`);
  
  const outline = await generateStrictOutline(text);
  console.log('  Outline generated');
  
  const { sections, argumentsPerSection } = calculateComplexity(text.length);
  console.log(`  Complexity: ${sections} sections, ${argumentsPerSection} arguments each`);
  
  const mainThesis = await extractMainThesis(text, outline);
  console.log('  Main thesis extracted');
  
  const [subTheses, auxiliaryArguments, critiques] = await Promise.all([
    extractSubTheses(text, outline, mainThesis),
    extractAuxiliaryArguments(text, outline, mainThesis),
    extractCritiques(text, outline, mainThesis)
  ]);
  console.log('  Sub-theses, auxiliary arguments, and critiques extracted');
  
  const argumentPromises = [];
  for (let i = 0; i < sections; i++) {
    argumentPromises.push(extractSupportingArguments(text, outline, mainThesis, i, sections, argumentsPerSection));
  }
  const argumentSections = await Promise.all(argumentPromises);
  const supportingArguments = argumentSections.flat();
  console.log(`  ${supportingArguments.length} supporting arguments extracted`);
  
  const conclusion = await generateConcludingFormulation(text, mainThesis, subTheses, supportingArguments);
  console.log('  Concluding formulation generated');
  
  const diagram: ArgumentStructure = {
    mainThesis,
    subTheses,
    supportingArguments,
    auxiliaryArguments,
    critiques,
    conclusion
  };
  
  console.log(`  Structured diagram complete`);
  
  return JSON.stringify(diagram);
}
