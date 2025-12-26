import { generateStrictOutline } from "./strictOutlineService";
import { chat } from "./openai";

interface MentalitySection {
  title: string;
  aspectsToAnalyze: string[];
  evidenceFromA: string[];
  evidenceFromB: string[];
}

async function generateMentalityOutline(
  outlineA: any,
  outlineB: any,
  titleA: string,
  titleB: string
): Promise<MentalitySection[]> {
  const system = "You are an expert at psychological and philosophical analysis of texts. Output valid JSON only.";

  const prompt = `
Create a COMPREHENSIVE mentality analysis outline covering the worldviews, psychological approaches, and intellectual characters of both documents.

DOCUMENT A OUTLINE (${titleA}):
${JSON.stringify(outlineA, null, 2)}

DOCUMENT B OUTLINE (${titleB}):
${JSON.stringify(outlineB, null, 2)}

Generate a mentality analysis outline with AT LEAST 8 sections. Each section should explore a different dimension of the authors' mentalities.

Output as JSON array:
[
  {
    "title": "Section Title",
    "aspectsToAnalyze": ["specific psychological/philosophical aspect 1", "aspect 2"],
    "evidenceFromA": ["textual evidence revealing mentality"],
    "evidenceFromB": ["textual evidence revealing mentality"]
  }
]

Include sections for: epistemological stance, moral framework, emotional temperament, rhetorical approach, relationship to authority/tradition, view of human nature, approach to uncertainty, and ultimate values.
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
      { title: "Epistemological Stance", aspectsToAnalyze: ["How does each author know what they know?", "What counts as valid knowledge?"], evidenceFromA: ["Knowledge claims"], evidenceFromB: ["Knowledge claims"] },
      { title: "Moral and Ethical Framework", aspectsToAnalyze: ["What values drive each author?", "What is considered good/bad?"], evidenceFromA: ["Moral claims"], evidenceFromB: ["Moral claims"] },
      { title: "Emotional Temperament", aspectsToAnalyze: ["What emotions pervade the text?", "Passion vs detachment"], evidenceFromA: ["Emotional tone"], evidenceFromB: ["Emotional tone"] },
      { title: "Rhetorical Personality", aspectsToAnalyze: ["How does each author persuade?", "Relationship with reader"], evidenceFromA: ["Persuasive strategies"], evidenceFromB: ["Persuasive strategies"] },
      { title: "Relationship to Authority", aspectsToAnalyze: ["How does each treat tradition, expertise, institutions?"], evidenceFromA: ["Authority references"], evidenceFromB: ["Authority references"] },
      { title: "View of Human Nature", aspectsToAnalyze: ["What assumptions about humanity?", "Optimistic vs pessimistic"], evidenceFromA: ["Human nature claims"], evidenceFromB: ["Human nature claims"] },
      { title: "Approach to Uncertainty", aspectsToAnalyze: ["How does each handle ambiguity?", "Certainty vs humility"], evidenceFromA: ["Treatment of uncertainty"], evidenceFromB: ["Treatment of uncertainty"] },
      { title: "Ultimate Values and Telos", aspectsToAnalyze: ["What is the highest good for each?", "What do they ultimately care about?"], evidenceFromA: ["Core values"], evidenceFromB: ["Core values"] }
    ];
  }
}

async function generateMentalitySectionAnalysis(
  section: MentalitySection,
  documentA: string,
  documentB: string,
  titleA: string,
  titleB: string,
  sectionIndex: number,
  totalSections: number
): Promise<string> {
  const system = "You are a brilliant psychologist and philosopher analyzing the minds behind these texts. Provide deep, insightful analysis of the authors' mentalities.";

  const prompt = `
You are writing Section ${sectionIndex + 1} of ${totalSections} in a comprehensive mentality analysis.

SECTION TITLE: ${section.title}

ASPECTS TO ANALYZE:
${section.aspectsToAnalyze.map((a, i) => `${i + 1}. ${a}`).join('\n')}

EVIDENCE TO FIND IN ${titleA}:
${section.evidenceFromA.map((e, i) => `${i + 1}. ${e}`).join('\n')}

EVIDENCE TO FIND IN ${titleB}:
${section.evidenceFromB.map((e, i) => `${i + 1}. ${e}`).join('\n')}

DOCUMENT A (${titleA}):
${documentA}

DOCUMENT B (${titleB}):
${documentB}

REQUIREMENTS:
1. Write AT LEAST 800 words for this section
2. Analyze BOTH authors' mentalities on this dimension
3. Use specific quotes and examples to reveal psychological/philosophical stances
4. Compare and contrast how each author's mind works differently
5. Go beyond surface content to underlying assumptions, fears, hopes, and drives
6. Consider what each author takes for granted vs questions
7. Speculate thoughtfully on how each would respond to the other

Write this section now. Be psychologically astute and philosophically deep.
`;

  const result = await chat(system, prompt, { temperature: 0.6, max_tokens: 8000 });

  return result.trim();
}

export async function compareMentalities(
  documentA: string,
  documentB: string,
  titleA: string = "Document A",
  titleB: string = "Document B"
): Promise<string> {
  console.log(`🧠 Starting deep mentality analysis: ${titleA} vs ${titleB}`);

  const [outlineA, outlineB] = await Promise.all([
    generateStrictOutline(documentA),
    generateStrictOutline(documentB)
  ]);

  console.log(`📋 Generated outlines for both documents`);

  const mentalityOutline = await generateMentalityOutline(outlineA, outlineB, titleA, titleB);
  console.log(`🔍 Created mentality outline with ${mentalityOutline.length} sections`);

  const sections: string[] = [];

  for (let i = 0; i < mentalityOutline.length; i++) {
    const section = mentalityOutline[i];
    console.log(`✍️ Analyzing mentality section ${i + 1}/${mentalityOutline.length}: ${section.title}`);

    const analysis = await generateMentalitySectionAnalysis(
      section,
      documentA,
      documentB,
      titleA,
      titleB,
      i,
      mentalityOutline.length
    );

    sections.push(`## ${section.title}\n\n${analysis}`);
  }

  const fullAnalysis = sections.join('\n\n---\n\n');
  console.log(`✅ Mentality analysis complete - Total length: ${fullAnalysis.length} characters`);

  return fullAnalysis;
}
