import { generateStrictOutline } from "./strictOutlineService";
import { chat } from "./openai";

function calculateComplexity(textLength: number): { sections: number; nodesPerSection: number; description: string } {
  if (textLength < 5000) {
    return { sections: 1, nodesPerSection: 10, description: "compact" };
  } else if (textLength < 15000) {
    return { sections: 2, nodesPerSection: 12, description: "standard" };
  } else if (textLength < 30000) {
    return { sections: 3, nodesPerSection: 14, description: "detailed" };
  } else if (textLength < 60000) {
    return { sections: 4, nodesPerSection: 16, description: "comprehensive" };
  } else {
    return { sections: 5, nodesPerSection: 18, description: "exhaustive" };
  }
}

function divideTextBySections(text: string, numSections: number): string[] {
  const chunkSize = Math.ceil(text.length / numSections);
  const textChunks: string[] = [];
  
  for (let i = 0; i < numSections; i++) {
    const start = i * chunkSize;
    const end = Math.min((i + 1) * chunkSize, text.length);
    textChunks.push(text.slice(start, end));
  }
  
  return textChunks;
}

async function generateMapSection(
  outline: any,
  sectionText: string,
  fullText: string,
  sectionIndex: number,
  totalSections: number,
  nodesPerSection: number
): Promise<string> {
  const system = "You are an expert at creating radial mind maps that reveal the conceptual structure of academic arguments. Use Mermaid mindmap syntax to create visually appealing, radial diagrams with a central concept and branching ideas.";

  const isIntro = sectionIndex === 0;
  const isConclusion = sectionIndex === totalSections - 1;
  
  const sectionFocus = isIntro 
    ? "Focus on: foundational concepts, main thesis, key definitions, and underlying assumptions"
    : isConclusion 
      ? "Focus on: conclusions, implications, synthesis of arguments, and final takeaways"
      : `Focus on: main arguments, evidence, reasoning chains, and logical connections in this portion`;

  const prompt = `
FULL DOCUMENT OUTLINE (for context):
${JSON.stringify(outline, null, 2)}

TEXT SECTION TO ANALYZE (Section ${sectionIndex + 1} of ${totalSections}):
"""
${sectionText.slice(0, 20000)}
"""

${sectionFocus}

Create a RADIAL MIND MAP with approximately ${nodesPerSection} nodes for this section.

REQUIREMENTS:
1. LOGICAL STRUCTURE section with text-based hierarchy
2. MERMAID MIND MAP using the mindmap diagram type (NOT graph TD)

FORMAT YOUR RESPONSE EXACTLY AS:

LOGICAL STRUCTURE

Central Concept: [main topic/thesis]
  Branch 1: [major theme]
    - Sub-point 1a
    - Sub-point 1b
  Branch 2: [major theme]
    - Sub-point 2a
    - Sub-point 2b
  Branch 3: [major theme]
    - Evidence/Example
  Branch 4: [major theme]
    - Key insight

MERMAID DIAGRAM

mindmap
  root((Central Concept))
    Branch1
      Subpoint1a
      Subpoint1b
    Branch2
      Subpoint2a
      Subpoint2b
    Branch3
      Evidence
    Branch4
      Insight

CRITICAL RULES FOR MERMAID MINDMAP:
- Start with "mindmap" on first line
- Use "root((Central Concept))" for the center node with double parentheses
- Use INDENTATION (2 spaces) to show hierarchy - NO arrows, NO brackets except for root
- Keep node text SHORT (1-4 words max, no special characters)
- NO quotes, NO brackets on child nodes, NO colons in node text
- Each child is indented 2 more spaces than its parent
- Approximately ${nodesPerSection} total nodes
`;

  const result = await chat(system, prompt, { temperature: 0.7, max_tokens: 4000 });
  return result.trim();
}

export async function generateCognitiveMap(text: string): Promise<string> {
  console.log(`Generating cognitive map for ${text.length} character document`);
  
  const outline = await generateStrictOutline(text);
  console.log('  Outline generated');
  
  const { sections, nodesPerSection, description } = calculateComplexity(text.length);
  console.log(`  Complexity: ${description} (${sections} sections, ${nodesPerSection} nodes each)`);
  
  if (sections === 1) {
    console.log('  Generating single-section map...');
    const result = await generateMapSection(outline, text, text, 0, 1, nodesPerSection);
    console.log(`  Map complete: ${result.length} characters`);
    return result;
  }
  
  const textChunks = divideTextBySections(text, sections);
  console.log(`  Text divided into ${textChunks.length} chunks: ${textChunks.map(c => c.length).join(', ')} chars`);
  
  const mapSections: string[] = [];
  
  for (let i = 0; i < sections; i++) {
    console.log(`  Generating section ${i + 1}/${sections}...`);
    const section = await generateMapSection(
      outline, 
      textChunks[i], 
      text,
      i, 
      sections, 
      nodesPerSection
    );
    
    const sectionTitle = i === 0 
      ? "FOUNDATIONAL CONCEPTS & THESIS"
      : i === sections - 1 
        ? "CONCLUSIONS & IMPLICATIONS"
        : `MAIN ARGUMENTS - PART ${i}`;
    
    mapSections.push(`
--- SECTION ${i + 1}: ${sectionTitle} ---

${section}
`);
    console.log(`    Section ${i + 1} complete: ${section.length} chars`);
  }
  
  const fullMap = mapSections.join('\n');
  console.log(`  Total cognitive map: ${fullMap.length} characters`);
  
  return fullMap;
}
