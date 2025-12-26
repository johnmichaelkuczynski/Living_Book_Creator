import { generateStrictOutline } from "./strictOutlineService";
import { chat } from "./openai";

const defaultInstructions = "Create an engaging, in-depth discussion covering all major themes from both documents.";

interface PodcastSegment {
  title: string;
  themesFromA: string[];
  themesFromB: string[];
  discussionPoints: string[];
}

async function generateCrossDocumentPodcastOutline(
  outlineA: any,
  outlineB: any,
  titleA: string,
  titleB: string,
  mode: 'single' | 'dialogue' | 'author-dialogue'
): Promise<PodcastSegment[]> {
  const system = "You are an expert podcast producer. Output valid JSON only.";

  const prompt = `
Create a COMPREHENSIVE podcast outline that covers ALL major themes from both documents.

DOCUMENT A OUTLINE (${titleA}):
${JSON.stringify(outlineA, null, 2)}

DOCUMENT B OUTLINE (${titleB}):
${JSON.stringify(outlineB, null, 2)}

PODCAST FORMAT: ${mode === 'author-dialogue' ? 'Creative debate between the authors of both documents' : mode === 'dialogue' ? 'Two hosts (Host and Guest) discussing both documents' : 'Single narrator covering both documents'}

Generate a podcast outline with AT LEAST 8 segments. Each segment should:
1. Draw themes from BOTH documents
2. Include specific discussion points that interweave both sources
3. Enable deep, thorough exploration of how the documents relate

Output as JSON array:
[
  {
    "title": "Segment Title",
    "themesFromA": ["theme 1 from doc A", "theme 2 from doc A"],
    "themesFromB": ["theme 1 from doc B", "theme 2 from doc B"],
    "discussionPoints": ["point comparing/contrasting both", "point synthesizing ideas", "point exploring implications"]
  }
]

Be comprehensive. Cover EVERY major theme from both documents.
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
      { title: "Introduction and Context", themesFromA: ["Opening themes"], themesFromB: ["Opening themes"], discussionPoints: ["Setting the stage", "Why these two works together"] },
      { title: "Core Arguments", themesFromA: ["Main thesis"], themesFromB: ["Main thesis"], discussionPoints: ["Compare central claims", "Points of agreement"] },
      { title: "Philosophical Foundations", themesFromA: ["Underlying philosophy"], themesFromB: ["Underlying philosophy"], discussionPoints: ["Worldview comparison", "Epistemological approaches"] },
      { title: "Key Evidence and Examples", themesFromA: ["Evidence presented"], themesFromB: ["Evidence presented"], discussionPoints: ["Strength of evidence", "Complementary examples"] },
      { title: "Points of Tension", themesFromA: ["Controversial claims"], themesFromB: ["Controversial claims"], discussionPoints: ["Where they disagree", "How to reconcile"] },
      { title: "Implications and Applications", themesFromA: ["Practical implications"], themesFromB: ["Practical implications"], discussionPoints: ["Real-world applications", "Future directions"] },
      { title: "Strengths and Weaknesses", themesFromA: ["Strengths/weaknesses"], themesFromB: ["Strengths/weaknesses"], discussionPoints: ["Critical analysis", "What each could learn from the other"] },
      { title: "Synthesis and Conclusions", themesFromA: ["Conclusions"], themesFromB: ["Conclusions"], discussionPoints: ["Unified takeaways", "Final thoughts"] }
    ];
  }
}

async function generateSegmentDialogue(
  segment: PodcastSegment,
  documentA: string,
  documentB: string,
  titleA: string,
  titleB: string,
  segmentIndex: number,
  totalSegments: number,
  mode: 'single' | 'dialogue' | 'author-dialogue',
  instructions: string
): Promise<string> {
  let system: string;
  let formatGuidance: string;

  if (mode === 'author-dialogue') {
    system = `You are creating an engaging intellectual debate between two authors. AUTHOR_A wrote "${titleA}" and AUTHOR_B wrote "${titleB}". They discuss, debate, challenge, and build on each other's ideas with passion and insight.`;
    formatGuidance = `Format as:
AUTHOR_A: [dialogue - speaking as the author of ${titleA}]
AUTHOR_B: [dialogue - speaking as the author of ${titleB}]

Make them engage deeply with each other's ideas. They should quote their own works, challenge assumptions, find common ground, and push back on disagreements. Make it feel like a real intellectual conversation.`;
  } else if (mode === 'dialogue') {
    system = `You are creating an engaging podcast dialogue between HOST and GUEST. They discuss both documents with enthusiasm, asking probing questions, offering insights, and building on each other's points.`;
    formatGuidance = `Format as:
HOST: [dialogue]
GUEST: [dialogue]

Make it conversational with natural back-and-forth. The hosts should reference specific content from both documents.`;
  } else {
    system = `You are a professional podcast narrator delivering an engaging, in-depth analysis of both documents. Your tone is authoritative yet conversational, making complex ideas accessible.`;
    formatGuidance = `Format as natural spoken prose. Use rhetorical questions, transitions, and engaging storytelling techniques. Reference specific content from both documents throughout.`;
  }

  const prompt = `
You are creating Segment ${segmentIndex + 1} of ${totalSegments} in a comprehensive two-document podcast.

SEGMENT TITLE: ${segment.title}

THEMES FROM ${titleA}:
${segment.themesFromA.map((t, i) => `${i + 1}. ${t}`).join('\n')}

THEMES FROM ${titleB}:
${segment.themesFromB.map((t, i) => `${i + 1}. ${t}`).join('\n')}

DISCUSSION POINTS TO COVER:
${segment.discussionPoints.map((p, i) => `${i + 1}. ${p}`).join('\n')}

SOURCE DOCUMENT A (${titleA}):
${documentA}

SOURCE DOCUMENT B (${titleB}):
${documentB}

SPECIAL INSTRUCTIONS: ${instructions}

${formatGuidance}

REQUIREMENTS:
1. Write AT LEAST 800-1000 words for this segment
2. Cover EVERY theme and discussion point thoroughly
3. Reference specific content, quotes, and examples from BOTH documents
4. Create engaging back-and-forth that draws from both sources
5. Make it feel like a real, substantive intellectual discussion
6. Do NOT rush or abbreviate - develop each point fully
7. Natural transitions between topics

Write this segment now. Be thorough, detailed, and engaging.
`;

  const result = await chat(system, prompt, { temperature: 0.8, max_tokens: 8000 });

  return result.trim();
}

export async function generateTwoDocumentPodcast(
  documentA: string,
  documentB: string,
  titleA: string = "Document A",
  titleB: string = "Document B",
  mode: 'single' | 'dialogue' | 'author-dialogue' = 'dialogue',
  customInstructions: string = ""
): Promise<string> {
  console.log(`🎙️ Starting deep two-document podcast: ${titleA} + ${titleB}, Mode: ${mode}`);

  const [outlineA, outlineB] = await Promise.all([
    generateStrictOutline(documentA),
    generateStrictOutline(documentB)
  ]);

  console.log(`📋 Generated outlines for both documents`);

  const instructions = customInstructions.trim() || defaultInstructions;

  const podcastOutline = await generateCrossDocumentPodcastOutline(outlineA, outlineB, titleA, titleB, mode);
  console.log(`🎧 Created podcast outline with ${podcastOutline.length} segments`);

  const segments: string[] = [];

  for (let i = 0; i < podcastOutline.length; i++) {
    const segment = podcastOutline[i];
    console.log(`✍️ Generating segment ${i + 1}/${podcastOutline.length}: ${segment.title}`);

    const dialogue = await generateSegmentDialogue(
      segment,
      documentA,
      documentB,
      titleA,
      titleB,
      i,
      podcastOutline.length,
      mode,
      instructions
    );

    segments.push(`--- SEGMENT ${i + 1}: ${segment.title} ---\n\n${dialogue}`);
  }

  const fullPodcast = segments.join('\n\n');
  console.log(`✅ Two-document podcast complete - Total length: ${fullPodcast.length} characters`);

  return fullPodcast;
}
