import { generateStrictOutline } from "./strictOutlineService";
import { chat } from "./openai";

function calculateMapComplexity(textLength: number): { sections: number; nodesPerSection: number; description: string } {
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

async function generateMapSection(
  outline: any,
  text: string,
  sectionIndex: number,
  totalSections: number,
  nodesPerSection: number
): Promise<string> {
  const sectionFocus = totalSections === 1 
    ? "the entire document" 
    : sectionIndex === 0 
      ? "the introduction and foundational concepts"
      : sectionIndex === totalSections - 1
        ? "conclusions, implications, and synthesis"
        : `section ${sectionIndex + 1} of the main arguments`;

  const system = "You are an expert at creating detailed cognitive maps that reveal the logical structure, relationships, and conceptual dependencies within academic texts. Generate comprehensive structural analysis.";

  const prompt = `
DOCUMENT TEXT:
${text.slice(0, 25000)}

DOCUMENT OUTLINE:
${JSON.stringify(outline)}

FOCUS: Analyze ${sectionFocus} (Part ${sectionIndex + 1} of ${totalSections})

Generate a detailed cognitive map section with:
1. LOGICAL STRUCTURE (text-based hierarchy with ${nodesPerSection}+ nodes)
2. MERMAID DIAGRAM (visual flowchart)

LOGICAL STRUCTURE FORMAT:
Main Thesis: [central argument]
├── Key Claim 1: [supporting argument]
│   ├── Sub-claim 1a: [evidence/detail]
│   ├── Sub-claim 1b: [evidence/detail]
│   └── Implications: [what follows from this]
├── Key Claim 2: [supporting argument]
│   ├── Evidence: [data/examples]
│   ├── Reasoning: [logical steps]
│   └── Counter-arguments: [potential objections addressed]
├── Key Claim 3: [supporting argument]
│   ├── Definition: [key term defined]
│   └── Application: [how it's used]
├── Conceptual Dependencies: [what concepts rely on others]
├── Unstated Assumptions: [implicit premises]
└── Logical Connectives: [how arguments link together]

Include AT LEAST ${nodesPerSection} nodes in the hierarchy.

MERMAID DIAGRAM FORMAT:
\`\`\`mermaid
graph TD
    THESIS["Main Thesis:<br/>Brief statement"]
    CLAIM1["Key Claim 1:<br/>Description"]
    CLAIM2["Key Claim 2:<br/>Description"]
    CLAIM3["Key Claim 3:<br/>Description"]
    SUB1A["Sub-claim 1a:<br/>Detail"]
    SUB1B["Sub-claim 1b:<br/>Detail"]
    SUB2A["Evidence:<br/>Detail"]
    SUB2B["Reasoning:<br/>Detail"]
    DEF["Definition:<br/>Key term"]
    ASSUME["Assumption:<br/>Implicit premise"]
    IMPL["Implication:<br/>What follows"]
    
    THESIS --> CLAIM1
    THESIS --> CLAIM2
    THESIS --> CLAIM3
    CLAIM1 --> SUB1A
    CLAIM1 --> SUB1B
    CLAIM2 --> SUB2A
    CLAIM2 --> SUB2B
    CLAIM3 --> DEF
    SUB1A --> IMPL
    THESIS -.-> ASSUME
\`\`\`

Include AT LEAST ${nodesPerSection} nodes in the diagram with meaningful connections.
Use --> for direct logical dependencies
Use -.-> for implicit/assumed connections
Use ==> for strong causal relationships

Output ONLY the LOGICAL STRUCTURE section followed by the MERMAID DIAGRAM section.
`;

  const result = await chat(system, prompt, { temperature: 0.6, max_tokens: 6000 });
  return result.trim();
}

export async function generateCognitiveMap(text: string): Promise<string> {
  console.log(`Generating cognitive map for ${text.length} character document`);
  
  const outline = await generateStrictOutline(text);
  console.log('  Outline generated');
  
  const { sections, nodesPerSection, description } = calculateMapComplexity(text.length);
  console.log(`  Complexity: ${description} (${sections} sections, ${nodesPerSection} nodes each)`);
  
  if (sections === 1) {
    console.log('  Generating single comprehensive map...');
    const result = await generateMapSection(outline, text, 0, 1, nodesPerSection);
    console.log(`  Map complete: ${result.length} characters`);
    return result;
  }
  
  const mapSections: string[] = [];
  
  for (let i = 0; i < sections; i++) {
    console.log(`  Generating section ${i + 1}/${sections}...`);
    const section = await generateMapSection(outline, text, i, sections, nodesPerSection);
    
    const sectionTitle = i === 0 
      ? "FOUNDATIONAL CONCEPTS & THESIS"
      : i === sections - 1 
        ? "CONCLUSIONS & IMPLICATIONS"
        : `MAIN ARGUMENTS - PART ${i}`;
    
    mapSections.push(`
════════════════════════════════════════════════════════
${sectionTitle}
════════════════════════════════════════════════════════

${section}
`);
    console.log(`    Section ${i + 1} complete: ${section.length} chars`);
  }
  
  const fullMap = mapSections.join('\n');
  console.log(`  Total cognitive map: ${fullMap.length} characters`);
  
  return fullMap;
}
