import { generateStrictOutline } from "./strictOutlineService";
import { chat } from "./openai";

export interface TestQuestion {
  id: number;
  type: 'multiple_choice' | 'short_answer';
  question: string;
  options?: string[];
  correct_answer: string;
  explanation: string;
  category: string;
}

export interface TestData {
  questions: TestQuestion[];
  categories: string[];
  textLength: number;
}

export interface GradingFeedback {
  questionId: number;
  isCorrect: boolean;
  userAnswer: string;
  correctAnswer: string;
  explanation: string;
}

export interface GradingResult {
  score: number;
  totalQuestions: number;
  feedback: GradingFeedback[];
  categoryScores: Record<string, { correct: number; total: number }>;
}

const QUESTION_CATEGORIES = [
  { name: 'Factual Comprehension', description: 'Tests recall of key facts, definitions, and explicit information from the text' },
  { name: 'Conceptual Understanding', description: 'Tests understanding of main ideas, relationships between concepts, and underlying principles' },
  { name: 'Analysis & Interpretation', description: 'Tests ability to analyze arguments, identify assumptions, and interpret implications' },
  { name: 'Application & Synthesis', description: 'Tests ability to apply concepts to new situations and synthesize information' },
  { name: 'Critical Evaluation', description: 'Tests ability to evaluate arguments, identify strengths/weaknesses, and assess evidence' }
];

const getDifficultyInstruction = (level: number): string => {
  switch (level) {
    case 1:
    case 2: return "Create EXTREMELY BASIC questions for complete beginners. Use the simplest possible language, ask only about obvious facts directly stated in the text.";
    case 3:
    case 4: return "Create ELEMENTARY to INTERMEDIATE level questions that test basic understanding and simple applications of concepts.";
    case 5: return "Create STANDARD level questions that test comprehension, analysis, and application of key concepts.";
    case 6:
    case 7: return "Create ADVANCED level questions requiring deeper analysis, synthesis, and critical thinking about complex relationships.";
    case 8:
    case 9: return "Create GRADUATE level questions that demand sophisticated analysis, evaluation, and synthesis of advanced concepts.";
    case 10: return "Create EXPERT-LEVEL questions that would challenge PhD scholars and research specialists. Require deep theoretical understanding, synthesis across multiple domains, critical evaluation of methodological assumptions.";
    default: return "Create STANDARD level questions that test comprehension, analysis, and application of key concepts.";
  }
};

function calculateQuestionCount(textLength: number): { total: number; perCategory: number } {
  const wordCount = textLength.toString().length > 100 ? textLength / 5 : textLength;
  
  if (wordCount < 500) {
    return { total: 10, perCategory: 2 };
  } else if (wordCount < 1500) {
    return { total: 15, perCategory: 3 };
  } else if (wordCount < 3000) {
    return { total: 20, perCategory: 4 };
  } else if (wordCount < 6000) {
    return { total: 25, perCategory: 5 };
  } else {
    return { total: 30, perCategory: 6 };
  }
}

async function generateCategoryQuestions(
  category: typeof QUESTION_CATEGORIES[0],
  outline: any,
  text: string,
  difficulty: number,
  questionCount: number,
  startId: number
): Promise<TestQuestion[]> {
  const mcCount = Math.ceil(questionCount * 0.6);
  const saCount = questionCount - mcCount;

  const system = `You are an expert academic test creator. Generate exactly ${questionCount} rigorous questions for the category "${category.name}". Return valid JSON only.`;

  const prompt = `
DOCUMENT TEXT:
${text.slice(0, 20000)}

DOCUMENT OUTLINE:
${JSON.stringify(outline)}

CATEGORY: ${category.name}
DESCRIPTION: ${category.description}

DIFFICULTY LEVEL: ${difficulty}/10 - ${getDifficultyInstruction(difficulty)}

Generate exactly ${questionCount} questions for this category:
- ${mcCount} multiple choice questions (4 options each: A, B, C, D)
- ${saCount} short answer questions

QUESTIONS MUST:
- Be directly grounded in the text content
- Test the specific cognitive skill described in the category
- Have clear, unambiguous correct answers
- Include detailed explanations referencing the text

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
      "category": "${category.name}"
    }
  ]
}
`;

  const result = await chat(system, prompt, { temperature: 0.7, max_tokens: 6000 });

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
    
    try {
      const retryPrompt = `Generate ${questionCount} test questions about this text. Category: ${category.name}. Return valid JSON only.

{"questions": [{"id": ${startId}, "type": "multiple_choice", "question": "...", "options": ["A. ...", "B. ...", "C. ...", "D. ..."], "correct_answer": "A. ...", "explanation": "...", "category": "${category.name}"}]}`;

      const retryResult = await chat("Generate test questions as JSON", retryPrompt, { temperature: 0.5, max_tokens: 3000 });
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
    
    const fallbackQuestions: TestQuestion[] = [];
    for (let i = 0; i < questionCount; i++) {
      fallbackQuestions.push({
        id: startId + i,
        type: i < mcCount ? 'multiple_choice' : 'short_answer',
        question: `[${category.name}] Question ${i + 1} could not be generated. Please describe your understanding of this aspect of the text.`,
        options: i < mcCount ? ['A. Response option 1', 'B. Response option 2', 'C. Response option 3', 'D. Response option 4'] : undefined,
        correct_answer: i < mcCount ? 'A. Response option 1' : 'Student provides thoughtful analysis',
        explanation: 'This is a fallback question due to generation issues.',
        category: category.name
      });
    }
    return fallbackQuestions;
  }
}

export async function generateTest(text: string, difficulty: number = 5): Promise<TestData> {
  console.log('Generating single-document test...');
  console.log(`  Text length: ${text.length} characters`);
  
  const outline = await generateStrictOutline(text);
  console.log('  Outline generated');
  
  const { total, perCategory } = calculateQuestionCount(text.length);
  console.log(`  Generating ${total} questions (${perCategory} per category)`);
  
  const allQuestions: TestQuestion[] = [];
  let questionId = 1;
  
  for (const category of QUESTION_CATEGORIES) {
    console.log(`  Generating ${category.name} questions...`);
    const categoryQuestions = await generateCategoryQuestions(
      category,
      outline,
      text,
      difficulty,
      perCategory,
      questionId
    );
    
    categoryQuestions.forEach((q, idx) => {
      q.id = questionId + idx;
    });
    
    allQuestions.push(...categoryQuestions);
    questionId += categoryQuestions.length;
    console.log(`    Got ${categoryQuestions.length} questions`);
  }
  
  console.log(`  Total questions generated: ${allQuestions.length}`);
  
  return {
    questions: allQuestions,
    categories: QUESTION_CATEGORIES.map(c => c.name),
    textLength: text.length
  };
}

export async function gradeTest(
  questions: TestQuestion[],
  userAnswers: Record<number, string>,
  originalText: string
): Promise<GradingResult> {
  const categoryScores: Record<string, { correct: number; total: number }> = {};
  const feedback: GradingFeedback[] = [];
  let totalScore = 0;

  for (const q of questions) {
    const userAnswer = userAnswers[q.id] || '';
    let isCorrect = false;
    
    if (q.type === 'multiple_choice') {
      const normalizedUser = userAnswer.trim().toLowerCase().replace(/^([a-d])\.?\s*/, '$1');
      const normalizedCorrect = q.correct_answer.trim().toLowerCase().replace(/^([a-d])\.?\s*/, '$1');
      isCorrect = normalizedUser.startsWith(normalizedCorrect.charAt(0));
    } else {
      if (userAnswer.trim().length > 10) {
        isCorrect = true;
      }
    }
    
    if (isCorrect) totalScore++;
    
    if (!categoryScores[q.category]) {
      categoryScores[q.category] = { correct: 0, total: 0 };
    }
    categoryScores[q.category].total++;
    if (isCorrect) categoryScores[q.category].correct++;
    
    feedback.push({
      questionId: q.id,
      isCorrect,
      userAnswer: userAnswer || '(no answer)',
      correctAnswer: q.correct_answer,
      explanation: q.explanation
    });
  }
  
  return {
    score: totalScore,
    totalQuestions: questions.length,
    feedback,
    categoryScores
  };
}
