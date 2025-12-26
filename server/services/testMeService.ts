import { generateStrictOutline } from "./strictOutlineService";
import { chat } from "./openai";

export interface TestQuestion {
  id: number;
  type: 'multiple_choice' | 'short_answer';
  question: string;
  options?: string[];
  correct_answer: string;
  explanation: string;
}

export interface TestData {
  questions: TestQuestion[];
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
}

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

export async function generateTest(text: string, difficulty: number = 5): Promise<TestData> {
  const outline = await generateStrictOutline(text);

  const system = "You are an expert academic test creator. Generate exactly 5 questions: 3 multiple choice and 2 short answer. Return valid JSON only.";

  const prompt = `
Full original text:
${text}

Strict outline for complete coverage:
${JSON.stringify(outline)}

DIFFICULTY LEVEL: ${difficulty}/10 - ${getDifficultyInstruction(difficulty)}

Create exactly 5 questions based on this text:
- Exactly 3 multiple choice questions (with 4 options each, labeled A, B, C, D)
- Exactly 2 short answer questions

Return ONLY valid JSON with this structure:
{
  "questions": [
    {
      "id": 1,
      "type": "multiple_choice",
      "question": "Question text here?",
      "options": ["A. Option 1", "B. Option 2", "C. Option 3", "D. Option 4"],
      "correct_answer": "A. Option 1",
      "explanation": "Brief explanation"
    },
    {
      "id": 4,
      "type": "short_answer",
      "question": "Question text here?",
      "correct_answer": "Expected answer here",
      "explanation": "Brief explanation"
    }
  ]
}

No additional text, only JSON.
`;

  const result = await chat(system, prompt, { temperature: 0.6, max_tokens: 8000 });

  // Parse and validate JSON response
  let cleanResponse = result.trim();
  
  // Remove markdown code blocks if present
  const jsonMatch = cleanResponse.match(/```json\n?([\s\S]*?)\n?```/);
  if (jsonMatch) {
    cleanResponse = jsonMatch[1];
  }
  
  // Fix common JSON issues
  cleanResponse = cleanResponse
    .replace(/^\s*[\r\n]+/gm, '')
    .replace(/,\s*}/g, '}')
    .replace(/,\s*]/g, ']')
    .trim();
    
  // Close truncated JSON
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
  
  const testData = JSON.parse(cleanResponse) as TestData;
  
  if (!testData.questions || !Array.isArray(testData.questions) || testData.questions.length !== 5) {
    throw new Error('Invalid test structure - must have exactly 5 questions');
  }
  
  return testData;
}

export async function gradeTest(
  questions: TestQuestion[],
  userAnswers: Record<number, string>,
  originalText: string
): Promise<GradingResult> {
  const system = "You are an expert academic grader. Grade answers fairly and provide constructive feedback. Return valid JSON only.";

  const prompt = `
Original text:
${originalText}

Questions and User Answers:
${questions.map((q, i) => {
  const userAnswer = userAnswers[q.id] || 'No answer provided';
  return `
Question ${i + 1} (${q.type}): ${q.question}
${q.type === 'multiple_choice' ? `Options: ${q.options?.join(', ')}` : ''}
Correct Answer: ${q.correct_answer}
User Answer: ${userAnswer}
`;
}).join('\n')}

Grade each answer. Return ONLY valid JSON:
{
  "score": number,
  "totalQuestions": ${questions.length},
  "feedback": [
    {
      "questionId": 1,
      "isCorrect": true/false,
      "userAnswer": "user's answer",
      "correctAnswer": "correct answer",
      "explanation": "detailed explanation"
    }
  ]
}

No additional text, only JSON.
`;

  const result = await chat(system, prompt, { temperature: 0.3, max_tokens: 4000 });

  // Parse JSON response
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
  
  return JSON.parse(cleanResponse) as GradingResult;
}
