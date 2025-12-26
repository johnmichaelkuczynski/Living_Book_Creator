import { generateStrictOutline } from "./strictOutlineService";
import { chat } from "./openai";

interface DialogueScene {
  sceneTitle: string;
  themesToDiscuss: string[];
  tensionPoints: string[];
  desiredOutcome: string;
}

async function generateDialogueStructure(
  outlineA: any,
  outlineB: any,
  titleA: string,
  titleB: string
): Promise<DialogueScene[]> {
  const system = "You are a playwright creating an intellectual dialogue. Output valid JSON only.";

  const prompt = `
Create a COMPREHENSIVE dialogue structure for a conversation between the authors/perspectives of these two documents.

DOCUMENT A OUTLINE (${titleA}):
${JSON.stringify(outlineA, null, 2)}

DOCUMENT B OUTLINE (${titleB}):
${JSON.stringify(outlineB, null, 2)}

Generate a dialogue structure with AT LEAST 8 scenes. Each scene should:
1. Focus on specific themes from both documents
2. Include potential points of tension/disagreement
3. Build toward meaningful intellectual exchange

Output as JSON array:
[
  {
    "sceneTitle": "Scene Title",
    "themesToDiscuss": ["theme 1", "theme 2"],
    "tensionPoints": ["where they might disagree", "challenging questions"],
    "desiredOutcome": "what insight should emerge from this scene"
  }
]

Create a dramatic arc: opening pleasantries → establishing positions → finding tensions → deepening debate → moments of insight → synthesis or productive disagreement.
`;

  const result = await chat(system, prompt, { temperature: 0.4, max_tokens: 4000 });

  try {
    const jsonMatch = result.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    return JSON.parse(result);
  } catch {
    return [
      { sceneTitle: "Opening: Introducing Perspectives", themesToDiscuss: ["Core positions"], tensionPoints: ["Initial differences"], desiredOutcome: "Establish each voice" },
      { sceneTitle: "Establishing Stakes", themesToDiscuss: ["Why this matters"], tensionPoints: ["Different priorities"], desiredOutcome: "Clarify what's at stake" },
      { sceneTitle: "First Clash", themesToDiscuss: ["Central disagreements"], tensionPoints: ["Opposing claims"], desiredOutcome: "Surface core conflict" },
      { sceneTitle: "Deepening Understanding", themesToDiscuss: ["Underlying assumptions"], tensionPoints: ["Hidden premises"], desiredOutcome: "Reveal worldviews" },
      { sceneTitle: "Unexpected Common Ground", themesToDiscuss: ["Shared values"], tensionPoints: ["Different expressions"], desiredOutcome: "Find connection" },
      { sceneTitle: "The Hard Questions", themesToDiscuss: ["Difficult implications"], tensionPoints: ["Uncomfortable truths"], desiredOutcome: "Push both positions" },
      { sceneTitle: "Synthesis Attempts", themesToDiscuss: ["Possible reconciliations"], tensionPoints: ["Remaining tensions"], desiredOutcome: "Explore integration" },
      { sceneTitle: "Final Exchange", themesToDiscuss: ["Lasting insights"], tensionPoints: ["Unresolved questions"], desiredOutcome: "Meaningful conclusion" }
    ];
  }
}

async function generateDialogueScene(
  scene: DialogueScene,
  documentA: string,
  documentB: string,
  titleA: string,
  titleB: string,
  sceneIndex: number,
  totalScenes: number
): Promise<string> {
  const system = "You are a brilliant playwright writing an intellectual dialogue. Create authentic, engaging conversation that illuminates both perspectives.";

  const prompt = `
You are writing Scene ${sceneIndex + 1} of ${totalScenes} in a substantial intellectual dialogue.

SCENE TITLE: ${scene.sceneTitle}

THEMES TO DISCUSS:
${scene.themesToDiscuss.map((t, i) => `${i + 1}. ${t}`).join('\n')}

TENSION POINTS TO EXPLORE:
${scene.tensionPoints.map((t, i) => `${i + 1}. ${t}`).join('\n')}

DESIRED OUTCOME: ${scene.desiredOutcome}

SPEAKER A represents the perspective of "${titleA}":
${documentA}

SPEAKER B represents the perspective of "${titleB}":
${documentB}

REQUIREMENTS:
1. Write AT LEAST 15-20 exchanges (back-and-forth turns) for this scene
2. Each speaker should authentically represent their document's perspective
3. Include specific references, quotes, and ideas from both documents
4. Create natural conversational flow with:
   - Questions and follow-ups
   - Moments of agreement and disagreement
   - Clarifications and elaborations
   - Emotional reactions where appropriate
5. Both speakers should be intellectually formidable
6. Build toward the desired outcome for this scene

FORMAT:
SPEAKER A: [dialogue]
SPEAKER B: [dialogue]

Write this scene now. Make it feel like a genuine, substantive intellectual conversation.
`;

  const result = await chat(system, prompt, { temperature: 0.8, max_tokens: 8000 });

  return result.trim();
}

export async function createTwoDocDialogue(
  documentA: string,
  documentB: string,
  titleA: string = "Document A",
  titleB: string = "Document B"
): Promise<string> {
  console.log(`🎭 Starting comprehensive dialogue creation: ${titleA} vs ${titleB}`);

  const [outlineA, outlineB] = await Promise.all([
    generateStrictOutline(documentA),
    generateStrictOutline(documentB)
  ]);

  console.log(`📋 Generated outlines for both documents`);

  const dialogueStructure = await generateDialogueStructure(outlineA, outlineB, titleA, titleB);
  console.log(`🎬 Created dialogue structure with ${dialogueStructure.length} scenes`);

  const scenes: string[] = [];

  for (let i = 0; i < dialogueStructure.length; i++) {
    const scene = dialogueStructure[i];
    console.log(`✍️ Writing scene ${i + 1}/${dialogueStructure.length}: ${scene.sceneTitle}`);

    const dialogue = await generateDialogueScene(
      scene,
      documentA,
      documentB,
      titleA,
      titleB,
      i,
      dialogueStructure.length
    );

    scenes.push(`=== SCENE ${i + 1}: ${scene.sceneTitle} ===\n\n${dialogue}`);
  }

  const fullDialogue = scenes.join('\n\n---\n\n');
  console.log(`✅ Dialogue complete - Total length: ${fullDialogue.length} characters`);

  return fullDialogue;
}
