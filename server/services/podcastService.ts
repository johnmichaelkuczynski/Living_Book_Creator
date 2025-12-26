import { generateStrictOutline } from "./strictOutlineService";
import { chat } from "./openai";

const defaultSummaryInstructions = "Provide a thorough, comprehensive podcast-style discussion of the text, covering each section in detail with academic tone and natural spoken language.";

function calculatePodcastLength(textLength: number): { exchanges: number; description: string } {
  const charCount = textLength;
  
  if (charCount < 5000) {
    return { exchanges: 20, description: "short (~5 min)" };
  } else if (charCount < 15000) {
    return { exchanges: 35, description: "medium (~10 min)" };
  } else if (charCount < 30000) {
    return { exchanges: 50, description: "long (~15 min)" };
  } else if (charCount < 60000) {
    return { exchanges: 70, description: "extended (~20 min)" };
  } else {
    return { exchanges: 90, description: "comprehensive (~25+ min)" };
  }
}

async function generatePodcastSection(
  outline: any,
  text: string,
  sectionIndex: number,
  totalSections: number,
  mode: 'single' | 'two',
  instructions: string,
  exchangesPerSection: number
): Promise<string> {
  const system = mode === 'single'
    ? "You are a professional podcast narrator delivering an engaging, thorough spoken summary. Use conversational academic tone with natural pacing."
    : "You are creating a natural podcast dialogue between HOST and GUEST. HOST leads with questions and summaries. GUEST provides deep analysis and insights. Natural back-and-forth with genuine reactions, follow-up questions, and thoughtful pauses.";

  const isIntro = sectionIndex === 0;
  const isConclusion = sectionIndex === totalSections - 1;
  
  const prompt = `
FULL DOCUMENT TEXT:
${text.slice(0, 25000)}

DOCUMENT OUTLINE:
${JSON.stringify(outline)}

SECTION: ${sectionIndex + 1} of ${totalSections}
${isIntro ? 'This is the INTRODUCTION - set the stage, introduce the topic engagingly' : ''}
${isConclusion ? 'This is the CONCLUSION - summarize key insights, provide takeaways' : ''}

MODE: ${mode === 'single' ? 'Single narrator' : 'Two-person dialogue (HOST and GUEST)'}

INSTRUCTIONS: ${instructions}

Generate EXACTLY ${exchangesPerSection} ${mode === 'single' ? 'paragraphs of narration' : 'exchanges between HOST and GUEST'} for this section.

${mode === 'two' ? `
FORMAT STRICTLY AS:
HOST: [their line]
GUEST: [their line]
HOST: [their line]
...

Make the conversation feel NATURAL:
- Include reactions like "That's fascinating..." or "I see what you mean..."
- HOST asks probing follow-up questions
- GUEST provides nuanced, detailed explanations
- Reference specific points from the text
- Build on previous points in the conversation
` : `
FORMAT AS:
Narrator: [paragraph 1]
Narrator: [paragraph 2]
...

Make each paragraph substantial (3-5 sentences minimum).
`}

Output ONLY the podcast script, no meta-commentary.
`;

  const result = await chat(system, prompt, { temperature: 0.8, max_tokens: 8000 });
  return result.trim();
}

export async function generatePodcast(text: string, mode: 'single' | 'two' = 'two', userInstructions: string = ""): Promise<string> {
  const instructions = userInstructions.trim() || defaultSummaryInstructions;
  
  console.log(`Generating ${mode} podcast for ${text.length} character document`);
  
  const outline = await generateStrictOutline(text);
  console.log('  Outline generated');
  
  const { exchanges, description } = calculatePodcastLength(text.length);
  console.log(`  Target: ${exchanges} exchanges (${description})`);
  
  const numSections = Math.min(5, Math.max(3, Math.ceil(exchanges / 15)));
  const exchangesPerSection = Math.ceil(exchanges / numSections);
  
  console.log(`  Generating ${numSections} sections with ~${exchangesPerSection} exchanges each`);
  
  const sections: string[] = [];
  
  for (let i = 0; i < numSections; i++) {
    console.log(`  Generating section ${i + 1}/${numSections}...`);
    const section = await generatePodcastSection(
      outline,
      text,
      i,
      numSections,
      mode,
      instructions,
      exchangesPerSection
    );
    sections.push(section);
    console.log(`    Section ${i + 1} complete: ${section.length} chars`);
  }
  
  const fullScript = sections.join('\n\n');
  console.log(`  Total podcast script: ${fullScript.length} characters`);
  
  return fullScript;
}
