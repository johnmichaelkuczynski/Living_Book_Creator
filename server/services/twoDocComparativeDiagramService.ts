import { generateStrictOutline } from "./strictOutlineService";
import { chat } from "./openai";

interface DocumentAnalysis {
  title: string;
  domain: string;
  centralThesis: string;
  conflationCriticized: {
    claim: string;
    quote: string;
  };
  distinctionRestored: {
    falseClaim: string;
    trueClaim: string;
    explanation: string;
  };
  whatGetsRedeemed: string;
  keyMechanism: {
    label: string;
    description: string;
    quote: string;
  };
  evaluationSummary: string;
}

interface StructuralParallel {
  element: string;
  documentA: string;
  documentB: string;
}

interface KeyDivergence {
  title: string;
  documentA: { label: string; description: string };
  documentB: { label: string; description: string };
}

export interface ComparativeDiagram {
  titleA: string;
  titleB: string;
  sharedTemplate: {
    description: string;
    steps: string[];
  };
  documentAAnalysis: DocumentAnalysis;
  documentBAnalysis: DocumentAnalysis;
  structuralParallels: StructuralParallel[];
  keyDivergences: KeyDivergence[];
  synthesis: {
    masterPrinciple: string;
    explanation: string;
    applicationA: string;
    applicationB: string;
  };
}

async function extractDocumentAnalysis(
  text: string,
  outline: any,
  title: string,
  otherTitle: string,
  isDocumentA: boolean
): Promise<DocumentAnalysis> {
  const system = "You are an expert at analyzing argumentative structure and extracting the core logical moves of academic texts. Output valid JSON only.";

  const prompt = `
Analyze this document to extract its core argumentative structure.

DOCUMENT TITLE: ${title}
OTHER DOCUMENT FOR COMPARISON: ${otherTitle}

DOCUMENT OUTLINE:
${JSON.stringify(outline, null, 2)}

FULL TEXT:
${text}

Extract the following elements as JSON:
{
  "title": "${title}",
  "domain": "The academic domain or field (e.g., 'Philosophy of Science', 'Psychology of Religion')",
  "centralThesis": "The main argument or thesis in 1-2 sentences",
  "conflationCriticized": {
    "claim": "What false conflation or error does this document criticize?",
    "quote": "A key quote illustrating this criticism (if available, otherwise paraphrase)"
  },
  "distinctionRestored": {
    "falseClaim": "The false claim being refuted",
    "trueClaim": "The correct claim that replaces it",
    "explanation": "Brief explanation of why this distinction matters"
  },
  "whatGetsRedeemed": "What insight or position is salvaged/redeemed once the false claim is corrected?",
  "keyMechanism": {
    "label": "The key explanatory concept (e.g., 'Role of Projection', 'Useful Fictions')",
    "description": "How this mechanism works in the argument",
    "quote": "A supporting quote if available"
  },
  "evaluationSummary": "How does the author evaluate their subject matter? What is endorsed vs criticized?"
}

Be precise and extract directly from the text. Use actual quotes when available.
`;

  const result = await chat(system, prompt, { temperature: 0.3, max_tokens: 2000 });

  try {
    const jsonMatch = result.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    return JSON.parse(result);
  } catch {
    return {
      title,
      domain: "Academic analysis",
      centralThesis: "Could not extract thesis",
      conflationCriticized: { claim: "Analysis pending", quote: "" },
      distinctionRestored: { falseClaim: "", trueClaim: "", explanation: "" },
      whatGetsRedeemed: "Analysis pending",
      keyMechanism: { label: "Key concept", description: "", quote: "" },
      evaluationSummary: "Analysis pending"
    };
  }
}

async function generateSharedTemplate(
  analysisA: DocumentAnalysis,
  analysisB: DocumentAnalysis,
  titleA: string,
  titleB: string
): Promise<{ description: string; steps: string[] }> {
  const system = "You are an expert at identifying common argumentative patterns across different texts. Output valid JSON only.";

  const prompt = `
Given these two document analyses, identify the SHARED ARGUMENTATIVE TEMPLATE - the common logical structure or moves that both documents employ.

DOCUMENT A (${titleA}):
Central Thesis: ${analysisA.centralThesis}
Conflation Criticized: ${analysisA.conflationCriticized.claim}
Distinction Restored: FALSE: ${analysisA.distinctionRestored.falseClaim} → TRUE: ${analysisA.distinctionRestored.trueClaim}
What Gets Redeemed: ${analysisA.whatGetsRedeemed}

DOCUMENT B (${titleB}):
Central Thesis: ${analysisB.centralThesis}
Conflation Criticized: ${analysisB.conflationCriticized.claim}
Distinction Restored: FALSE: ${analysisB.distinctionRestored.falseClaim} → TRUE: ${analysisB.distinctionRestored.trueClaim}
What Gets Redeemed: ${analysisB.whatGetsRedeemed}

Output JSON:
{
  "description": "One sentence describing what both papers do (e.g., 'Both papers execute the same logical maneuver')",
  "steps": [
    "Step 1: What both papers do first",
    "Step 2: What both papers do second",
    "Step 3: What both papers do third",
    "Step 4: What both papers do fourth"
  ]
}

Identify 3-5 abstract steps that capture the shared argumentative pattern. Be specific about the logical structure.
`;

  const result = await chat(system, prompt, { temperature: 0.4, max_tokens: 1000 });

  try {
    const jsonMatch = result.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    return JSON.parse(result);
  } catch {
    return {
      description: "Both documents share a common analytical approach",
      steps: [
        "Step 1: Identify a problematic claim",
        "Step 2: Show why the claim is false",
        "Step 3: Identify a related true claim",
        "Step 4: Demonstrate what insight is preserved"
      ]
    };
  }
}

async function generateStructuralParallels(
  analysisA: DocumentAnalysis,
  analysisB: DocumentAnalysis,
  titleA: string,
  titleB: string
): Promise<StructuralParallel[]> {
  const system = "You are an expert at comparative analysis. Output valid JSON only.";

  const prompt = `
Generate a table of ISOMORPHIC LOGICAL STRUCTURE between these two documents - parallel elements that serve the same function in each argument.

DOCUMENT A (${titleA}):
${JSON.stringify(analysisA, null, 2)}

DOCUMENT B (${titleB}):
${JSON.stringify(analysisB, null, 2)}

Output JSON array with 6-8 structural parallels:
[
  {
    "element": "The structural element name (e.g., 'The False Claim', 'The Hidden Truth', 'Why Conflation Occurs')",
    "documentA": "How this element manifests in Document A",
    "documentB": "How this element manifests in Document B"
  }
]

Include elements like:
- The False Claim
- The Hidden Truth
- Why Conflation Occurs
- The Objective Pole
- The Subjective Pole
- What Usefulness Requires
- The Central Error
- What Gets Preserved
`;

  const result = await chat(system, prompt, { temperature: 0.3, max_tokens: 2000 });

  try {
    const jsonMatch = result.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    return JSON.parse(result);
  } catch {
    return [
      { element: "The False Claim", documentA: "Analysis A", documentB: "Analysis B" },
      { element: "The Hidden Truth", documentA: "Analysis A", documentB: "Analysis B" },
      { element: "Why Conflation Occurs", documentA: "Analysis A", documentB: "Analysis B" },
      { element: "The Central Error", documentA: "Analysis A", documentB: "Analysis B" }
    ];
  }
}

async function generateKeyDivergences(
  analysisA: DocumentAnalysis,
  analysisB: DocumentAnalysis,
  titleA: string,
  titleB: string
): Promise<KeyDivergence[]> {
  const system = "You are an expert at comparative analysis. Output valid JSON only.";

  const prompt = `
Identify KEY DIVERGENCES - the important ways these two documents differ despite their shared structure.

DOCUMENT A (${titleA}):
${JSON.stringify(analysisA, null, 2)}

DOCUMENT B (${titleB}):
${JSON.stringify(analysisB, null, 2)}

Output JSON array with 3-4 key divergences:
[
  {
    "title": "Name of the divergence (e.g., 'Direction of Reduction', 'Status of the Fiction')",
    "documentA": {
      "label": "Brief label for A's approach",
      "description": "1-2 sentence explanation"
    },
    "documentB": {
      "label": "Brief label for B's approach", 
      "description": "1-2 sentence explanation"
    }
  }
]

Focus on substantive differences in:
- Methodology
- Ontological commitments
- Direction of analysis
- What counts as evidence
- Ultimate conclusions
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
      {
        title: "Methodological Approach",
        documentA: { label: "Approach A", description: "Description pending" },
        documentB: { label: "Approach B", description: "Description pending" }
      }
    ];
  }
}

async function generateSynthesis(
  analysisA: DocumentAnalysis,
  analysisB: DocumentAnalysis,
  sharedTemplate: { description: string; steps: string[] },
  titleA: string,
  titleB: string
): Promise<{ masterPrinciple: string; explanation: string; applicationA: string; applicationB: string }> {
  const system = "You are an expert at synthesizing insights from multiple texts. Output valid JSON only.";

  const prompt = `
Generate a SYNTHESIS that captures the master principle underlying both documents.

DOCUMENT A (${titleA}):
Central Thesis: ${analysisA.centralThesis}
Key Distinction: ${analysisA.distinctionRestored.falseClaim} → ${analysisA.distinctionRestored.trueClaim}

DOCUMENT B (${titleB}):
Central Thesis: ${analysisB.centralThesis}
Key Distinction: ${analysisB.distinctionRestored.falseClaim} → ${analysisB.distinctionRestored.trueClaim}

SHARED PATTERN: ${sharedTemplate.description}
${sharedTemplate.steps.join('\n')}

Output JSON:
{
  "masterPrinciple": "A single statement of the methodological principle both papers instantiate (e.g., 'When X appears to be Y, ask: What real distinction is being collapsed?')",
  "explanation": "1-2 sentences explaining this principle",
  "applicationA": "How Document A applies this principle (one sentence)",
  "applicationB": "How Document B applies this principle (one sentence)"
}

The synthesis should capture what both documents teach us about how to analyze claims and distinctions.
`;

  const result = await chat(system, prompt, { temperature: 0.5, max_tokens: 1000 });

  try {
    const jsonMatch = result.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    return JSON.parse(result);
  } catch {
    return {
      masterPrinciple: "Both documents reveal hidden distinctions within apparent identities",
      explanation: "The synthesis of these analyses shows a common analytical method.",
      applicationA: `${titleA} applies this to its domain`,
      applicationB: `${titleB} applies this to its domain`
    };
  }
}

export async function generateComparativeDiagram(
  textA: string,
  textB: string,
  titleA: string,
  titleB: string
): Promise<string> {
  console.log(`Generating comparative diagram for "${titleA}" and "${titleB}"`);

  const [outlineA, outlineB] = await Promise.all([
    generateStrictOutline(textA),
    generateStrictOutline(textB)
  ]);
  console.log('  Outlines generated for both documents');

  const [analysisA, analysisB] = await Promise.all([
    extractDocumentAnalysis(textA, outlineA, titleA, titleB, true),
    extractDocumentAnalysis(textB, outlineB, titleB, titleA, false)
  ]);
  console.log('  Document analyses extracted');

  const sharedTemplate = await generateSharedTemplate(analysisA, analysisB, titleA, titleB);
  console.log('  Shared template identified');

  const [structuralParallels, keyDivergences] = await Promise.all([
    generateStructuralParallels(analysisA, analysisB, titleA, titleB),
    generateKeyDivergences(analysisA, analysisB, titleA, titleB)
  ]);
  console.log('  Structural parallels and divergences analyzed');

  const synthesis = await generateSynthesis(analysisA, analysisB, sharedTemplate, titleA, titleB);
  console.log('  Synthesis generated');

  const diagram: ComparativeDiagram = {
    titleA,
    titleB,
    sharedTemplate,
    documentAAnalysis: analysisA,
    documentBAnalysis: analysisB,
    structuralParallels,
    keyDivergences,
    synthesis
  };

  console.log('  Comparative diagram complete');

  return JSON.stringify(diagram);
}
