import { generateStrictOutline } from "./strictOutlineService";
import { chat } from "./openai";

interface ComparisonSection {
  title: string;
  focusAreas: string[];
  evidenceFromA: string[];
  evidenceFromB: string[];
}

async function generateComparisonOutline(
  outlineA: any,
  outlineB: any,
  titleA: string,
  titleB: string
): Promise<ComparisonSection[]> {
  const system = "You are an expert at comparative analysis. Output valid JSON only.";

  const prompt = `
Create a COMPREHENSIVE comparison outline covering ALL major themes from both documents.

DOCUMENT A OUTLINE (${titleA}):
${JSON.stringify(outlineA, null, 2)}

DOCUMENT B OUTLINE (${titleB}):
${JSON.stringify(outlineB, null, 2)}

Generate a comparison outline with AT LEAST 10 sections. Each section should:
1. Address a specific theme, concept, or aspect present in one or both documents
2. Identify what evidence from Document A relates to this theme
3. Identify what evidence from Document B relates to this theme
4. Enable thorough analysis of similarities and differences

Output as JSON array:
[
  {
    "title": "Section Title (e.g., 'Central Thesis and Core Arguments')",
    "focusAreas": ["specific aspect 1", "specific aspect 2"],
    "evidenceFromA": ["key point from A", "quote or idea from A"],
    "evidenceFromB": ["key point from B", "quote or idea from B"]
  }
]

Include sections for: core arguments, methodology, assumptions, evidence quality, implications, strengths, weaknesses, philosophical foundations, practical applications, and synthesis.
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
      { title: "Executive Summary", focusAreas: ["Overview of both documents"], evidenceFromA: ["Main thesis"], evidenceFromB: ["Main thesis"] },
      { title: "Central Arguments", focusAreas: ["Primary claims", "Supporting logic"], evidenceFromA: ["Key arguments"], evidenceFromB: ["Key arguments"] },
      { title: "Philosophical Foundations", focusAreas: ["Worldview", "Assumptions"], evidenceFromA: ["Underlying philosophy"], evidenceFromB: ["Underlying philosophy"] },
      { title: "Methodology and Approach", focusAreas: ["How arguments are constructed"], evidenceFromA: ["Methods used"], evidenceFromB: ["Methods used"] },
      { title: "Key Similarities", focusAreas: ["Points of agreement", "Shared themes"], evidenceFromA: ["Common ground"], evidenceFromB: ["Common ground"] },
      { title: "Key Differences", focusAreas: ["Points of divergence", "Contrasts"], evidenceFromA: ["Distinctive claims"], evidenceFromB: ["Distinctive claims"] },
      { title: "Evidence and Support", focusAreas: ["Quality of evidence", "Types of support"], evidenceFromA: ["Evidence presented"], evidenceFromB: ["Evidence presented"] },
      { title: "Strengths Analysis", focusAreas: ["What each does well"], evidenceFromA: ["Strong points"], evidenceFromB: ["Strong points"] },
      { title: "Weaknesses and Limitations", focusAreas: ["Gaps and issues"], evidenceFromA: ["Limitations"], evidenceFromB: ["Limitations"] },
      { title: "Synthesis and Implications", focusAreas: ["Combined insights", "Broader meaning"], evidenceFromA: ["Final insights"], evidenceFromB: ["Final insights"] }
    ];
  }
}

async function generateSectionAnalysis(
  section: ComparisonSection,
  documentA: string,
  documentB: string,
  titleA: string,
  titleB: string,
  sectionIndex: number,
  totalSections: number
): Promise<string> {
  const system = "You are an expert comparative analyst. Write detailed, evidence-based analysis with specific references to both texts.";

  const prompt = `
You are writing Section ${sectionIndex + 1} of ${totalSections} in a comprehensive comparative analysis.

SECTION TITLE: ${section.title}

FOCUS AREAS:
${section.focusAreas.map((f, i) => `${i + 1}. ${f}`).join('\n')}

EVIDENCE TO INCORPORATE FROM ${titleA}:
${section.evidenceFromA.map((e, i) => `${i + 1}. ${e}`).join('\n')}

EVIDENCE TO INCORPORATE FROM ${titleB}:
${section.evidenceFromB.map((e, i) => `${i + 1}. ${e}`).join('\n')}

DOCUMENT A (${titleA}):
${documentA}

DOCUMENT B (${titleB}):
${documentB}

REQUIREMENTS:
1. Write AT LEAST 800 words for this section
2. Cover EVERY focus area thoroughly
3. Reference specific content, quotes, and examples from BOTH documents
4. Analyze similarities AND differences within this theme
5. Provide substantive analysis, not just description
6. Use direct quotes and paraphrases from both texts
7. Draw meaningful conclusions about how the documents relate on this theme

Write this section now. Be thorough, analytical, and evidence-based.
`;

  const result = await chat(system, prompt, { temperature: 0.5, max_tokens: 8000 });

  return result.trim();
}

export async function compareDocuments(
  documentA: string,
  documentB: string,
  titleA: string = "Document A",
  titleB: string = "Document B"
): Promise<string> {
  console.log(`📊 Starting deep comparison: ${titleA} vs ${titleB}`);

  const [outlineA, outlineB] = await Promise.all([
    generateStrictOutline(documentA),
    generateStrictOutline(documentB)
  ]);

  console.log(`📋 Generated outlines for both documents`);

  const comparisonOutline = await generateComparisonOutline(outlineA, outlineB, titleA, titleB);
  console.log(`🔍 Created comparison outline with ${comparisonOutline.length} sections`);

  const sections: string[] = [];

  for (let i = 0; i < comparisonOutline.length; i++) {
    const section = comparisonOutline[i];
    console.log(`✍️ Analyzing section ${i + 1}/${comparisonOutline.length}: ${section.title}`);

    const analysis = await generateSectionAnalysis(
      section,
      documentA,
      documentB,
      titleA,
      titleB,
      i,
      comparisonOutline.length
    );

    sections.push(`## ${section.title}\n\n${analysis}`);
  }

  const fullComparison = sections.join('\n\n---\n\n');
  console.log(`✅ Comparison complete - Total length: ${fullComparison.length} characters`);

  return fullComparison;
}
