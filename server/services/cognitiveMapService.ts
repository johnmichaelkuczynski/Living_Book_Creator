import { generateStrictOutline } from "./strictOutlineService";
import { chat } from "./openai";

function calculateComplexity(textLength: number): { sections: number; nodesPerSection: number; description: string } {
  if (textLength < 5000) {
    return { sections: 1, nodesPerSection: 8, description: "compact" };
  } else if (textLength < 15000) {
    return { sections: 2, nodesPerSection: 10, description: "standard" };
  } else if (textLength < 30000) {
    return { sections: 3, nodesPerSection: 12, description: "detailed" };
  } else if (textLength < 60000) {
    return { sections: 4, nodesPerSection: 14, description: "comprehensive" };
  } else {
    return { sections: 5, nodesPerSection: 16, description: "exhaustive" };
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
  const system = "You are an expert at creating structured cognitive maps that reveal the logical architecture of academic arguments. Produce clear, well-organized analysis with valid Mermaid diagrams.";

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

Create a cognitive map with approximately ${nodesPerSection} nodes for this section.

REQUIREMENTS:
1. LOGICAL STRUCTURE section with:
   - Main Thesis/Claims for this section
   - Key supporting arguments with sub-claims
   - Evidence and examples
   - Definitions of key terms
   - Underlying assumptions

2. MERMAID DIAGRAM section with:
   - Valid graph TD syntax
   - Node IDs using UPPERCASE_SNAKE_CASE (e.g., MAIN_THESIS, CLAIM_1)
   - Labels using double quotes with <br/> for line breaks
   - Approximately ${nodesPerSection} nodes
   - Clear hierarchical relationships

FORMAT YOUR RESPONSE EXACTLY AS:

LOGICAL STRUCTURE

Main Thesis: [state the central argument]
├── Key Claim 1: [supporting argument]
│   ├── Sub-claim 1a: [detail]
│   └── Sub-claim 1b: [detail]
├── Key Claim 2: [supporting argument]
│   ├── Evidence: [detail]
│   └── Reasoning: [detail]
├── Definitions: [key terms]
└── Assumptions: [underlying premises]

MERMAID DIAGRAM

graph TD
    THESIS["Main Thesis:<br/>Brief statement"]
    CLAIM1["Key Claim 1:<br/>Description"]
    CLAIM2["Key Claim 2:<br/>Description"]
    SUB1A["Sub-claim 1a:<br/>Detail"]
    EVIDENCE["Evidence:<br/>Supporting detail"]
    
    THESIS --> CLAIM1
    THESIS --> CLAIM2
    CLAIM1 --> SUB1A
    CLAIM2 --> EVIDENCE

CRITICAL: 
- Use ONLY simple node labels with <br/> for line breaks
- NO markdown, NO special characters, NO bullet points in Mermaid
- Each node label should be concise (under 50 characters)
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
