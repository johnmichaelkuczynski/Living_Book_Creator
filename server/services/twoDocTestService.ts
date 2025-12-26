import { generateStrictOutline } from "./strictOutlineService";
import { chat } from "./openai";

export interface TestQuestion {
  id: number;
  type: 'multiple_choice' | 'short_answer' | 'comparison' | 'synthesis';
  question: string;
  options?: string[];
  correct_answer: string;
  explanation: string;
  category: string;
  documentFocus: 'A' | 'B' | 'Both';
}

export interface TwoDocTestData {
  questions: TestQuestion[];
  metadata: {
    titleA: string;
    titleB: string;
    totalQuestions: number;
    categoryCounts: Record<string, number>;
  };
}

const QUESTION_CATEGORIES = [
  {
    name: "Document A Comprehension",
    focus: "A" as const,
    description: "Questions testing understanding of Document A's main ideas, arguments, and evidence"
  },
  {
    name: "Document B Comprehension", 
    focus: "B" as const,
    description: "Questions testing understanding of Document B's main ideas, arguments, and evidence"
  },
  {
    name: "Comparative Analysis",
    focus: "Both" as const,
    description: "Questions requiring comparison of perspectives, methodologies, or conclusions between documents"
  },
  {
    name: "Critical Evaluation",
    focus: "Both" as const,
    description: "Questions assessing strengths, weaknesses, and validity of arguments in both texts"
  },
  {
    name: "Synthesis & Integration",
    focus: "Both" as const,
    description: "Questions requiring synthesis of ideas from both documents into new understanding"
  },
  {
    name: "Application & Implications",
    focus: "Both" as const,
    description: "Questions about real-world applications and implications of combined insights"
  }
];

const getDifficultyInstruction = (level: number): string => {
  switch (level) {
    case 1:
    case 2: return "Create BASIC questions for beginners. Use simple language, ask about obvious facts directly stated in the texts.";
    case 3:
    case 4: return "Create ELEMENTARY to INTERMEDIATE level questions testing basic understanding and simple applications.";
    case 5: return "Create STANDARD level questions testing comprehension, analysis, and application of key concepts.";
    case 6:
    case 7: return "Create ADVANCED level questions requiring deeper analysis, synthesis, and critical thinking.";
    case 8:
    case 9: return "Create GRADUATE level questions demanding sophisticated analysis and synthesis of advanced concepts.";
    case 10: return "Create EXPERT-LEVEL questions challenging PhD scholars. Require deep theoretical understanding and critical evaluation.";
    default: return "Create STANDARD level questions testing comprehension, analysis, and application of key concepts.";
  }
};

async function generateCategoryQuestions(
  category: typeof QUESTION_CATEGORIES[0],
  outlineA: any,
  outlineB: any,
  textA: string,
  textB: string,
  titleA: string,
  titleB: string,
  difficulty: number,
  startId: number
): Promise<TestQuestion[]> {
  const questionCount = category.focus === 'Both' ? 6 : 4;
  const mcCount = Math.ceil(questionCount * 0.6);
  const saCount = questionCount - mcCount;

  const system = `You are an expert academic test creator specializing in comparative document analysis. Generate exactly ${questionCount} rigorous questions for the category "${category.name}". Return valid JSON only.`;

  const prompt = `
DOCUMENT A: "${titleA}"
Outline: ${JSON.stringify(outlineA)}

Full Text A:
${textA.slice(0, 15000)}

---

DOCUMENT B: "${titleB}"
Outline: ${JSON.stringify(outlineB)}

Full Text B:
${textB.slice(0, 15000)}

---

CATEGORY: ${category.name}
FOCUS: ${category.focus === 'A' ? `Document A ("${titleA}")` : category.focus === 'B' ? `Document B ("${titleB}")` : 'Both documents in comparison'}
DESCRIPTION: ${category.description}

DIFFICULTY LEVEL: ${difficulty}/10 - ${getDifficultyInstruction(difficulty)}

Generate exactly ${questionCount} questions for this category:
- ${mcCount} multiple choice questions (4 options each: A, B, C, D)
- ${saCount} short answer questions

${category.focus === 'Both' ? `
COMPARATIVE QUESTIONS MUST:
- Require understanding of BOTH documents to answer correctly
- Ask about similarities, differences, agreements, contradictions
- Test ability to synthesize perspectives from both texts
- Probe deeper implications of comparing the two works
` : `
SINGLE-DOCUMENT QUESTIONS MUST:
- Focus specifically on ${category.focus === 'A' ? titleA : titleB}
- Test deep comprehension of that document's arguments
- Assess understanding of evidence and reasoning used
- Challenge students to think critically about the text
`}

Return ONLY valid JSON:
{
  "questions": [
    {
      "id": ${startId},
      "type": "multiple_choice",
      "question": "Question text?",
      "options": ["A. Option 1", "B. Option 2", "C. Option 3", "D. Option 4"],
      "correct_answer": "A. Option 1",
      "explanation": "Detailed explanation referencing specific textual evidence",
      "category": "${category.name}",
      "documentFocus": "${category.focus}"
    }
  ]
}
`;

  const result = await chat(system, prompt, { temperature: 0.7, max_tokens: 8000 });

  let cleanResponse = result.trim();
  const jsonMatch = cleanResponse.match(/```json\n?([\s\S]*?)\n?```/);
  if (jsonMatch) {
    cleanResponse = jsonMatch[1];
  }

  cleanResponse = cleanResponse
    .replace(/^\s*[\r\n]+/gm, '')
    .replace(/,\s*}/g, '}')
    .replace(/,\s*]/g, ']')
    .trim();

  if (!cleanResponse.endsWith('}') && !cleanResponse.endsWith(']')) {
    const openBraces = (cleanResponse.match(/{/g) || []).length;
    const closeBraces = (cleanResponse.match(/}/g) || []).length;
    const openBrackets = (cleanResponse.match(/\[/g) || []).length;
    const closeBrackets = (cleanResponse.match(/]/g) || []).length;
    
    for (let i = 0; i < openBrackets - closeBrackets; i++) {
      cleanResponse += ']';
    }
    for (let i = 0; i < openBraces - closeBraces; i++) {
      cleanResponse += '}';
    }
  }

  try {
    const parsed = JSON.parse(cleanResponse);
    const questions = parsed.questions || [];
    if (questions.length > 0) {
      return questions;
    }
    throw new Error('No questions parsed');
  } catch (e) {
    console.error(`Failed to parse questions for ${category.name}, retrying...`, e);
    
    // Retry once with simpler prompt
    try {
      const retryPrompt = `Generate ${questionCount} test questions about these two documents. Return valid JSON only.

Document A: "${titleA}"
Document B: "${titleB}"

Category: ${category.name}

Return JSON format:
{"questions": [{"id": ${startId}, "type": "multiple_choice", "question": "...", "options": ["A. ...", "B. ...", "C. ...", "D. ..."], "correct_answer": "A. ...", "explanation": "...", "category": "${category.name}", "documentFocus": "${category.focus}"}]}`;

      const retryResult = await chat("Generate test questions as JSON", retryPrompt, { temperature: 0.5, max_tokens: 4000 });
      let retryClean = retryResult.trim();
      const retryMatch = retryClean.match(/```json\n?([\s\S]*?)\n?```/);
      if (retryMatch) retryClean = retryMatch[1];
      retryClean = retryClean.replace(/,\s*}/g, '}').replace(/,\s*]/g, ']');
      
      const retryParsed = JSON.parse(retryClean);
      if (retryParsed.questions && retryParsed.questions.length > 0) {
        console.log(`  Retry successful for ${category.name}: ${retryParsed.questions.length} questions`);
        return retryParsed.questions;
      }
    } catch (retryErr) {
      console.error(`  Retry also failed for ${category.name}`);
    }
    
    // Return fallback questions
    const fallbackQuestions: TestQuestion[] = [];
    for (let i = 0; i < questionCount; i++) {
      fallbackQuestions.push({
        id: startId + i,
        type: i < mcCount ? 'multiple_choice' : 'short_answer',
        question: `[${category.name}] Question ${i + 1} about the documents could not be generated. Please describe your understanding of ${category.focus === 'A' ? titleA : category.focus === 'B' ? titleB : 'both documents'}.`,
        options: i < mcCount ? ['A. Response option 1', 'B. Response option 2', 'C. Response option 3', 'D. Response option 4'] : undefined,
        correct_answer: i < mcCount ? 'A. Response option 1' : 'Student provides thoughtful analysis',
        explanation: 'This is a fallback question due to generation issues.',
        category: category.name,
        documentFocus: category.focus
      });
    }
    return fallbackQuestions;
  }
}

export async function generateTwoDocTest(
  textA: string,
  textB: string,
  titleA: string = "Document A",
  titleB: string = "Document B",
  difficulty: number = 5
): Promise<TwoDocTestData> {
  console.log(`📝 Generating comprehensive two-document test...`);
  console.log(`   Document A: "${titleA}" (${textA.length} chars)`);
  console.log(`   Document B: "${titleB}" (${textB.length} chars)`);
  console.log(`   Difficulty: ${difficulty}/10`);

  // Stage 1: Generate outlines for both documents
  console.log("   Stage 1: Generating document outlines...");
  const [outlineA, outlineB] = await Promise.all([
    generateStrictOutline(textA),
    generateStrictOutline(textB)
  ]);

  // Stage 2: Generate questions for each category
  console.log("   Stage 2: Generating questions by category...");
  const allQuestions: TestQuestion[] = [];
  let currentId = 1;

  for (const category of QUESTION_CATEGORIES) {
    console.log(`      Processing: ${category.name}...`);
    const categoryQuestions = await generateCategoryQuestions(
      category,
      outlineA,
      outlineB,
      textA,
      textB,
      titleA,
      titleB,
      difficulty,
      currentId
    );
    
    // Re-number questions sequentially
    categoryQuestions.forEach((q, idx) => {
      q.id = currentId + idx;
    });
    currentId += categoryQuestions.length;
    
    allQuestions.push(...categoryQuestions);
  }

  // Calculate category counts
  const categoryCounts: Record<string, number> = {};
  allQuestions.forEach(q => {
    categoryCounts[q.category] = (categoryCounts[q.category] || 0) + 1;
  });

  console.log(`✅ Two-document test complete: ${allQuestions.length} questions generated`);

  return {
    questions: allQuestions,
    metadata: {
      titleA,
      titleB,
      totalQuestions: allQuestions.length,
      categoryCounts
    }
  };
}

export async function gradeTwoDocTest(
  questions: TestQuestion[],
  userAnswers: Record<number, string>
): Promise<{
  score: number;
  totalQuestions: number;
  feedback: Array<{
    questionId: number;
    isCorrect: boolean;
    userAnswer: string;
    correctAnswer: string;
    explanation: string;
    category: string;
  }>;
  categoryScores: Record<string, { correct: number; total: number }>;
}> {
  const feedback: Array<{
    questionId: number;
    isCorrect: boolean;
    userAnswer: string;
    correctAnswer: string;
    explanation: string;
    category: string;
  }> = [];

  const categoryScores: Record<string, { correct: number; total: number }> = {};
  let totalCorrect = 0;

  for (const question of questions) {
    const userAnswer = userAnswers[question.id] || '';
    let isCorrect = false;

    if (question.type === 'multiple_choice') {
      // For MC, check if answer matches
      const userLetter = userAnswer.trim().charAt(0).toUpperCase();
      const correctLetter = question.correct_answer.trim().charAt(0).toUpperCase();
      isCorrect = userLetter === correctLetter;
    } else {
      // For short answer, use AI to grade
      const gradingPrompt = `Grade this short answer question:

Question: ${question.question}
Expected Answer: ${question.correct_answer}
Student's Answer: ${userAnswer}

Is the student's answer correct or substantially correct? Consider partial credit for answers that demonstrate understanding even if not perfectly worded.

Return JSON only:
{"isCorrect": true/false, "feedback": "Brief feedback on the answer"}`;

      try {
        const gradingResult = await chat(
          "You are a fair academic grader. Return only valid JSON.",
          gradingPrompt,
          { temperature: 0.3, max_tokens: 500 }
        );
        
        let cleanResult = gradingResult.trim();
        const jsonMatch = cleanResult.match(/```json\n?([\s\S]*?)\n?```/);
        if (jsonMatch) cleanResult = jsonMatch[1];
        
        const parsed = JSON.parse(cleanResult);
        isCorrect = parsed.isCorrect;
      } catch (e) {
        // Fallback: simple string comparison
        isCorrect = userAnswer.toLowerCase().includes(question.correct_answer.toLowerCase().slice(0, 20));
      }
    }

    if (isCorrect) totalCorrect++;

    // Track category scores
    if (!categoryScores[question.category]) {
      categoryScores[question.category] = { correct: 0, total: 0 };
    }
    categoryScores[question.category].total++;
    if (isCorrect) categoryScores[question.category].correct++;

    feedback.push({
      questionId: question.id,
      isCorrect,
      userAnswer,
      correctAnswer: question.correct_answer,
      explanation: question.explanation,
      category: question.category
    });
  }

  return {
    score: totalCorrect,
    totalQuestions: questions.length,
    feedback,
    categoryScores
  };
}
