import { generateStrictOutline } from "./strictOutlineService";
import { chat } from "./openai";

interface MindMapNode {
  id: string;
  label: string;
  type: 'central' | 'document' | 'theme' | 'subtheme' | 'connection' | 'insight';
  source?: 'A' | 'B' | 'both';
  parentId?: string;
  children?: string[];
  description?: string;
}

interface MindMapData {
  nodes: MindMapNode[];
  connections: Array<{ from: string; to: string; label: string; type: 'similarity' | 'difference' | 'builds_on' | 'contradicts' | 'synthesizes' }>;
}

async function generateMindMapStructure(
  outlineA: any,
  outlineB: any,
  titleA: string,
  titleB: string
): Promise<MindMapData> {
  const system = "You are an expert at visual knowledge representation. Output valid JSON only.";

  const prompt = `
Create a COMPREHENSIVE mind map structure that visualizes the relationship between these two documents.

DOCUMENT A OUTLINE (${titleA}):
${JSON.stringify(outlineA, null, 2)}

DOCUMENT B OUTLINE (${titleB}):
${JSON.stringify(outlineB, null, 2)}

Generate a mind map with:
- A central node representing the combined topic
- Document nodes for each document
- AT LEAST 6-8 major theme nodes per document
- Subtheme nodes under each theme
- Connection nodes showing relationships between documents
- Insight nodes for synthesized understanding

Output as JSON:
{
  "nodes": [
    {
      "id": "unique_id",
      "label": "Node Label",
      "type": "central|document|theme|subtheme|connection|insight",
      "source": "A|B|both",
      "parentId": "parent_node_id",
      "description": "Brief description of this node's content"
    }
  ],
  "connections": [
    {
      "from": "node_id_1",
      "to": "node_id_2",
      "label": "Relationship description",
      "type": "similarity|difference|builds_on|contradicts|synthesizes"
    }
  ]
}

Be comprehensive. Include ALL major themes and their relationships.
`;

  const result = await chat(system, prompt, { temperature: 0.3, max_tokens: 8000 });

  try {
    const jsonMatch = result.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    return JSON.parse(result);
  } catch {
    return {
      nodes: [
        { id: "central", label: "Combined Analysis", type: "central", description: "Central topic connecting both documents" },
        { id: "doc_a", label: titleA, type: "document", source: "A", parentId: "central" },
        { id: "doc_b", label: titleB, type: "document", source: "B", parentId: "central" }
      ],
      connections: []
    };
  }
}

async function expandMindMapWithDetails(
  baseMap: MindMapData,
  documentA: string,
  documentB: string,
  titleA: string,
  titleB: string
): Promise<string> {
  const system = "You are an expert at creating detailed, visual knowledge maps. Create comprehensive text-based mind map output.";

  const prompt = `
Expand this mind map structure into a detailed, readable format.

BASE STRUCTURE:
${JSON.stringify(baseMap, null, 2)}

DOCUMENT A (${titleA}):
${documentA}

DOCUMENT B (${titleB}):
${documentB}

Create a comprehensive text-based mind map that:

1. CENTRAL CONCEPT
   - Define the overarching topic connecting both documents
   - Explain why these documents are being compared

2. DOCUMENT A BRANCH: ${titleA}
   For each major theme (create at least 6-8):
   - Theme name
   - Key concepts under this theme
   - Specific quotes or ideas
   - Implications

3. DOCUMENT B BRANCH: ${titleB}
   For each major theme (create at least 6-8):
   - Theme name
   - Key concepts under this theme
   - Specific quotes or ideas
   - Implications

4. CROSS-DOCUMENT CONNECTIONS
   Map out relationships between themes:
   - [Theme from A] <--SIMILARITY--> [Theme from B]: explanation
   - [Theme from A] <--DIFFERENCE--> [Theme from B]: explanation
   - [Theme from A] <--BUILDS ON--> [Theme from B]: explanation
   - [Theme from A] <--CONTRADICTS--> [Theme from B]: explanation

5. SYNTHESIS NODES
   Create integrative insights:
   - Combined insight 1: [explanation drawing from both]
   - Combined insight 2: [explanation drawing from both]
   - etc.

6. VISUAL HIERARCHY (use indentation and symbols):
   ◉ Central Node
   ├── 📄 Document A
   │   ├── 🔷 Theme 1
   │   │   ├── ○ Subtheme 1.1
   │   │   └── ○ Subtheme 1.2
   │   └── 🔷 Theme 2
   └── 📄 Document B
       ├── 🔶 Theme 1
       └── 🔶 Theme 2

   ⟷ Connections
   💡 Insights

Write AT LEAST 2000 words creating a comprehensive, visually structured mind map.
`;

  const result = await chat(system, prompt, { temperature: 0.5, max_tokens: 12000 });

  return result.trim();
}

export async function generateTwoDocMindMap(
  documentA: string,
  documentB: string,
  titleA: string = "Document A",
  titleB: string = "Document B"
): Promise<string> {
  console.log(`🗺️ Starting comprehensive mind map generation: ${titleA} + ${titleB}`);

  const [outlineA, outlineB] = await Promise.all([
    generateStrictOutline(documentA),
    generateStrictOutline(documentB)
  ]);

  console.log(`📋 Generated outlines for both documents`);

  const baseStructure = await generateMindMapStructure(outlineA, outlineB, titleA, titleB);
  console.log(`🔍 Created base mind map structure with ${baseStructure.nodes.length} nodes`);

  const expandedMindMap = await expandMindMapWithDetails(baseStructure, documentA, documentB, titleA, titleB);
  console.log(`✅ Mind map complete - Total length: ${expandedMindMap.length} characters`);

  return expandedMindMap;
}
