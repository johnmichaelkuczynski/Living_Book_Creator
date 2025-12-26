import { generateStrictOutline } from "./strictOutlineService";
import { chat } from "./openai";

const defaultInstructions = "Create as coherent as possible a fusion of the two texts.";

interface SynthesisSection {
  title: string;
  subpoints: string[];
}

async function generateCrossDocumentOutline(
  outlineA: any,
  outlineB: any,
  titleA: string,
  titleB: string,
  instructions: string
): Promise<SynthesisSection[]> {
  const system = "You are an expert at creating comprehensive synthesis outlines. Output valid JSON only.";

  const prompt = `
Create a COMPREHENSIVE synthesis outline that covers ALL major themes from both documents.

DOCUMENT A OUTLINE (${titleA}):
${JSON.stringify(outlineA, null, 2)}

DOCUMENT B OUTLINE (${titleB}):
${JSON.stringify(outlineB, null, 2)}

SYNTHESIS INSTRUCTIONS: ${instructions}

Generate a synthesis outline with AT LEAST 8 major sections. Each section should:
1. Draw from themes present in BOTH documents
2. Have 3-5 specific subpoints that reference content from each document
3. Enable deep, thorough analysis of how the documents relate

Output as JSON array:
[
  {
    "title": "Section Title",
    "subpoints": ["subpoint 1 referencing both docs", "subpoint 2", "subpoint 3"]
  }
]

Be comprehensive. Cover EVERY major theme from both documents. Do not skip any significant content.
`;

  const result = await chat(system, prompt, { temperature: 0.3, max_tokens: 4000 });

  try {
    const jsonMatch = result.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    return JSON.parse(result);
  } catch {
    return [
      { title: "Thematic Foundations", subpoints: ["Core themes from Document A", "Core themes from Document B", "Points of intersection"] },
      { title: "Philosophical Underpinnings", subpoints: ["Worldview of Document A", "Worldview of Document B", "Synthesis of perspectives"] },
      { title: "Key Arguments and Claims", subpoints: ["Central arguments from A", "Central arguments from B", "Unified argumentative framework"] },
      { title: "Evidence and Support", subpoints: ["Evidence from Document A", "Evidence from Document B", "Combined evidentiary base"] },
      { title: "Methodological Approaches", subpoints: ["Approach of Document A", "Approach of Document B", "Integrated methodology"] },
      { title: "Implications and Applications", subpoints: ["Implications from A", "Implications from B", "Synthesized applications"] },
      { title: "Tensions and Resolutions", subpoints: ["Points of tension between documents", "Potential resolutions", "Creative reconciliations"] },
      { title: "Unified Conclusions", subpoints: ["Conclusions from A", "Conclusions from B", "Synthesized final insights"] }
    ];
  }
}

async function generateSectionContent(
  section: SynthesisSection,
  documentA: string,
  documentB: string,
  titleA: string,
  titleB: string,
  sectionIndex: number,
  totalSections: number,
  instructions: string
): Promise<string> {
  const system = "You are an expert synthesizer creating deep, comprehensive fusions of texts. Write extensively and thoroughly.";

  const prompt = `
You are writing Section ${sectionIndex + 1} of ${totalSections} in a comprehensive document synthesis.

SECTION TITLE: ${section.title}
SUBPOINTS TO COVER:
${section.subpoints.map((sp, i) => `${i + 1}. ${sp}`).join('\n')}

SOURCE DOCUMENT A (${titleA}):
${documentA}

SOURCE DOCUMENT B (${titleB}):
${documentB}

SYNTHESIS INSTRUCTIONS: ${instructions}

REQUIREMENTS:
1. Write AT LEAST 1,200 words for this section
2. Cover EVERY subpoint thoroughly - do not skip any
3. Interweave content from BOTH documents throughout
4. Use specific references, quotes, and examples from both sources
5. Create smooth transitions between ideas
6. Develop each subpoint across multiple paragraphs
7. Show how ideas from both documents connect, contrast, or build upon each other
8. Do NOT summarize - CREATE a unified synthesis that feels like an original work

Write this section now. Be thorough, detailed, and expansive. Do not rush or abbreviate.
`;

  const result = await chat(system, prompt, { temperature: 0.7, max_tokens: 8000 });

  return result.trim();
}

export async function synthesizeDocuments(
  documentA: string,
  documentB: string,
  titleA: string = "Document A",
  titleB: string = "Document B",
  customInstructions: string = ""
): Promise<string> {
  console.log(`📚 Starting deep synthesis of ${titleA} and ${titleB}`);

  const [outlineA, outlineB] = await Promise.all([
    generateStrictOutline(documentA),
    generateStrictOutline(documentB)
  ]);

  console.log(`📋 Generated outlines for both documents`);

  const instructions = customInstructions.trim() || defaultInstructions;

  const synthesisOutline = await generateCrossDocumentOutline(outlineA, outlineB, titleA, titleB, instructions);
  console.log(`🔗 Created cross-document outline with ${synthesisOutline.length} sections`);

  const sectionContents: string[] = [];

  for (let i = 0; i < synthesisOutline.length; i++) {
    const section = synthesisOutline[i];
    console.log(`✍️ Generating section ${i + 1}/${synthesisOutline.length}: ${section.title}`);

    const content = await generateSectionContent(
      section,
      documentA,
      documentB,
      titleA,
      titleB,
      i,
      synthesisOutline.length,
      instructions
    );

    sectionContents.push(`## ${section.title}\n\n${content}`);
  }

  const fullSynthesis = sectionContents.join('\n\n---\n\n');
  console.log(`✅ Synthesis complete - Total length: ${fullSynthesis.length} characters`);

  return fullSynthesis;
}
