import { generateStrictOutline } from "./strictOutlineService";
import { chat } from "./openai";

interface QuestionCategory {
  category: string;
  themes: string[];
  questionsToGenerate: number;
}

async function generateQuestionCategories(
  outlineA: any,
  outlineB: any,
  titleA: string,
  titleB: string
): Promise<QuestionCategory[]> {
  const system = "You are an expert educator creating comprehensive assessment questions. Output valid JSON only.";

  const prompt = `
Create a COMPREHENSIVE question set outline covering ALL major themes from both documents.

DOCUMENT A OUTLINE (${titleA}):
${JSON.stringify(outlineA, null, 2)}

DOCUMENT B OUTLINE (${titleB}):
${JSON.stringify(outlineB, null, 2)}

Generate question categories that will produce AT LEAST 30-40 questions total. Each category should:
1. Address themes present in one or both documents
2. Enable comparison and synthesis across documents
3. Test different levels of understanding (recall, analysis, evaluation, synthesis)

Output as JSON array:
[
  {
    "category": "Category Name",
    "themes": ["theme 1 from documents", "theme 2"],
    "questionsToGenerate": 5
  }
]

Include categories for: factual recall, conceptual understanding, comparative analysis, critical evaluation, synthesis and application, and open-ended discussion.
`;

  const result = await chat(system, prompt, { temperature: 0.3, max_tokens: 3000 });

  try {
    const jsonMatch = result.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    return JSON.parse(result);
  } catch {
    return [
      { category: "Factual Recall - Document A", themes: ["Key facts and claims from A"], questionsToGenerate: 5 },
      { category: "Factual Recall - Document B", themes: ["Key facts and claims from B"], questionsToGenerate: 5 },
      { category: "Conceptual Understanding", themes: ["Core concepts from both"], questionsToGenerate: 6 },
      { category: "Comparative Analysis", themes: ["Similarities and differences"], questionsToGenerate: 6 },
      { category: "Critical Evaluation", themes: ["Strengths, weaknesses, assumptions"], questionsToGenerate: 6 },
      { category: "Synthesis Questions", themes: ["Combining insights from both"], questionsToGenerate: 6 },
      { category: "Application Questions", themes: ["Real-world applications"], questionsToGenerate: 4 },
      { category: "Discussion Questions", themes: ["Open-ended exploration"], questionsToGenerate: 4 }
    ];
  }
}

async function generateCategoryQuestions(
  category: QuestionCategory,
  documentA: string,
  documentB: string,
  titleA: string,
  titleB: string,
  categoryIndex: number,
  totalCategories: number
): Promise<string> {
  const system = "You are an expert educator creating rigorous, thought-provoking questions. Generate questions with detailed answer keys.";

  const prompt = `
You are generating questions for Category ${categoryIndex + 1} of ${totalCategories}.

CATEGORY: ${category.category}

THEMES TO COVER:
${category.themes.map((t, i) => `${i + 1}. ${t}`).join('\n')}

NUMBER OF QUESTIONS TO GENERATE: ${category.questionsToGenerate}

DOCUMENT A (${titleA}):
${documentA}

DOCUMENT B (${titleB}):
${documentB}

REQUIREMENTS:
1. Generate EXACTLY ${category.questionsToGenerate} questions for this category
2. Each question should reference specific content from the documents
3. Include a mix of:
   - Multiple choice (with 4 options and correct answer indicated)
   - Short answer (with model answer provided)
   - Essay/discussion (with key points to address)
4. Indicate difficulty level (1-10) for each question
5. Provide detailed answer keys with page/section references where applicable
6. Questions should test genuine understanding, not just memorization

FORMAT each question as:

**Question [number]** (Difficulty: X/10, Type: [Multiple Choice/Short Answer/Essay])
[Question text]

[For MC: A) option B) option C) option D) option]

**Answer:** [Correct answer with explanation]
**Key Points:** [What a good answer should include]
**Source:** [Which document(s) and which themes]

---

Generate all ${category.questionsToGenerate} questions now.
`;

  const result = await chat(system, prompt, { temperature: 0.6, max_tokens: 8000 });

  return result.trim();
}

export async function generateTwoDocQuestionSet(
  documentA: string,
  documentB: string,
  titleA: string = "Document A",
  titleB: string = "Document B"
): Promise<string> {
  console.log(`📝 Starting comprehensive question set generation: ${titleA} + ${titleB}`);

  const [outlineA, outlineB] = await Promise.all([
    generateStrictOutline(documentA),
    generateStrictOutline(documentB)
  ]);

  console.log(`📋 Generated outlines for both documents`);

  const questionCategories = await generateQuestionCategories(outlineA, outlineB, titleA, titleB);
  console.log(`🔍 Created ${questionCategories.length} question categories`);

  const categorySections: string[] = [];

  for (let i = 0; i < questionCategories.length; i++) {
    const category = questionCategories[i];
    console.log(`✍️ Generating questions for category ${i + 1}/${questionCategories.length}: ${category.category}`);

    const questions = await generateCategoryQuestions(
      category,
      documentA,
      documentB,
      titleA,
      titleB,
      i,
      questionCategories.length
    );

    categorySections.push(`# ${category.category}\n\n${questions}`);
  }

  const fullQuestionSet = categorySections.join('\n\n===\n\n');
  console.log(`✅ Question set complete - Total length: ${fullQuestionSet.length} characters`);

  return fullQuestionSet;
}
