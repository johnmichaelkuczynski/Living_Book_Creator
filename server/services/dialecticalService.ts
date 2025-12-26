import { generateStrictOutline } from "./strictOutlineService";
import { chat } from "./openai";

export async function generateDialecticalAnalysis(text: string): Promise<string> {
  const outline = await generateStrictOutline(text);

  const system = "You are a philosophical analyst. Analyze texts by answering structured questions about their philosophical structure. NOT adversarial critique - assume the author is competent. Descriptive, neutral, analytic tone. Answer at least 8 of the questions.";

  const prompt = `
Full original text:
${text}

Strict outline for complete coverage:
${JSON.stringify(outline)}

Answer the applicable questions from each section. If a question cannot be answered: state "The text does not commit itself on this point."

A. MOTIVATION & PROBLEM-PRESSURE
1. What problem is the text trying to resolve? (What makes this text necessary rather than optional?)
2. What default assumption, norm, or background picture is being challenged or revised?
3. Why is that assumption no longer acceptable on the author's view? (What pressure forces the revision?)

B. COMMITMENTS & DEPENDENCE
4. What must already be true for the author's central move to make sense? (Implicit commitments about the world, agents, systems, practices)
5. What does the text treat as non-negotiable or fixed, even while revising other claims?
6. What distinctions or categories are load-bearing? (Which ones do real explanatory or argumentative work?)

C. STRUCTURAL ROLE & MECHANISM
7. Where does the argument do its real work? (Which step, if removed, collapses the text into triviality or repetition?)
8. What kind of move is being made? Choose exactly one: revisionary / deflationary / pluralizing / restrictive / explanatory / diagnostic / reframing / boundary-drawing
9. What is being reclassified, redescribed, or re-standardized by this move?

D. SCOPE, LIMITS, AND RISK
10. What is the intended scope of the claim? (Local, general, universal, domain-specific?)
11. What is the main risk the author is knowingly taking? (Conceptual overreach, loss of precision, indeterminacy, dilution, etc.)
12. What would count as failure for the text on its own terms? (Not external criticism—internal standards)

E. CONSEQUENCES & EXCLUSIONS
13. If the author is right, what stops being sayable, defensible, or intelligible?
14. What practices, explanations, or standards are implicitly downgraded or displaced?
15. What remains unresolved even if the author's move succeeds?

F. READER-FACING PRESSURE
16. What question does the text force the reader to confront? (Even if the text does not answer it)
17. What kind of understanding does the text aim to replace or supersede?
18. What kind of understanding does the text aim to secure instead?

G. SELF-POSITIONING
19. How does the text position itself relative to existing approaches or frameworks? (Extension, correction, rejection, refinement)
20. What does the text explicitly refuse to do? (Claims, methods, ambitions it disavows)

H. THE CONCEPTUAL RUBICON
21. What is the concept that people who understand this text grasp and that people who do not understand this text do not grasp?
22. What is the main barrier separating those who do not understand it from understanding it?
23. What point could the author have stated explicitly that would have made it possible for those who did not understand this text to understand it?

I. PSYCHOGRAPHICS
24. Who would most enjoy this text and why? (Their personality traits, careers, general outlook on life)
25. Who in particular would find this text illuminating and why?
26. Who would least enjoy this text and why? (Their personality traits, careers, general outlook on life)
27. Who in particular would find this text unilluminating, or simply irrelevant to their outlook, and why?

EPISTEMIC PRESUPPOSITION (include when applicable):
Consider: "What kind of knowledge, competence, or recognition must already be in place for the text's central move to work, but which the text itself does not (and cannot) generate?"

Format: Use section headers (A through I) and number each answered question. Skip unanswerable questions, noting "The text does not commit itself on this point" where appropriate.
`;

  const result = await chat(system, prompt, { temperature: 0.6, max_tokens: 16000 });

  return result.trim();
}
