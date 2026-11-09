import type { Express } from "express";
import { createServer, type Server } from "http";
import multer from "multer";
import path from "path";
import fs from "fs/promises";
import { createReadStream } from "fs";
import { storage } from "./storage";
import { extractTextFromDocument, processMathNotation } from "./services/documentProcessor";
import { chunkDocument } from "./services/documentChunker";
import * as openaiService from "./services/openai";
import * as anthropicService from "./services/anthropic";
import * as deepseekService from "./services/deepseek";
import * as perplexityService from "./services/perplexity";
import * as grokService from "./services/grok";
import * as veniceService from "./services/venice";
import * as emailService from "./services/email";
import * as azureSpeechService from "./services/azureSpeech";

import { insertDocumentSchema, insertChatMessageSchema, insertComparisonSessionSchema, insertComparisonMessageSchema } from "@shared/schema";
import { generateStrictOutline, generateDetailedStrictOutline, StrictOutline } from "./services/strictOutlineService";
import { generateFullDocument } from "./services/fullDocumentService";
import { rewriteText } from "./services/rewriteService";
import { generatePodcastEpisode, partitionPodcastEpisodes } from "./services/podcastService";
import { generateStudyGuide } from "./services/studyGuideService";
import { generatePositions } from "./services/positionsService";
import { generatePositionsWithQuotes } from "./services/positionsQuotesService";
import { generateDialecticalAnalysis } from "./services/dialecticalService";
import { generateSummaryThesis } from "./services/summaryThesisService";
import { identifyChapters, summarizeChapter } from "./services/chapterService";
import { generateTest, gradeTest } from "./services/testMeService";
import { generateTwoDocTest, gradeTwoDocTest } from "./services/twoDocTestService";
import { synthesizeDocuments } from "./services/synthesizeService";
import { generateTwoDocumentPodcast } from "./services/twoDocumentPodcastService";
import { compareDocuments } from "./services/twoDocCompareService";
import { compareMentalities } from "./services/twoDocMentalitiesService";
import { generateTwoDocQuestionSet } from "./services/twoDocQuestionSetService";
import { createTwoDocDialogue } from "./services/twoDocDialogueService";
import { generateTwoDocMindMap } from "./services/twoDocMindMapService";
import { generateStructuredDiagram } from "./services/structuredDiagramService";
import { generateTractatusTree } from "./services/tractatusTreeService";
import { generateComparativeDiagram } from "./services/twoDocComparativeDiagramService";
import crypto from "crypto";
import { registerBigDocTractatusRoutes, startBigDocTractatusWorker } from "./bigDoc/tractatus";
import { registerSuperFunctionsTractatusRoutes, startSuperFunctionsTractatusWorker } from "./superFunctions/tractatus";

// Helper function to generate secure session token
function generateSessionToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

const MAX_SMALL_PODCAST_EPISODES = 40;
const MAX_SMALL_PODCAST_EPISODE_BYTES = 8 * 1024 * 1024;
const MAX_SMALL_PODCAST_REQUEST_BYTES = 128 * 1024 * 1024;
const MAX_SMALL_PODCAST_SESSION_BYTES = 300 * 1024 * 1024;
const MAX_ACTIVE_SMALL_PODCAST_REQUESTS = 2;
let activeSmallPodcastRequests = 0;
const smallPodcastDownloads = new Map<string, {
  ownerUserId: number;
  filePath: string;
  downloadName: string;
  size: number;
}>();

async function smallPodcastOwnerUserId(req: any): Promise<number> {
  const token = String(req.headers?.authorization || "").replace(/^Bearer\s+/i, "");
  if (!token) throw new Error("A valid anonymous workspace is required");
  const session = await storage.getUserSession(token);
  if (!session) throw new Error("A valid anonymous workspace is required");
  return session.userId;
}

async function saveSmallPodcastAudio(
  ownerUserId: number,
  audioBuffer: Buffer,
  episodeNumber: number,
): Promise<{ filename: string; audioUrl: string }> {
  if (audioBuffer.length > MAX_SMALL_PODCAST_EPISODE_BYTES) {
    throw new Error("Podcast episode audio exceeds the 8 MB limit");
  }
  const sessionBytes = Array.from(smallPodcastDownloads.values())
    .filter(record => record.ownerUserId === ownerUserId)
    .reduce((sum, record) => sum + record.size, 0);
  if (sessionBytes + audioBuffer.length > MAX_SMALL_PODCAST_SESSION_BYTES) {
    throw new Error("This session reached its temporary Podcast audio limit");
  }
  const filename = `podcast-episode-${crypto.randomUUID()}.mp3`;
  const filePath = path.join(process.cwd(), "downloads", filename);
  await fs.writeFile(filePath, audioBuffer);
  smallPodcastDownloads.set(filename, {
    ownerUserId,
    filePath,
    downloadName: `podcast-episode-${episodeNumber}.mp3`,
    size: audioBuffer.length,
  });
  const cleanup = setTimeout(async () => {
    smallPodcastDownloads.delete(filename);
    try { await fs.unlink(filePath); } catch {}
  }, 60 * 60 * 1000);
  cleanup.unref?.();
  return { filename, audioUrl: `/api/download-podcast/${filename}` };
}

// Helper function to clean markup symbols and metadata from AI responses
function removeMarkupSymbols(text: string): string {
  let cleaned = text
    .replace(/\*\*/g, '')     // Remove bold markdown
    .replace(/\*/g, '')       // Remove italic markdown
    .replace(/#{1,6}\s?/g, '') // Remove headers
    .replace(/`{1,3}/g, '')   // Remove code blocks
    .replace(/^\s*[-\*\+]\s+/gm, '') // Remove bullet points
    .replace(/^\s*\d+\.\s+/gm, '')   // Remove numbered lists
    .replace(/\[([^\]]+)\]\([^\)]+\)/g, '$1') // Remove links
    .replace(/^\s*>\s?/gm, '') // Remove blockquotes
    .replace(/\|/g, ' ')      // Remove table separators
    .replace(/---+/g, '')     // Remove horizontal rules
    .replace(/\n{3,}/g, '\n\n') // Reduce multiple newlines
    .trim();

  // Remove common metadata patterns at the end of text
  cleaned = cleaned
    .replace(/\(.*continues.*\)$/gi, '') // Remove continuation notes
    .replace(/\(.*debate.*continues.*\)$/gi, '') // Remove debate continuation notes
    .replace(/\(.*reader.*to.*weigh.*\)$/gi, '') // Remove reader instruction notes
    .replace(/\(.*leaving.*reader.*\)$/gi, '') // Remove reader leaving notes
    .replace(/\(.*end.*of.*rewrite.*\)$/gi, '') // Remove rewrite end notes
    .replace(/\(.*note:.*\)$/gi, '') // Remove general notes
    .replace(/\(.*commentary.*\)$/gi, '') // Remove commentary notes
    .replace(/\(.*analysis.*\)$/gi, '') // Remove analysis notes
    .replace(/\s*\.\s*\)$/g, '.')  // Fix orphaned closing parentheses after periods
    .trim();

  return cleaned;
}

// Configure multer for file uploads
const upload = multer({
  dest: "uploads/",
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB limit for large documents
    fieldSize: 50 * 1024 * 1024, // 50MB field size limit
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'text/plain'
    ];
    
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Unsupported file type. Please upload PDF, DOCX, or TXT files.'));
    }
  }
});

const MAX_REWRITE_REFERENCE_BYTES = 5 * 1024 * 1024;
const MAX_REWRITE_REFERENCE_TEXT_CHARS = 30000;
const MIN_REWRITE_REFERENCE_TEXT_CHARS = 50;
const rewriteReferenceTypes: Record<string, Set<string>> = {
  ".pdf": new Set(["application/pdf"]),
  ".doc": new Set(["application/msword"]),
  ".docx": new Set(["application/vnd.openxmlformats-officedocument.wordprocessingml.document"]),
  ".txt": new Set(["text/plain"]),
};
const rewriteReferenceUpload = multer({
  dest: "uploads/",
  limits: {
    files: 2,
    fileSize: MAX_REWRITE_REFERENCE_BYTES,
    fields: 3,
    fieldSize: 256 * 1024,
  },
  fileFilter: (_req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase();
    const acceptedMimeTypes = rewriteReferenceTypes[extension];
    if (!acceptedMimeTypes?.has(file.mimetype.toLowerCase())) {
      const label = file.fieldname === "contentSource" ? "Content source" : "Style sample";
      cb(new Error(`${label} must be a valid PDF, DOC, DOCX, or TXT file.`));
      return;
    }
    cb(null, true);
  },
});

function plainTextFromExtractedDocument(content: string): string {
  return content
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

async function validateRewriteReferenceContents(file: Express.Multer.File): Promise<void> {
  const buffer = await fs.readFile(file.path);
  const extension = path.extname(file.originalname).toLowerCase();
  const isPdf = buffer.subarray(0, 5).toString("ascii") === "%PDF-";
  const isLegacyDoc = buffer.length >= 8
    && buffer.subarray(0, 8).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]));
  const isZip = buffer.length >= 4
    && buffer[0] === 0x50
    && buffer[1] === 0x4b
    && ((buffer[2] === 0x03 && buffer[3] === 0x04) || (buffer[2] === 0x05 && buffer[3] === 0x06));
  let isText = !buffer.includes(0);
  if (isText && extension === ".txt") {
    try {
      new TextDecoder("utf-8", { fatal: true }).decode(buffer);
    } catch {
      isText = false;
    }
  }

  const valid = (extension === ".pdf" && isPdf)
    || (extension === ".doc" && isLegacyDoc)
    || (extension === ".docx" && isZip)
    || (extension === ".txt" && isText);
  if (!valid) {
    const label = file.fieldname === "contentSource" ? "Content source" : "Style sample";
    throw new Error(`${label} contents do not match its PDF, DOC, DOCX, or TXT file type.`);
  }
}

export function parseRewriteReferences(req: any, res: any, next: (error?: unknown) => void) {
  if (!req.is("multipart/form-data")) {
    next();
    return;
  }
  rewriteReferenceUpload.fields([
    { name: "styleSample", maxCount: 1 },
    { name: "contentSource", maxCount: 1 },
  ])(req, res, (error: unknown) => {
    if (error) {
      const message = error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE"
        ? "Rewrite reference file exceeds the 5 MB limit."
        : error instanceof Error ? error.message : "Rewrite reference upload failed.";
      res.status(400).json({ error: message });
      return;
    }
    next();
  });
}

export async function registerRoutes(app: Express): Promise<Server> {
  registerBigDocTractatusRoutes(app);
  if (process.env.WORKERS_ENABLED !== "false") startBigDocTractatusWorker();
  registerSuperFunctionsTractatusRoutes(app);
  if (process.env.WORKERS_ENABLED !== "false") startSuperFunctionsTractatusWorker();
  
  // Ensure downloads directory exists
  const downloadsDir = path.join(process.cwd(), 'downloads');
  await fs.mkdir(downloadsDir, { recursive: true }).catch(() => {});

  // Diagnostics
  app.post("/api/diagnostics/run", async (req, res) => {
    try {
      const { runFullDiagnostic } = await import("./services/diagnosticsService");
      const proto = (req.headers["x-forwarded-proto"] as string) || req.protocol || "http";
      const host = req.headers["x-forwarded-host"] || req.headers.host;
      const baseUrl = `${proto}://${host}`;
      const report = await runFullDiagnostic(baseUrl);
      res.json(report);
    } catch (err) {
      console.error("Diagnostic run error:", err);
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });
  
  // Create a transparent anonymous workspace so every feature remains available
  // without asking visitors to create an account or provide credentials.
  app.post("/api/session", async (req, res) => {
    try {
      const existingToken = req.headers.authorization?.replace("Bearer ", "");
      if (existingToken) {
        const existingSession = await storage.getUserSession(existingToken);
        const existingUser = existingSession ? await storage.getUser(existingSession.userId) : undefined;
        if (existingSession && existingUser) {
          return res.json({
            user: { id: existingUser.id, username: existingUser.username },
            sessionToken: existingToken,
          });
        }
      }

      const sessionToken = generateSessionToken();
      const visitorId = crypto.randomBytes(12).toString("hex");
      const user = await storage.createUser({
        username: `visitor-${visitorId}`,
        password: generateSessionToken(),
      });
      await storage.createUserSession({
        userId: user.id,
        sessionToken,
        expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
      });
      res.json({
        user: { id: user.id, username: user.username },
        sessionToken,
      });
    } catch (error) {
      console.error("Anonymous session error:", error);
      res.status(500).json({ error: error instanceof Error ? error.message : "Failed to initialize visitor workspace" });
    }
  });

  // Question Set Routes
  
  // Get user's question sets
  app.get("/api/question-sets", async (req, res) => {
    try {
      const sessionToken = req.headers.authorization?.replace('Bearer ', '');
      
      if (!sessionToken) {
        return res.status(401).json({ error: "Visitor workspace unavailable" });
      }
      
      const session = await storage.getUserSession(sessionToken);
      if (!session) {
        return res.status(401).json({ error: "Invalid or expired session" });
      }
      
      const questionSets = await storage.getQuestionSetsByUserId(session.userId);
      res.json(questionSets);
      
    } catch (error) {
      console.error("Get question sets error:", error);
      res.status(500).json({ 
        error: error instanceof Error ? error.message : "Failed to get question sets" 
      });
    }
  });
  
  // Create question set
  app.post("/api/question-sets", async (req, res) => {
    try {
      const sessionToken = req.headers.authorization?.replace('Bearer ', '');
      
      if (!sessionToken) {
        return res.status(401).json({ error: "Visitor workspace unavailable" });
      }
      
      const session = await storage.getUserSession(sessionToken);
      if (!session) {
        return res.status(401).json({ error: "Invalid or expired session" });
      }
      
      const { name, questions, answerLength, depthLevel, sophisticationLevel } = req.body;
      
      if (!name || !questions || !Array.isArray(questions) || questions.length === 0) {
        return res.status(400).json({ error: "Name and questions are required" });
      }
      
      const questionSet = await storage.createQuestionSet({
        userId: session.userId,
        name,
        questions,
        answerLength: answerLength || 'medium',
        depthLevel: depthLevel || 'moderate',
        sophisticationLevel: sophisticationLevel || 'general'
      });
      
      res.json(questionSet);
      
    } catch (error) {
      console.error("Create question set error:", error);
      res.status(500).json({ 
        error: error instanceof Error ? error.message : "Failed to create question set" 
      });
    }
  });
  
  // Update question set
  app.put("/api/question-sets/:id", async (req, res) => {
    try {
      const sessionToken = req.headers.authorization?.replace('Bearer ', '');
      
      if (!sessionToken) {
        return res.status(401).json({ error: "Visitor workspace unavailable" });
      }
      
      const session = await storage.getUserSession(sessionToken);
      if (!session) {
        return res.status(401).json({ error: "Invalid or expired session" });
      }
      
      const setId = parseInt(req.params.id);
      const existingSet = await storage.getQuestionSet(setId);
      
      if (!existingSet) {
        return res.status(404).json({ error: "Question set not found" });
      }
      
      if (existingSet.userId !== session.userId) {
        return res.status(403).json({ error: "Access denied" });
      }
      
      const { name, questions, answerLength, depthLevel, sophisticationLevel } = req.body;
      
      const updatedSet = await storage.updateQuestionSet(setId, {
        name: name || existingSet.name,
        questions: questions || existingSet.questions,
        answerLength: answerLength || existingSet.answerLength,
        depthLevel: depthLevel || existingSet.depthLevel,
        sophisticationLevel: sophisticationLevel || existingSet.sophisticationLevel
      });
      
      res.json(updatedSet);
      
    } catch (error) {
      console.error("Update question set error:", error);
      res.status(500).json({ 
        error: error instanceof Error ? error.message : "Failed to update question set" 
      });
    }
  });
  
  // Delete question set
  app.delete("/api/question-sets/:id", async (req, res) => {
    try {
      const sessionToken = req.headers.authorization?.replace('Bearer ', '');
      
      if (!sessionToken) {
        return res.status(401).json({ error: "Visitor workspace unavailable" });
      }
      
      const session = await storage.getUserSession(sessionToken);
      if (!session) {
        return res.status(401).json({ error: "Invalid or expired session" });
      }
      
      const setId = parseInt(req.params.id);
      const existingSet = await storage.getQuestionSet(setId);
      
      if (!existingSet) {
        return res.status(404).json({ error: "Question set not found" });
      }
      
      if (existingSet.userId !== session.userId) {
        return res.status(403).json({ error: "Access denied" });
      }
      
      await storage.deleteQuestionSet(setId);
      res.json({ success: true });
      
    } catch (error) {
      console.error("Delete question set error:", error);
      res.status(500).json({ 
        error: error instanceof Error ? error.message : "Failed to delete question set" 
      });
    }
  });
  
  // Generate answers for question set
  app.post("/api/question-sets/generate", async (req, res) => {
    try {
      const { questions, documentContent, provider, answerLength, depthLevel, sophisticationLevel } = req.body;
      
      if (!questions || !Array.isArray(questions) || questions.length === 0) {
        return res.status(400).json({ error: "Questions are required" });
      }
      
      if (!documentContent) {
        return res.status(400).json({ error: "Document content is required" });
      }
      
      // Build format instructions
      let lengthInstruction = '';
      switch (answerLength) {
        case 'brief': lengthInstruction = 'Provide brief answers of 1-2 sentences.'; break;
        case 'detailed': lengthInstruction = 'Provide detailed, thorough answers with multiple paragraphs.'; break;
        default: lengthInstruction = 'Provide moderate-length answers of 1-2 paragraphs.';
      }
      
      let depthInstruction = '';
      switch (depthLevel) {
        case 'surface': depthInstruction = 'Keep analysis at a surface level, covering main points.'; break;
        case 'deep': depthInstruction = 'Provide deep, thorough analysis exploring nuances and implications.'; break;
        default: depthInstruction = 'Provide balanced analysis with appropriate depth.';
      }
      
      let sophisticationInstruction = '';
      switch (sophisticationLevel) {
        case 'academic': sophisticationInstruction = 'Use academic language and scholarly conventions.'; break;
        case 'expert': sophisticationInstruction = 'Use expert-level language assuming deep subject knowledge.'; break;
        default: sophisticationInstruction = 'Use clear, accessible language for a general audience.';
      }
      
      const formatInstructions = `${lengthInstruction} ${depthInstruction} ${sophisticationInstruction}`;
      
      // Generate answers for all questions
      const answers: { question: string; answer: string }[] = [];
      
      for (const question of questions) {
        const systemPrompt = `You are an expert analyst. Answer the following question about the provided text. ${formatInstructions}`;
        const userPrompt = `Text to analyze:\n\n${documentContent.substring(0, 50000)}\n\nQuestion: ${question}`;
        
        let answer = '';
        
        try {
          switch (provider) {
            case 'anthropic':
              answer = await anthropicService.chat(systemPrompt, userPrompt);
              break;
            case 'deepseek':
              answer = await deepseekService.chat(systemPrompt, userPrompt);
              break;
            case 'perplexity':
              answer = await perplexityService.chat(systemPrompt, userPrompt);
              break;
            case 'grok':
              answer = await grokService.chat(systemPrompt, userPrompt);
              break;
            case 'venice':
              answer = await veniceService.chat(systemPrompt, userPrompt);
              break;
            default:
              answer = await openaiService.chat(systemPrompt, userPrompt);
          }
        } catch (error) {
          console.error(`Error generating answer for question: ${question}`, error);
          answer = 'Failed to generate answer for this question.';
        }
        
        answers.push({ question, answer });
      }
      res.json({ answers });
      
    } catch (error) {
      console.error("Generate question set answers error:", error);
      res.status(500).json({ 
        error: error instanceof Error ? error.message : "Failed to generate answers" 
      });
    }
  });
  
  // Streaming endpoint for question set generation using Server-Sent Events (SSE)
  app.post("/api/question-sets/generate-stream", async (req, res) => {
    const { questions, documentContent, provider, answerLength, depthLevel, sophisticationLevel } = req.body;
    
    // Validate input
    if (!questions || !Array.isArray(questions) || questions.length === 0) {
      return res.status(400).json({ error: "Questions are required" });
    }
    
    if (!documentContent) {
      return res.status(400).json({ error: "Document content is required" });
    }
    
    // Set up SSE headers
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();
    
    // Build format instructions
    let lengthInstruction = '';
    switch (answerLength) {
      case 'brief': lengthInstruction = 'Provide brief answers of 1-2 sentences.'; break;
      case 'detailed': lengthInstruction = 'Provide detailed, thorough answers with multiple paragraphs.'; break;
      default: lengthInstruction = 'Provide moderate-length answers of 1-2 paragraphs.';
    }
    
    let depthInstruction = '';
    switch (depthLevel) {
      case 'surface': depthInstruction = 'Keep analysis at a surface level, covering main points.'; break;
      case 'deep': depthInstruction = 'Provide deep, thorough analysis exploring nuances and implications.'; break;
      default: depthInstruction = 'Provide balanced analysis with appropriate depth.';
    }
    
    let sophisticationInstruction = '';
    switch (sophisticationLevel) {
      case 'academic': sophisticationInstruction = 'Use academic language and scholarly conventions.'; break;
      case 'expert': sophisticationInstruction = 'Use expert-level language assuming deep subject knowledge.'; break;
      default: sophisticationInstruction = 'Use clear, accessible language for a general audience.';
    }
    
    const formatInstructions = `${lengthInstruction} ${depthInstruction} ${sophisticationInstruction}`;
    
    // Send initial event with total question count
    res.write(`data: ${JSON.stringify({ type: 'start', total: questions.length })}\n\n`);
    
    let totalWords = 0;
    
    // Process questions one at a time, streaming each answer
    for (let i = 0; i < questions.length; i++) {
      const question = questions[i];
      
      // Send progress update
      res.write(`data: ${JSON.stringify({ type: 'progress', current: i + 1, total: questions.length, question })}\n\n`);
      
      const systemPrompt = `You are an expert analyst. Answer the following question about the provided text. ${formatInstructions}`;
      const userPrompt = `Text to analyze:\n\n${documentContent.substring(0, 50000)}\n\nQuestion: ${question}`;
      
      let answer = '';
      
      try {
        switch (provider) {
          case 'anthropic':
            answer = await anthropicService.chat(systemPrompt, userPrompt);
            break;
          case 'deepseek':
            answer = await deepseekService.chat(systemPrompt, userPrompt);
            break;
          case 'perplexity':
            answer = await perplexityService.chat(systemPrompt, userPrompt);
            break;
          case 'grok':
            answer = await grokService.chat(systemPrompt, userPrompt);
            break;
          case 'venice':
            answer = await veniceService.chat(systemPrompt, userPrompt);
            break;
          default:
            answer = await openaiService.chat(systemPrompt, userPrompt);
        }
      } catch (error) {
        console.error(`Error generating answer for question: ${question}`, error);
        answer = 'Failed to generate answer for this question.';
      }
      
      totalWords += answer.split(/\s+/).length;
      
      // Send the completed answer
      res.write(`data: ${JSON.stringify({ type: 'answer', index: i, question, answer })}\n\n`);
      
      // Small delay between questions to prevent overwhelming the client
      if (i < questions.length - 1) {
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    }
    // Send completion event
    res.write(`data: ${JSON.stringify({ type: 'complete', totalWords })}\n\n`);
    res.end();
  });
  
  // Create document from text content (AI response conversion)
  app.post("/api/documents/create-from-text", async (req, res) => {
    try {
      const { title, content } = req.body;
      
      if (!title || !content) {
        return res.status(400).json({ error: "Title and content are required" });
      }

      // Process the text content like we do with uploaded documents
      const processedContent = processMathNotation(content);
      
      // Calculate word count
      const totalWords = processedContent.split(/\s+/).filter(word => word.length > 0).length;
      
      // Create document entry
      const documentData = {
        originalName: title,
        filename: `text_input_${Date.now()}.txt`,
        content: processedContent,
        fileType: 'text/plain',
        fileSize: content.length,
        totalWords: totalWords
      };
      
      const validatedDocument = insertDocumentSchema.parse(documentData);
      const document = await storage.createDocument(validatedDocument);
      
      res.json(document);
      
    } catch (error) {
      console.error("Create document error:", error);
      res.status(500).json({ 
        error: error instanceof Error ? error.message : "Failed to create document" 
      });
    }
  });

  // Upload document (main route) - keeping legacy /api/upload for compatibility
  app.post("/api/upload", upload.single('file'), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }

      const { originalname, filename, mimetype, size, path: filePath } = req.file;
      
      // Extract text from the document with detailed error handling
      let extractedText = '';
      try {
        extractedText = await extractTextFromDocument(filePath, mimetype);
        
        // Check if we got meaningful content
        if (!extractedText || extractedText.trim().length < 10) {
          throw new Error('No readable text could be extracted from this document');
        }
        
        console.log('Document processing successful, extracted text length:', extractedText.length);
        
      } catch (extractionError) {
        console.error('Document extraction error:', extractionError);
        
        // For PDFs, provide specific error message
        if (mimetype === 'application/pdf') {
          throw new Error('This PDF file could not be processed. It may be corrupted, password-protected, or use an unsupported format. Please try a different PDF or convert it to Word/text format.');
        }
        
        // For other file types
        throw new Error(`Failed to process ${originalname}: ${extractionError instanceof Error ? extractionError.message : 'Unknown error'}`);
      }
      
      // Process math notation
      extractedText = processMathNotation(extractedText);
      
      // Save document to storage
      const documentData = {
        filename,
        originalName: originalname,
        fileType: mimetype,
        fileSize: size,
        content: extractedText,
        totalWords: extractedText.split(/\s+/).filter(word => word.length > 0).length
      };
      

      const validatedData = insertDocumentSchema.parse(documentData);
      const document = await storage.createDocument(validatedData);
      
      // Create a chat session for this document
      await storage.createChatSession({ documentId: document.id });
      
      // Clean up uploaded file
      await fs.unlink(filePath);
      
      res.json({
        id: document.id,
        originalName: document.originalName,
        fileType: document.fileType,
        fileSize: document.fileSize,
        content: document.content,
        uploadedAt: document.uploadedAt
      });
      
    } catch (error) {
      console.error("Upload error:", error);
      
      // Clean up file if it exists
      if (req.file?.path) {
        try {
          await fs.unlink(req.file.path);
        } catch (unlinkError) {
          console.error("Error cleaning up file:", unlinkError);
        }
      }
      
      res.status(500).json({ 
        error: error instanceof Error ? error.message : "Failed to process document" 
      });
    }
  });



  // Get document by ID
  app.get("/api/documents/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const document = await storage.getDocument(id);
      
      if (!document) {
        return res.status(404).json({ error: "Document not found" });
      }
      
      res.json(document);
    } catch (error) {
      res.status(500).json({ 
        error: error instanceof Error ? error.message : "Failed to get document" 
      });
    }
  });

  // Update document content
  app.put("/api/documents/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const { content } = req.body;
      
      if (!content) {
        return res.status(400).json({ error: "Content is required" });
      }

      const existingDocument = await storage.getDocument(id);
      if (!existingDocument) {
        return res.status(404).json({ error: "Document not found" });
      }

      // Update the document with new content
      const updatedDocument = await storage.updateDocument(id, { content });
      
      res.json(updatedDocument);
    } catch (error) {
      res.status(500).json({ 
        error: error instanceof Error ? error.message : "Failed to update document" 
      });
    }
  });

  // Get all documents
  app.get("/api/documents", async (req, res) => {
    try {
      const documents = await storage.getAllDocuments();
      res.json(documents);
    } catch (error) {
      res.status(500).json({ 
        error: error instanceof Error ? error.message : "Failed to get documents" 
      });
    }
  });

  // Format text using AI
  app.post("/api/format-text", async (req, res) => {
    try {
      const { content, instruction } = req.body;
      
      if (!content || !instruction) {
        return res.status(400).json({ error: "Content and instruction are required" });
      }

      // Use OpenAI to format the text according to instructions
      const { generateChatResponse } = await import('./services/openai');
      
      const formatPrompt = `You are a text formatting assistant. Apply the following formatting instruction to the provided text:

Instruction: "${instruction}"

Original text:
"""
${content}
"""

Return only the formatted text without any explanations or markdown formatting. Preserve the overall structure and meaning while applying the requested formatting changes.`;

      const response = await generateChatResponse(formatPrompt, '', []);
      
      res.json({ formattedContent: response.message });
    } catch (error) {
      console.error("Format text error:", error);
      res.status(500).json({ error: "Failed to format text" });
    }
  });

  // Rewrite text chunk
  app.post("/api/rewrite-chunk", async (req, res) => {
    try {
      const { chunkText, instructions, provider = 'deepseek' } = req.body;
      
      if (!chunkText || !instructions) {
        return res.status(400).json({ error: "Chunk text and instructions are required" });
      }

      const rewritePrompt = `You are tasked with rewriting the following text according to the user's instructions. Follow the instructions precisely while maintaining the original meaning and important information.

User Instructions: ${instructions}

Original Text:
"""
${chunkText}
"""

Please rewrite the text according to the instructions. Return only the rewritten text without any explanations, quotation marks, or markdown formatting.`;

      let response;
      switch (provider) {
        case 'openai':
          response = await import('./services/openai').then(m => m.generateChatResponse(rewritePrompt, '', []));
          break;
        case 'anthropic':
          response = await import('./services/anthropic').then(m => m.generateChatResponse(rewritePrompt, '', []));
          break;
        case 'perplexity':
          response = await import('./services/perplexity').then(m => m.generateChatResponse(rewritePrompt, '', []));
          break;
        case 'grok':
        case 'zhi5':
          response = await import('./services/grok').then(m => m.generateChatResponse(rewritePrompt, '', []));
          break;
        case 'venice':
        case 'zhi6':
          response = await import('./services/venice').then(m => m.generateChatResponse(rewritePrompt, '', []));
          break;
        default:
          response = await import('./services/deepseek').then(m => m.generateChatResponse(rewritePrompt, '', []));
      }
      
      if (response.error) {
        throw new Error(response.error);
      }

      // Clean the response of any markdown formatting
      const cleanedText = removeMarkupSymbols(response.message);
      
      res.json({ rewrittenText: cleanedText });
    } catch (error) {
      console.error("Rewrite chunk error:", error);
      res.status(500).json({ error: "Failed to rewrite chunk" });
    }
  });

  // Export document
  app.post("/api/export-document", async (req, res) => {
    try {
      const { content, format, title } = req.body;
      
      if (!content || !format) {
        return res.status(400).json({ error: "Content and format are required" });
      }

      if (format === 'pdf') {
        // Enhanced PDF export with KaTeX math rendering
        const htmlContent = `
          <!DOCTYPE html>
          <html>
          <head>
            <title>${title || 'AI Response'}</title>
            <meta charset="utf-8">
            <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/katex.min.css">
            <script defer src="https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/katex.min.js"></script>
            <script defer src="https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/contrib/auto-render.min.js"></script>
            <style>
              @page { 
                margin: 1in; 
                size: letter;
              }
              body { 
                font-family: 'Times New Roman', serif; 
                line-height: 1.8; 
                margin: 0; 
                padding: 20px;
                color: #333;
                font-size: 12pt;
              }
              .header { 
                text-align: center; 
                font-size: 18pt; 
                font-weight: bold; 
                margin-bottom: 30px; 
                color: #1a365d;
                border-bottom: 2px solid #e2e8f0;
                padding-bottom: 15px;
              }
              .content { 
                text-align: justify; 
                line-height: 1.8;
                font-size: 11pt;
                word-wrap: break-word;
                hyphens: auto;
              }
              .math { 
                margin: 10px 0; 
              }
              .katex { 
                font-size: 1.1em; 
              }
              h1, h2, h3, h4, h5, h6 {
                color: #2d3748;
                margin-top: 20px;
                margin-bottom: 10px;
              }
              p { 
                margin-bottom: 15px; 
                text-indent: 1.5em;
                text-align: justify;
                line-height: 1.8;
              }
              ul, ol { 
                margin: 10px 0; 
                padding-left: 30px; 
              }
              li { 
                margin-bottom: 5px; 
              }
              .highlight {
                background-color: #fff3cd;
                padding: 2px 4px;
                border-radius: 3px;
              }
            </style>
          </head>
          <body>
            <div class="header">${title || 'AI Response'}</div>
            <div class="content">
              ${content}
            </div>
            <script>
              document.addEventListener("DOMContentLoaded", function() {
                renderMathInElement(document.body, {
                  delimiters: [
                    {left: "$$", right: "$$", display: true},
                    {left: "$", right: "$", display: false},
                    {left: "\\\\(", right: "\\\\)", display: false},
                    {left: "\\\\[", right: "\\\\]", display: true}
                  ],
                  throwOnError: false,
                  errorColor: '#cc0000',
                  strict: false,
                  trust: false,
                  macros: {
                    "\\\\f": "#1f(#2)"
                  }
                });
              });
            </script>
          </body>
          </html>
        `;
        
        res.setHeader('Content-Type', 'text/html');
        res.setHeader('Content-Disposition', `attachment; filename="${title || 'document'}.html"`);
        res.send(htmlContent);
      } else if (format === 'word') {
        // Simple Word document export
        const wordContent = `
          <html xmlns:o="urn:schemas-microsoft-com:office:office" 
                xmlns:w="urn:schemas-microsoft-com:office:word" 
                xmlns="http://www.w3.org/TR/REC-html40">
          <head>
            <meta charset="utf-8">
            <title>${title || 'Document'}</title>
            <!--[if gte mso 9]>
            <xml>
              <w:WordDocument>
                <w:View>Print</w:View>
                <w:WrapTrailSpaces/>
                <w:ValidateAgainstSchemas/>
                <w:SaveIfXMLInvalid>false</w:SaveIfXMLInvalid>
                <w:IgnoreMixedContent>false</w:IgnoreMixedContent>
                <w:AlwaysShowPlaceholderText>false</w:AlwaysShowPlaceholderText>
                <w:DoNotPromoteQF/>
                <w:LidThemeOther>EN-US</w:LidThemeOther>
                <w:LidThemeAsian>X-NONE</w:LidThemeAsian>
                <w:LidThemeComplexScript>X-NONE</w:LidThemeComplexScript>
                <w:Compatibility>
                  <w:BreakWrappedTables/>
                  <w:SnapToGridInCell/>
                  <w:WrapTextWithPunct/>
                  <w:UseAsianBreakRules/>
                  <w:DontGrowAutofit/>
                </w:Compatibility>
                <w:BrowserLevel>MicrosoftInternetExplorer4</w:BrowserLevel>
              </w:WordDocument>
            </xml>
            <![endif]-->
            <style>
              @page { margin: 1in; }
              body { font-family: Arial, sans-serif; line-height: 1.6; }
              .title { text-align: center; font-size: 18pt; font-weight: bold; margin-bottom: 20pt; }
              .content { white-space: pre-wrap; font-size: 12pt; }
            </style>
          </head>
          <body>
            <div class="title">${title || 'Document'}</div>
            <div class="content">${content}</div>
          </body>
          </html>
        `;
        
        res.setHeader('Content-Type', 'application/vnd.ms-word');
        res.setHeader('Content-Disposition', `attachment; filename="${title || 'document'}.doc"`);
        res.send(wordContent);
      } else {
        res.status(400).json({ error: "Unsupported format" });
      }
    } catch (error) {
      console.error("Export document error:", error);
      res.status(500).json({ error: "Failed to export document" });
    }
  });

  // Generate summary + thesis for selected text
  app.post("/api/chapter-map", async (req, res) => {
    try {
      if (typeof req.body?.text !== "string" || !req.body.text.trim()) {
        return res.status(400).json({ error: "Document text is required." });
      }
      res.json(await identifyChapters(req.body.text));
    } catch (error) {
      console.error("Chapter identification failed:", error);
      res.status(500).json({ error: error instanceof Error ? error.message : "Could not identify chapters." });
    }
  });

  app.post("/api/chapter-summary", async (req, res) => {
    try {
      const { text, sourceHash, chapter } = req.body ?? {};
      if (typeof text !== "string" || typeof sourceHash !== "string" || !chapter || typeof chapter !== "object") {
        return res.status(400).json({ error: "Document text and a current chapter selection are required." });
      }
      res.json(await summarizeChapter(text, sourceHash, chapter));
    } catch (error) {
      console.error("Chapter summary failed:", error);
      res.status(500).json({ error: error instanceof Error ? error.message : "Could not summarize the chapter." });
    }
  });

  app.post("/api/summary-thesis", async (req, res) => {
    try {
      const { selectedText } = req.body;
      
      if (!selectedText) {
        return res.status(400).json({ error: "Selected text is required" });
      }

      console.log(`📋 GENERATING SUMMARY+THESIS - Text length: ${selectedText.length} chars`);

      // Use new summaryThesisService - outline-aware generation
      const summaryThesis = await generateSummaryThesis(selectedText);
      console.log(`✅ SUMMARY+THESIS GENERATED - Length: ${summaryThesis.length} chars`);

      res.json({ summaryThesis });
    } catch (error) {
      console.error('❌ SUMMARY+THESIS ERROR:', error);
      res.status(500).json({ error: "Failed to generate summary and thesis" });
    }
  });

  // Generate structured argument diagram
  app.post("/api/generate-structured-diagram", async (req, res) => {
    try {
      const { selectedText } = req.body;
      
      if (!selectedText) {
        return res.status(400).json({ error: "Selected text is required" });
      }

      console.log(`📊 GENERATING STRUCTURED DIAGRAM - Text length: ${selectedText.length} chars`);

      const diagram = await generateStructuredDiagram(selectedText);
      console.log(`✅ STRUCTURED DIAGRAM GENERATED`);

      res.json({ diagram });
    } catch (error) {
      console.error('❌ STRUCTURED DIAGRAM ERROR:', error);
      res.status(500).json({ error: "Failed to generate structured diagram" });
    }
  });

  app.post("/api/generate-tractatus-tree", async (req, res) => {
    try {
      const { selectedText } = req.body;
      if (typeof selectedText !== "string" || selectedText.trim().length < 20) {
        return res.status(400).json({ error: "Document text is required" });
      }
      const tree = await generateTractatusTree(selectedText);
      res.json({ tree });
    } catch (error) {
      console.error("Tractatus Tree generation failed", error);
      res.status(500).json({ error: "Unable to generate the Tractatus Tree. Please try again." });
    }
  });

  // Generate comparative diagram for two documents
  app.post("/api/generate-comparative-diagram", async (req, res) => {
    try {
      const { textA, textB, titleA, titleB } = req.body;
      
      if (!textA || !textB) {
        return res.status(400).json({ error: "Both document texts are required" });
      }

      console.log(`📊 GENERATING COMPARATIVE DIAGRAM - Document A: ${titleA}, Document B: ${titleB}`);

      const diagram = await generateComparativeDiagram(
        textA, 
        textB, 
        titleA || 'Document A', 
        titleB || 'Document B'
      );
      console.log(`✅ COMPARATIVE DIAGRAM GENERATED`);

      res.json({ diagram });
    } catch (error) {
      console.error('❌ COMPARATIVE DIAGRAM ERROR:', error);
      res.status(500).json({ error: "Failed to generate comparative diagram" });
    }
  });

  // Generate position statement (core claims with quotes)
  app.post("/api/position-statement", async (req, res) => {
    try {
      const { selectedText } = req.body;
      
      if (!selectedText) {
        return res.status(400).json({ error: "Selected text is required" });
      }

      console.log(`📋 GENERATING POSITIONS - Text length: ${selectedText.length} chars`);

      // Use new positionsService - outline-aware generation
      const positionStatement = await generatePositions(selectedText);
      console.log(`✅ POSITIONS GENERATED - Length: ${positionStatement.length} chars`);

      res.json({ positionStatement });
    } catch (error) {
      console.error('❌ POSITION STATEMENT ERROR:', error);
      res.status(500).json({ 
        error: error instanceof Error ? error.message : "Failed to generate position statement" 
      });
    }
  });

  // Generate position statement with quotations (core claims with supporting quotes)
  app.post("/api/position-statement-quotes", async (req, res) => {
    try {
      const { selectedText } = req.body;
      
      if (!selectedText) {
        return res.status(400).json({ error: "Selected text is required" });
      }

      console.log(`📋 GENERATING POSITIONS WITH QUOTES - Text length: ${selectedText.length} chars`);

      // Use new positionsQuotesService - outline-aware generation
      const positionStatementQuotes = await generatePositionsWithQuotes(selectedText);
      console.log(`✅ POSITIONS WITH QUOTES GENERATED - Length: ${positionStatementQuotes.length} chars`);

      res.json({ positionStatementQuotes });
    } catch (error) {
      console.error('❌ POSITION STATEMENT WITH QUOTES ERROR:', error);
      res.status(500).json({ 
        error: error instanceof Error ? error.message : "Failed to generate position statement with quotes" 
      });
    }
  });

  // Generate dialectical analysis
  app.post("/api/dialectical-analysis", async (req, res) => {
    try {
      const { selectedText } = req.body;
      
      if (!selectedText) {
        return res.status(400).json({ error: "Selected text is required" });
      }

      console.log(`⚖️ GENERATING DIALECTICAL ANALYSIS - Text length: ${selectedText.length} chars`);

      // Source-backed claim comparison with contextual review.
      const dialecticalAnalysis = await generateDialecticalAnalysis(selectedText);
      console.log(`✅ DIALECTICAL ANALYSIS GENERATED - Length: ${dialecticalAnalysis.length} chars`);

      res.json({ dialecticalAnalysis });
    } catch (error) {
      console.error('❌ DIALECTICAL ANALYSIS ERROR:', error);
      res.status(500).json({ 
        error: error instanceof Error ? error.message : "Failed to generate dialectical analysis" 
      });
    }
  });

  // Generate study guide for selected text
  app.post("/api/study-guide", async (req, res) => {
    try {
      const { selectedText } = req.body;
      
      if (!selectedText) {
        return res.status(400).json({ error: "Selected text is required" });
      }

      console.log(`📚 GENERATING STUDY GUIDE - Text length: ${selectedText.length} chars`);

      // Use new studyGuideService - outline-aware generation
      const studyGuide = await generateStudyGuide(selectedText);
      console.log(`✅ STUDY GUIDE GENERATED - Length: ${studyGuide.length} chars`);

      res.json({ studyGuide });
      
    } catch (error) {
      console.error("Study guide generation error:", error);
      res.status(500).json({ 
        error: error instanceof Error ? error.message : "Failed to generate study guide" 
      });
    }
  });


  // Complete podcast generation endpoint - generates dialogue AND audio in one call
  app.post("/api/generate-podcast", async (req, res) => {
    try {
      let ownerUserId: number;
      try {
        ownerUserId = await smallPodcastOwnerUserId(req);
      } catch {
        return res.status(401).json({ error: "A valid anonymous workspace is required" });
      }
      const { selectedText, type = 'single', prompt, titleA, titleB } = req.body;

      if (!selectedText?.trim()) {
        return res.status(400).json({ error: 'Selected text is required' });
      }

      // Check if this is a two-document podcast (contains DOCUMENT A: and DOCUMENT B: markers)
      const isTwoDocument = Boolean(
        (req.body?.isTwoDocument === true || (titleA && titleB)) &&
        selectedText.includes('DOCUMENT A:') &&
        selectedText.includes('DOCUMENT B:'),
      );

      if (!isTwoDocument) {
        const mode: 'single' | 'two' = type.includes('dialogue') ? 'two' : 'single';
        const inputs = partitionPodcastEpisodes(selectedText);
        if (inputs.length > MAX_SMALL_PODCAST_EPISODES) {
          return res.status(413).json({
            error: `SMALL DOC Podcast Series supports up to ${MAX_SMALL_PODCAST_EPISODES} episodes. Use BIG DOC for a larger source.`,
          });
        }
        if (activeSmallPodcastRequests >= MAX_ACTIVE_SMALL_PODCAST_REQUESTS) {
          return res.status(429).json({ error: "Podcast generation is busy. Please try again shortly." });
        }
        activeSmallPodcastRequests += 1;
        const azureTTSSimple = await import('./services/azureTTSSimple');
        const episodes: Array<{
          index: number;
          wordCount: number;
          script: string;
          audioUrl: string | null;
          filename: string | null;
          audioError?: string;
        }> = [];
        let requestAudioBytes = 0;
        try {
          for (const input of inputs) {
            const script = await generatePodcastEpisode(
              input.text,
              input.index,
              inputs.length,
              mode,
              prompt || '',
            );
            let audioUrl: string | null = null;
            let filename: string | null = null;
            let audioError: string | undefined;
            try {
              const audioBuffer = mode === 'two'
                ? await azureTTSSimple.generateDialogueAudio(script)
                : await azureTTSSimple.generateSimpleAudio(script.replace(/^Narrator:\s*/gim, ''));
              if (requestAudioBytes + audioBuffer.length > MAX_SMALL_PODCAST_REQUEST_BYTES) {
                throw new Error("This Podcast Series reached its temporary audio limit");
              }
              requestAudioBytes += audioBuffer.length;
              const saved = await saveSmallPodcastAudio(ownerUserId, audioBuffer, input.index + 1);
              filename = saved.filename;
              audioUrl = saved.audioUrl;
            } catch (error) {
              audioError = error instanceof Error ? error.message : 'Audio generation failed';
            }
            episodes.push({
              index: input.index,
              wordCount: input.wordCount,
              script,
              audioUrl,
              filename,
              ...(audioError ? { audioError } : {}),
            });
          }
          return res.json({
            episodes,
            totalEpisodes: inputs.length,
            completedEpisodes: episodes.length,
            episodeWordLimit: 2500,
          });
        } finally {
          activeSmallPodcastRequests -= 1;
        }
      }
      
      let dialogue: string;
      
      if (isTwoDocument) {
        // Parse out the two documents
        const docAMatch = selectedText.match(/DOCUMENT A:[^\n]*\n([\s\S]*?)(?=(?:\n[-─]+\n|\nDOCUMENT B:))/);
        const docBMatch = selectedText.match(/DOCUMENT B:[^\n]*\n([\s\S]*?)$/);
        
        const documentA = docAMatch ? docAMatch[1].trim() : '';
        const documentB = docBMatch ? docBMatch[1].trim() : '';
        
        // Determine mode for two-document podcast
        let twoDocMode: 'single' | 'dialogue' | 'author-dialogue' = 'dialogue';
        if (type === 'author-dialogue') {
          twoDocMode = 'author-dialogue';
        } else if (type === 'single' || type === 'normal-single' || type === 'custom-single') {
          twoDocMode = 'single';
        }
        
        console.log(`🎙️ GENERATING TWO-DOCUMENT PODCAST - Mode: ${twoDocMode}, Titles: ${titleA || 'Doc A'} + ${titleB || 'Doc B'}`);
        
        // Use new twoDocumentPodcastService - comprehensive multi-segment generation
        dialogue = await generateTwoDocumentPodcast(
          documentA,
          documentB,
          titleA || 'Document A',
          titleB || 'Document B',
          twoDocMode,
          prompt || ''
        );
      } else {
        throw new Error('Single-document Podcast series routing failed');
      }
      console.log(`✅ PODCAST DIALOGUE GENERATED - Type: ${type}, Length: ${dialogue.length} chars`);

      // Step 2: Generate audio using Azure Speech Services
      console.log(`🎤 GENERATING REAL PODCAST AUDIO - Type: ${type}`);
      
      try {
        const azureTTSSimple = await import('./services/azureTTSSimple');
        console.log('📦 Azure TTS module imported successfully');
        
        const audioBuffer = await azureTTSSimple.generateDialogueAudio(dialogue);
        console.log(`🎵 REAL PODCAST AUDIO GENERATED - Size: ${audioBuffer.length} bytes`);

        // Save to temporary file for download
        const saved = await saveSmallPodcastAudio(ownerUserId, audioBuffer, 1);

        // Return JSON response with download URL
        res.json({
          script: dialogue,
          audioUrl: saved.audioUrl,
          filename: saved.filename
        });
        return; // Important: return here to prevent fallback
        
      } catch (audioError: any) {
        console.error('❌ Audio generation failed:', audioError);
        console.error('❌ Error details:', audioError?.message || 'Unknown error');
        
        // Return JSON with script but indicate audio failed
        res.json({
          script: dialogue,
          audioUrl: null,
          audioError: audioError?.message || 'Audio generation failed'
        });
      }

    } catch (error) {
      console.error('Error generating complete podcast:', error);
      res.status(500).json({ error: 'Failed to generate podcast' });
    }
  });

  // Download podcast file
  app.get("/api/download-podcast/:filename", async (req, res) => {
    try {
      const { filename } = req.params;
      
      // Validate filename to prevent directory traversal
      if (!filename || !filename.match(/^podcast-episode-[0-9a-f-]{36}\.mp3$/i)) {
        return res.status(400).json({ error: "Invalid filename" });
      }
      const record = smallPodcastDownloads.get(filename);
      const ownerUserId = await smallPodcastOwnerUserId(req).catch(() => null);
      if (!record || ownerUserId === null || record.ownerUserId !== ownerUserId) {
        return res.status(404).json({ error: "File not found" });
      }
      
      // Check if file exists
      try {
        await fs.access(record.filePath);
      } catch (err) {
        return res.status(404).json({ error: "File not found" });
      }
      
      // Set headers for download
      res.set({
        'Content-Type': 'audio/mpeg',
        'Content-Disposition': `attachment; filename="${record.downloadName}"`,
        'Cache-Control': 'private, no-store'
      });
      
      // Stream the file
      const fileStream = createReadStream(record.filePath);
      fileStream.pipe(res);
      
      console.log(`📥 File downloaded: ${filename}`);
      
    } catch (error) {
      console.error("Download error:", error);
      res.status(500).json({ error: "Failed to download file" });
    }
  });

  // Generate podcast audio using Azure Speech Services
  app.post("/api/podcast-audio", async (req, res) => {
    try {
      const { dialogue, voiceOptions } = req.body;

      if (!dialogue?.trim()) {
        return res.status(400).json({ error: 'Dialogue text is required' });
      }

      console.log(`🎤 GENERATING PODCAST AUDIO - Length: ${dialogue.length} chars`);

      // Default voice configuration
      const speakerVoices = {
        speaker1: voiceOptions?.speaker1 || 'en-US-DavisNeural',
        speaker2: voiceOptions?.speaker2 || 'en-US-JennyNeural'
      };

      // Generate audio using Azure Speech Services
      const audioBuffer = await azureSpeechService.generatePodcastAudio(dialogue, speakerVoices);
      
      console.log(`✅ PODCAST AUDIO GENERATED - Size: ${audioBuffer.length} bytes`);

      // Set appropriate headers for MP3 audio
      res.set({
        'Content-Type': 'audio/mpeg',
        'Content-Length': audioBuffer.length.toString(),
        'Content-Disposition': 'attachment; filename="podcast.mp3"'
      });

      res.send(audioBuffer);

    } catch (error) {
      console.error('Error generating podcast audio:', error);
      res.status(500).json({ error: 'Failed to generate podcast audio' });
    }
  });



  // Send chat message about selected text
  app.post("/api/chat/selection", async (req, res) => {
    try {
      const { message, selectedText, documentTitle, provider = 'openai', conversationHistory = [] } = req.body;
      
      if (!message || !selectedText) {
        return res.status(400).json({ error: "Message and selectedText are required" });
      }

      // Create context prompt with selected text
      const contextPrompt = `You are analyzing selected text from a document titled "${documentTitle}". Here is the selected text:

"${selectedText}"

User question: ${message}

Please provide a helpful response based on the selected text. Keep your response clear and focused on the specific text selection.`;

      // Select AI service based on provider
      let generateChatResponse;
      switch (provider.toLowerCase()) {
        case 'openai':
          generateChatResponse = openaiService.generateChatResponse;
          break;
        case 'anthropic':
          generateChatResponse = anthropicService.generateChatResponse;
          break;
        case 'perplexity':
          generateChatResponse = perplexityService.generateChatResponse;
          break;
        case 'grok':
        case 'zhi5':
          generateChatResponse = grokService.generateChatResponse;
          break;
        case 'venice':
        case 'zhi6':
          generateChatResponse = veniceService.generateChatResponse;
          break;
        case 'deepseek':
        default:
          generateChatResponse = deepseekService.generateChatResponse;
          break;
      }
      
      // Generate AI response with selected text context
      const aiResponse = await generateChatResponse(
        contextPrompt,
        selectedText, // Pass selected text as document content
        conversationHistory
      );
      
      if (aiResponse.error) {
        return res.status(500).json({ error: aiResponse.error });
      }

      // Clean the response of any markdown formatting
      const cleanedMessage = removeMarkupSymbols(aiResponse.message);
      
      res.json({
        message: cleanedMessage
      });
      
    } catch (error) {
      console.error("Selection chat error:", error);
      res.status(500).json({ 
        error: error instanceof Error ? error.message : "Failed to process selection chat" 
      });
    }
  });

  // Contextual chat with document content passed directly (for side panel chat)
  app.post("/api/chat/contextual", async (req, res) => {
    try {
      const { message, documentContent, documentTitle, conversationHistory = [], provider = 'openai' } = req.body;
      
      if (!message) {
        return res.status(400).json({ error: "Message is required" });
      }
      
      if (!documentContent) {
        return res.status(400).json({ error: "Document content is required" });
      }

      // Build system prompt with document context
      const systemPrompt = `You are a helpful AI assistant analyzing a document titled "${documentTitle || 'Document'}". 

The user will ask questions about this document. Use the document content below to provide accurate, helpful answers.

DOCUMENT CONTENT:
${documentContent.substring(0, 50000)}

${documentContent.length > 50000 ? '[Document truncated due to length...]' : ''}

Remember previous messages in our conversation and maintain continuity. Be concise but thorough in your responses.`;

      // Select AI service based on provider
      let generateChatResponse;
      switch (provider.toLowerCase()) {
        case 'openai':
          generateChatResponse = openaiService.generateChatResponse;
          break;
        case 'anthropic':
          generateChatResponse = anthropicService.generateChatResponse;
          break;
        case 'perplexity':
          generateChatResponse = perplexityService.generateChatResponse;
          break;
        case 'grok':
        case 'zhi5':
          generateChatResponse = grokService.generateChatResponse;
          break;
        case 'venice':
        case 'zhi6':
          generateChatResponse = veniceService.generateChatResponse;
          break;
        case 'deepseek':
        default:
          generateChatResponse = deepseekService.generateChatResponse;
          break;
      }
      
      // Generate AI response with full document context
      const aiResponse = await generateChatResponse(
        message,
        systemPrompt,
        conversationHistory
      );
      
      if (aiResponse.error) {
        return res.status(500).json({ error: aiResponse.error });
      }

      // Clean AI response of markup symbols
      const cleanedResponse = removeMarkupSymbols(aiResponse.message);
      
      res.json({
        response: cleanedResponse,
      });
      
    } catch (error) {
      console.error("Contextual chat error:", error);
      res.status(500).json({ 
        error: error instanceof Error ? error.message : "Failed to process contextual chat" 
      });
    }
  });

  // Send chat message without document
  app.post("/api/chat/message", async (req, res) => {
    try {
      const { message, provider = 'deepseek' } = req.body;
      
      console.log(`🔍 PROVIDER DEBUG - Global Chat: Provider received: "${provider}"`);
      
      if (!message) {
        return res.status(400).json({ error: "Message is required" });
      }

      // Get or create a global chat session (documentId 0 for no document)
      let session = await storage.getChatSessionByDocumentId(0);
      if (!session) {
        session = await storage.createChatSession({ documentId: 0 });
      }

      // Get conversation history
      const messages = await storage.getChatMessages(session.id);
      const conversationHistory = messages.map(msg => ({
        role: msg.role,
        content: msg.content
      }));

      // Save user message
      const userMessageData = {
        sessionId: session.id,
        role: "user",
        content: message
      };
      const validatedUserMessage = insertChatMessageSchema.parse(userMessageData);
      await storage.createChatMessage(validatedUserMessage);

      // Select AI service based on provider
      let generateChatResponse;
      switch (provider.toLowerCase()) {
        case 'openai':
          console.log(`✅ PROVIDER DEBUG - Global Chat Using OpenAI service`);
          generateChatResponse = openaiService.generateChatResponse;
          break;
        case 'anthropic':
          console.log(`✅ PROVIDER DEBUG - Global Chat Using Anthropic service`);
          generateChatResponse = anthropicService.generateChatResponse;
          break;
        case 'perplexity':
          console.log(`✅ PROVIDER DEBUG - Global Chat Using Perplexity service`);
          generateChatResponse = perplexityService.generateChatResponse;
          break;
        case 'grok':
        case 'zhi5':
          console.log(`✅ PROVIDER DEBUG - Global Chat Using Grok (ZHI 5) service`);
          generateChatResponse = grokService.generateChatResponse;
          break;
        case 'venice':
        case 'zhi6':
          console.log(`✅ PROVIDER DEBUG - Global Chat Using Venice (ZHI 6) service`);
          generateChatResponse = veniceService.generateChatResponse;
          break;
        case 'deepseek':
        default:
          console.log(`✅ PROVIDER DEBUG - Global Chat Using DeepSeek service (provider: ${provider})`);
          generateChatResponse = deepseekService.generateChatResponse;
          break;
      }
      
      // Generate AI response without document context
      const aiResponse = await generateChatResponse(
        message,
        "", // No document content
        conversationHistory
      );
      
      if (aiResponse.error) {
        return res.status(500).json({ error: aiResponse.error });
      }

      // Clean AI response of markup symbols
      const cleanedResponse = removeMarkupSymbols(aiResponse.message);
      
      // Save AI response
      const aiMessageData = {
        sessionId: session.id,
        role: "assistant",
        content: cleanedResponse
      };
      const validatedAiMessage = insertChatMessageSchema.parse(aiMessageData);
      const savedAiMessage = await storage.createChatMessage(validatedAiMessage);
      
      res.json({
        id: savedAiMessage.id,
        role: savedAiMessage.role,
        content: savedAiMessage.content,
        timestamp: savedAiMessage.timestamp,
      });
      
    } catch (error) {
      console.error("Chat error:", error);
      res.status(500).json({ 
        error: error instanceof Error ? error.message : "Failed to process chat message" 
      });
    }
  });

  // Send chat message with document
  app.post("/api/chat/:documentId/message", async (req, res) => {
    try {
      const documentId = parseInt(req.params.documentId);
      const { message, provider = 'deepseek', selectedText } = req.body;
    
    console.log('🔍 REQUEST BODY DEBUG:', {
      documentId,
      message: message ? `"${message.substring(0, 50)}..."` : 'null',
      provider,
      selectedText: selectedText ? `"${selectedText.substring(0, 100)}..."` : 'null'
    });
      
      console.log(`🔍 PROVIDER DEBUG - Document Chat: Provider received: "${provider}"`);
      
      if (!message) {
        return res.status(400).json({ error: "Message is required" });
      }

      // Validate document ID
      if (isNaN(documentId) || documentId <= 0) {
        console.error(`❌ Invalid document ID: ${documentId}`);
        return res.status(400).json({ error: "Invalid document ID" });
      }
      
      // Get document
      const document = await storage.getDocument(documentId);
      if (!document) {
        console.error(`❌ Document not found for ID: ${documentId}`);
        return res.status(404).json({ 
          error: "Document not found",
          details: `Document with ID ${documentId} does not exist. Please refresh the page and try uploading your document again.`
        });
      }
      
      // Get or create chat session
      let session = await storage.getChatSessionByDocumentId(documentId);
      if (!session) {
        session = await storage.createChatSession({ documentId });
      }
      
      // Get conversation history
      const messages = await storage.getChatMessages(session.id);
      const conversationHistory = messages.map(msg => ({
        role: msg.role,
        content: msg.content
      }));
      
      // Save user message
      const userMessageData = {
        sessionId: session.id,
        role: "user",
        content: message
      };
      const validatedUserMessage = insertChatMessageSchema.parse(userMessageData);
      await storage.createChatMessage(validatedUserMessage);
      
      // Select AI service based on provider
      let generateChatResponse;
      switch (provider.toLowerCase()) {
        case 'openai':
          console.log(`✅ PROVIDER DEBUG - Document Chat Using OpenAI service`);
          generateChatResponse = openaiService.generateChatResponse;
          break;
        case 'anthropic':
          console.log(`✅ PROVIDER DEBUG - Document Chat Using Anthropic service`);
          generateChatResponse = anthropicService.generateChatResponse;
          break;
        case 'perplexity':
          console.log(`✅ PROVIDER DEBUG - Document Chat Using Perplexity service`);
          generateChatResponse = perplexityService.generateChatResponse;
          break;
        case 'deepseek':
        default:
          console.log(`✅ PROVIDER DEBUG - Document Chat Using DeepSeek service (provider: ${provider})`);
          generateChatResponse = deepseekService.generateChatResponse;
          break;
      }
      
      // Truncate document content if too large to fit in context window
      const maxContentLength = 50000; // Roughly 12,500 tokens at 4 chars per token
      let documentContent = document.content;
      
      if (document.content.length > maxContentLength) {
        // For large documents, take the first portion and add a note
        documentContent = document.content.substring(0, maxContentLength) + 
          `\n\n[Note: Document is ${document.content.length} characters. Only first ${maxContentLength} characters shown. For specific sections, please ask the user to use the chunked document view or ask about specific topics.]`;
      }
      
      // Debug logging for selected text
      console.log('🔍 SELECTED TEXT DEBUG:', selectedText ? `"${selectedText.substring(0, 200)}..."` : 'null');
      
      // Prepare message with selected text context if provided
      let contextualMessage = message;
      let contextualDocumentContent = documentContent;
      
      if (selectedText && selectedText.trim()) {
        console.log('✅ ADDING SELECTED TEXT CONTEXT TO MESSAGE');
        // Replace the document content with ONLY the selected text
        contextualDocumentContent = selectedText;
        contextualMessage = `${message}

CONTEXT: The user has selected a specific passage from their document. Answer their question based ONLY on this selected text below, do not reference the full document:

"${selectedText}"`;
      } else {
        console.log('❌ NO SELECTED TEXT - using regular message');
      console.log('🔍 DOCUMENT DEBUG:', { id: document.id, filename: document.filename, contentLength: document.content?.length || 0 });
      }

      // Generate AI response
      const aiResponse = await generateChatResponse(
        contextualMessage,
        contextualDocumentContent,
        conversationHistory
      );
      
      if (aiResponse.error) {
        return res.status(500).json({ error: aiResponse.error });
      }
      
      // Clean AI response of markup symbols
      const cleanedResponse = removeMarkupSymbols(aiResponse.message);
      
      // Save AI response
      const aiMessageData = {
        sessionId: session.id,
        role: "assistant",
        content: cleanedResponse
      };
      const validatedAiMessage = insertChatMessageSchema.parse(aiMessageData);
      const savedAiMessage = await storage.createChatMessage(validatedAiMessage);
      
      res.json({
        id: savedAiMessage.id,
        role: savedAiMessage.role,
        content: savedAiMessage.content,
        timestamp: savedAiMessage.timestamp,
      });
      
    } catch (error) {
      console.error("Chat error:", error);
      res.status(500).json({ 
        error: error instanceof Error ? error.message : "Failed to process chat message" 
      });
    }
  });

  // Get chat messages for a document
  app.get("/api/chat/:documentId/messages", async (req, res) => {
    try {
      const documentId = parseInt(req.params.documentId);
      
      const session = await storage.getChatSessionByDocumentId(documentId);
      if (!session) {
        return res.json([]);
      }
      
      const messages = await storage.getChatMessages(session.id);
      res.json(messages);
      
    } catch (error) {
      res.status(500).json({ 
        error: error instanceof Error ? error.message : "Failed to get chat messages" 
      });
    }
  });

  // Get global chat messages (no document)
  app.get("/api/chat/messages", async (req, res) => {
    try {
      const session = await storage.getChatSessionByDocumentId(0);
      if (!session) {
        return res.json([]);
      }
      
      const messages = await storage.getChatMessages(session.id);
      res.json(messages);
      
    } catch (error) {
      res.status(500).json({ 
        error: error instanceof Error ? error.message : "Failed to get chat messages" 
      });
    }
  });

  // Rewrite text using AI
  app.post("/api/rewrite", async (req, res) => {
    try {
      const { text, instructions, provider = 'deepseek' } = req.body;
      
      if (!text || !instructions) {
        return res.status(400).json({ error: "Text and instructions are required" });
      }
      
      // Create a prompt for rewriting
      const rewritePrompt = `Please rewrite the following text according to these instructions: ${instructions}

Original text:
${text}

IMPORTANT: Provide ONLY the rewritten text. Do not include any commentary, explanations, metadata, notes, or additional remarks. Do not add phrases like "Here is the rewritten text:" or any conclusion statements. Return only the pure rewritten content.`;

      let aiResponse;
      switch (provider) {
        case 'openai':
          aiResponse = await openaiService.generateChatResponse(rewritePrompt, "", []);
          break;
        case 'anthropic':
          aiResponse = await anthropicService.generateChatResponse(rewritePrompt, "", []);
          break;
        case 'perplexity':
          aiResponse = await perplexityService.generateChatResponse(rewritePrompt, "", []);
          break;
        case 'deepseek':
        default:
          aiResponse = await deepseekService.generateChatResponse(rewritePrompt, "", []);
          break;
      }
      
      if (aiResponse.error) {
        return res.status(500).json({ error: aiResponse.error });
      }

      // Clean up markup symbols from the AI response
      const cleanedText = removeMarkupSymbols(aiResponse.message);
      
      res.json({ 
        rewrittenText: cleanedText,
        provider: provider,
        originalLength: text.length,
        rewrittenLength: cleanedText.length
      });
      
    } catch (error) {
      console.error("Rewrite error:", error);
      res.status(500).json({ 
        error: error instanceof Error ? error.message : "Failed to rewrite text" 
      });
    }
  });

  // Email route using SendGrid
  app.post("/api/email/send", async (req, res) => {
    try {
      const { subject, content, contentType = 'html' } = req.body;
      
      if (!content) {
        return res.status(400).json({ error: "Content is required" });
      }

      await emailService.sendResponseEmail(content);
      
      res.json({ success: true, message: "Email sent successfully" });
      
    } catch (error) {
      console.error("Email error:", error);
      res.status(500).json({ 
        error: error instanceof Error ? error.message : "Failed to send email" 
      });
    }
  });

  // Document chunking API endpoints
  
  // Get chunks for a document
  app.get("/api/documents/:documentId/chunks", async (req, res) => {
    try {
      const documentId = parseInt(req.params.documentId);
      
      // Get document
      const document = await storage.getDocument(documentId);
      if (!document) {
        return res.status(404).json({ error: "Document not found" });
      }
      
      // Generate chunks
      const chunkedDocument = chunkDocument(document.content, 1000);
      
      res.json(chunkedDocument.chunks);
      
    } catch (error) {
      console.error("Document chunking error:", error);
      res.status(500).json({ 
        error: error instanceof Error ? error.message : "Failed to chunk document" 
      });
    }
  });

  // Synthesize chunks from multiple documents
  app.post("/api/documents/synthesize", async (req, res) => {
    try {
      const { 
        chunkPairs, 
        useChatData = false, 
        provider = 'deepseek',
        sessionId,
        documentAId,
        documentBId 
      } = req.body;
      
      if (!chunkPairs || chunkPairs.length === 0) {
        return res.status(400).json({ error: "Chunk pairs are required" });
      }

      // Get documents
      let documentA = null;
      let documentB = null;
      
      if (documentAId) {
        documentA = await storage.getDocument(documentAId);
      }
      
      if (documentBId) {
        documentB = await storage.getDocument(documentBId);
      }

      // Get chat context if requested
      let chatContext = "";
      if (useChatData && sessionId) {
        const messages = await storage.getComparisonMessages(sessionId);
        chatContext = messages.map(msg => `${msg.role}: ${msg.content}`).join('\n\n');
      }

      // Select AI service based on provider
      let generateChatResponse;
      switch (provider.toLowerCase()) {
        case 'openai':
          generateChatResponse = openaiService.generateChatResponse;
          break;
        case 'anthropic':
          generateChatResponse = anthropicService.generateChatResponse;
          break;
        case 'perplexity':
          generateChatResponse = perplexityService.generateChatResponse;
          break;
        case 'grok':
        case 'zhi5':
          generateChatResponse = grokService.generateChatResponse;
          break;
        case 'venice':
        case 'zhi6':
          generateChatResponse = veniceService.generateChatResponse;
          break;
        case 'deepseek':
        default:
          generateChatResponse = deepseekService.generateChatResponse;
          break;
      }

      const synthesizedSections = [];

      // Process each chunk pair
      for (const pair of chunkPairs) {
        const { chunkAIndexes = [], chunkBIndexes = [], instructions } = pair;
        
        // Get chunk content for Document A
        let chunkAContent = "";
        if (documentA && chunkAIndexes.length > 0) {
          const chunkedDocA = chunkDocument(documentA.content, 1000);
          chunkAContent = chunkAIndexes
            .map((index: number) => chunkedDocA.chunks[index]?.content || "")
            .join("\n\n");
        }
        
        // Get chunk content for Document B
        let chunkBContent = "";
        if (documentB && chunkBIndexes.length > 0) {
          const chunkedDocB = chunkDocument(documentB.content, 1000);
          chunkBContent = chunkBIndexes
            .map((index: number) => chunkedDocB.chunks[index]?.content || "")
            .join("\n\n");
        }

        // Create synthesis prompt
        let synthesisPrompt = `You are a professional content synthesizer. Your task is to follow the instructions exactly and return ONLY the synthesized content with no introductory text, explanatory notes, or metadata. Do not include phrases like "Here's a dialogue" or "This synthesizes" or any commentary about what you're doing.

Instructions: ${instructions}

`;
        
        if (chunkAContent && chunkBContent) {
          synthesisPrompt += `Content from Document A:\n${chunkAContent}\n\nContent from Document B:\n${chunkBContent}`;
        } else if (chunkAContent) {
          synthesisPrompt += `Content to process:\n${chunkAContent}`;
        } else if (chunkBContent) {
          synthesisPrompt += `Content to process:\n${chunkBContent}`;
        }

        if (chatContext) {
          synthesisPrompt += `\n\nRelevant conversation context:\n${chatContext}`;
        }

        synthesisPrompt += `\n\nRemember: Return ONLY the synthesized content. No introductions, explanations, or meta-commentary.`;

        // Generate synthesis
        const aiResponse = await generateChatResponse(synthesisPrompt, "", []);
        
        if (aiResponse.error) {
          throw new Error(aiResponse.error);
        }

        // Clean up markup symbols
        const cleanedSynthesis = removeMarkupSymbols(aiResponse.message);
        synthesizedSections.push(cleanedSynthesis);
      }

      // Combine all synthesized sections
      const finalSynthesis = synthesizedSections.join('\n\n---\n\n');
      
      res.json({ 
        synthesizedContent: finalSynthesis,
        sections: synthesizedSections,
        provider: provider,
        usedChatData: useChatData
      });
      
    } catch (error) {
      console.error("Document synthesis error:", error);
      res.status(500).json({ 
        error: error instanceof Error ? error.message : "Failed to synthesize documents" 
      });
    }
  });

  // Comparison API endpoints
  
  // Synthesize two documents into a unified analysis
  app.post("/api/synthesize-documents", async (req, res) => {
    try {
      const { documentA, documentB, titleA = "Document A", titleB = "Document B", customInstructions } = req.body;
      
      if (!documentA || !documentB) {
        return res.status(400).json({ error: "Both documents are required" });
      }

      console.log(`🔗 SYNTHESIZING DOCUMENTS - A: ${titleA}, B: ${titleB}, Custom instructions: ${customInstructions ? 'Yes' : 'No'}`);

      // Use new synthesizeService - outline-aware generation
      const synthesis = await synthesizeDocuments(documentA, documentB, titleA, titleB, customInstructions || '');
      const cleanedSynthesis = removeMarkupSymbols(synthesis);
      
      console.log(`✅ SYNTHESIS COMPLETED - Length: ${cleanedSynthesis.length} chars`);

      res.json({
        synthesis: cleanedSynthesis,
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      console.error("Document synthesis error:", error);
      res.status(500).json({ 
        error: error instanceof Error ? error.message : "Failed to synthesize documents" 
      });
    }
  });

  // Compare & Contrast two documents
  app.post("/api/compare-contrast", async (req, res) => {
    try {
      const { documentA, documentB, titleA = "Document A", titleB = "Document B" } = req.body;
      
      if (!documentA || !documentB) {
        return res.status(400).json({ error: "Both documents are required" });
      }

      console.log(`📊 COMPARE & CONTRAST - ${titleA} vs ${titleB}`);

      const result = await compareDocuments(documentA, documentB, titleA, titleB);
      const cleanedResult = removeMarkupSymbols(result);
      
      console.log(`✅ COMPARISON COMPLETE - Length: ${cleanedResult.length} chars`);

      res.json({ result: cleanedResult, timestamp: new Date().toISOString() });

    } catch (error) {
      console.error("Compare & Contrast error:", error);
      res.status(500).json({ error: error instanceof Error ? error.message : "Failed to compare documents" });
    }
  });

  // Compare Mentalities between two documents
  app.post("/api/compare-mentalities", async (req, res) => {
    try {
      const { documentA, documentB, titleA = "Document A", titleB = "Document B" } = req.body;
      
      if (!documentA || !documentB) {
        return res.status(400).json({ error: "Both documents are required" });
      }

      console.log(`🧠 COMPARE MENTALITIES - ${titleA} vs ${titleB}`);

      const result = await compareMentalities(documentA, documentB, titleA, titleB);
      const cleanedResult = removeMarkupSymbols(result);
      
      console.log(`✅ MENTALITIES ANALYSIS COMPLETE - Length: ${cleanedResult.length} chars`);

      res.json({ result: cleanedResult, timestamp: new Date().toISOString() });

    } catch (error) {
      console.error("Compare Mentalities error:", error);
      res.status(500).json({ error: error instanceof Error ? error.message : "Failed to compare mentalities" });
    }
  });

  // Create Dialogue between two documents
  app.post("/api/create-dialogue", async (req, res) => {
    try {
      const { documentA, documentB, titleA = "Document A", titleB = "Document B" } = req.body;
      
      if (!documentA || !documentB) {
        return res.status(400).json({ error: "Both documents are required" });
      }

      console.log(`🎭 CREATE DIALOGUE - ${titleA} vs ${titleB}`);

      const result = await createTwoDocDialogue(documentA, documentB, titleA, titleB);
      const cleanedResult = removeMarkupSymbols(result);
      
      console.log(`✅ DIALOGUE COMPLETE - Length: ${cleanedResult.length} chars`);

      res.json({ result: cleanedResult, timestamp: new Date().toISOString() });

    } catch (error) {
      console.error("Create Dialogue error:", error);
      res.status(500).json({ error: error instanceof Error ? error.message : "Failed to create dialogue" });
    }
  });

  // Two-Document Question Set
  app.post("/api/two-doc-question-set", async (req, res) => {
    try {
      const { documentA, documentB, titleA = "Document A", titleB = "Document B" } = req.body;
      
      if (!documentA || !documentB) {
        return res.status(400).json({ error: "Both documents are required" });
      }

      console.log(`📝 TWO-DOC QUESTION SET - ${titleA} + ${titleB}`);

      const result = await generateTwoDocQuestionSet(documentA, documentB, titleA, titleB);
      const cleanedResult = removeMarkupSymbols(result);
      
      console.log(`✅ QUESTION SET COMPLETE - Length: ${cleanedResult.length} chars`);

      res.json({ result: cleanedResult, timestamp: new Date().toISOString() });

    } catch (error) {
      console.error("Two-Doc Question Set error:", error);
      res.status(500).json({ error: error instanceof Error ? error.message : "Failed to generate question set" });
    }
  });

  // Two-Document Mind Map
  app.post("/api/two-doc-mind-map", async (req, res) => {
    try {
      const { documentA, documentB, titleA = "Document A", titleB = "Document B" } = req.body;
      
      if (!documentA || !documentB) {
        return res.status(400).json({ error: "Both documents are required" });
      }

      console.log(`🗺️ TWO-DOC MIND MAP - ${titleA} + ${titleB}`);

      const result = await generateTwoDocMindMap(documentA, documentB, titleA, titleB);
      const cleanedResult = removeMarkupSymbols(result);
      
      console.log(`✅ MIND MAP COMPLETE - Length: ${cleanedResult.length} chars`);

      res.json({ result: cleanedResult, timestamp: new Date().toISOString() });

    } catch (error) {
      console.error("Two-Doc Mind Map error:", error);
      res.status(500).json({ error: error instanceof Error ? error.message : "Failed to generate mind map" });
    }
  });

  // Send comparison message
  app.post("/api/compare/message", async (req, res) => {
    try {
      const { message, provider = 'deepseek', documentAId, documentBId, sessionId } = req.body;
      
      if (!message) {
        return res.status(400).json({ error: "Message is required" });
      }

      // Get or create comparison session
      let session;
      if (sessionId) {
        session = await storage.getComparisonSession(sessionId);
        
        // If session exists and documents have changed, update the session
        if (session && (session.documentAId !== documentAId || session.documentBId !== documentBId)) {
          session = await storage.updateComparisonSession(sessionId, {
            documentAId: documentAId || null,
            documentBId: documentBId || null
          });
        }
      }
      
      if (!session) {
        session = await storage.createComparisonSession({ 
          documentAId: documentAId || null, 
          documentBId: documentBId || null 
        });
      }

      // Get documents content if provided
      let documentAContent = "";
      let documentBContent = "";
      
      if (documentAId) {
        const docA = await storage.getDocument(documentAId);
        if (docA) documentAContent = docA.content;
      }
      
      if (documentBId) {
        const docB = await storage.getDocument(documentBId);
        if (docB) documentBContent = docB.content;
      }

      // Get conversation history
      const messages = await storage.getComparisonMessages(session.id);
      const conversationHistory = messages.map(msg => ({
        role: msg.role,
        content: msg.content
      }));

      // Save user message
      const userMessageData = {
        sessionId: session.id,
        role: "user",
        content: message
      };
      const validatedUserMessage = insertComparisonMessageSchema.parse(userMessageData);
      await storage.createComparisonMessage(validatedUserMessage);

      // Select AI service based on provider
      let generateChatResponse;
      switch (provider.toLowerCase()) {
        case 'openai':
          generateChatResponse = openaiService.generateChatResponse;
          break;
        case 'anthropic':
          generateChatResponse = anthropicService.generateChatResponse;
          break;
        case 'perplexity':
          generateChatResponse = perplexityService.generateChatResponse;
          break;
        case 'grok':
        case 'zhi5':
          generateChatResponse = grokService.generateChatResponse;
          break;
        case 'venice':
        case 'zhi6':
          generateChatResponse = veniceService.generateChatResponse;
          break;
        case 'deepseek':
        default:
          generateChatResponse = deepseekService.generateChatResponse;
          break;
      }

      // Truncate document content if too large to fit in context window
      const maxContentLength = 25000; // Roughly 6,250 tokens at 4 chars per token (split between two docs)
      
      let truncatedDocAContent = documentAContent;
      let truncatedDocBContent = documentBContent;
      
      if (documentAContent.length > maxContentLength) {
        truncatedDocAContent = documentAContent.substring(0, maxContentLength) + 
          `\n\n[Note: Document A is ${documentAContent.length} characters. Only first ${maxContentLength} characters shown. For specific sections, please ask about particular topics or use the chunked document view.]`;
      }
      
      if (documentBContent.length > maxContentLength) {
        truncatedDocBContent = documentBContent.substring(0, maxContentLength) + 
          `\n\n[Note: Document B is ${documentBContent.length} characters. Only first ${maxContentLength} characters shown. For specific sections, please ask about particular topics or use the chunked document view.]`;
      }

      // Create context from both documents with truncated content
      let documentContext = "";
      if (truncatedDocAContent && truncatedDocBContent) {
        documentContext = `Document A:\n${truncatedDocAContent}\n\nDocument B:\n${truncatedDocBContent}`;
      } else if (truncatedDocAContent) {
        documentContext = `Document A:\n${truncatedDocAContent}`;
      } else if (truncatedDocBContent) {
        documentContext = `Document B:\n${truncatedDocBContent}`;
      }
      
      // Generate AI response with both documents context
      const aiResponse = await generateChatResponse(
        message,
        documentContext,
        conversationHistory
      );
      
      if (aiResponse.error) {
        return res.status(500).json({ error: aiResponse.error });
      }

      // Clean AI response of markup symbols
      const cleanedResponse = removeMarkupSymbols(aiResponse.message);

      // Save AI response
      const aiMessageData = {
        sessionId: session.id,
        role: "assistant",
        content: cleanedResponse
      };
      const validatedAiMessage = insertComparisonMessageSchema.parse(aiMessageData);
      const savedAiMessage = await storage.createComparisonMessage(validatedAiMessage);
      
      res.json({
        sessionId: session.id,
        id: savedAiMessage.id,
        role: savedAiMessage.role,
        content: savedAiMessage.content,
        timestamp: savedAiMessage.timestamp
      });
      
    } catch (error) {
      console.error("Comparison chat error:", error);
      res.status(500).json({ 
        error: error instanceof Error ? error.message : "Failed to process comparison message" 
      });
    }
  });

  // Get comparison messages for a session
  app.get("/api/compare/messages/:sessionId", async (req, res) => {
    try {
      const sessionId = parseInt(req.params.sessionId);
      
      const messages = await storage.getComparisonMessages(sessionId);
      res.json(messages);
      
    } catch (error) {
      res.status(500).json({ 
        error: error instanceof Error ? error.message : "Failed to get comparison messages" 
      });
    }
  });

  // Summary+Thesis generation endpoint
  app.post("/api/generate-summary-thesis", async (req, res) => {
    try {
      const { selectedText, provider = 'deepseek' } = req.body;
      
      if (!selectedText || selectedText.trim().length === 0) {
        return res.status(400).json({ error: "Selected text is required" });
      }

      console.log(`📝 GENERATING SUMMARY+THESIS - Provider: ${provider}, Text length: ${selectedText.length}`);

      const prompt = `Summarize the selected passage in the following format:

Thesis: [Concise 1–2 sentence main claim].

Summary: [3–6 sentences explaining the logic, background, and implications].

Focus on clarity, conceptual structure, and explanatory relevance. Avoid repeating the original text. Prioritize insight over coverage.

Selected passage:
"""
${selectedText}
"""

Important: Format your response exactly as specified with "Thesis:" and "Summary:" headers. Be concise and insightful.`;

      // Select AI service based on provider
      let generateChatResponse;
      switch (provider.toLowerCase()) {
        case 'openai':
          generateChatResponse = openaiService.generateChatResponse;
          break;
        case 'anthropic':
          generateChatResponse = anthropicService.generateChatResponse;
          break;
        case 'perplexity':
          generateChatResponse = perplexityService.generateChatResponse;
          break;
        case 'grok':
        case 'zhi5':
          generateChatResponse = grokService.generateChatResponse;
          break;
        case 'venice':
        case 'zhi6':
          generateChatResponse = veniceService.generateChatResponse;
          break;
        case 'deepseek':
        default:
          generateChatResponse = deepseekService.generateChatResponse;
          break;
      }

      const response = await generateChatResponse(prompt, selectedText, []);
      
      if (response.error) {
        return res.status(500).json({ error: response.error });
      }
      
      // Clean any markdown formatting
      const cleanedContent = removeMarkupSymbols(response.message);
      
      console.log(`✅ SUMMARY+THESIS GENERATED - Provider: ${provider}, Length: ${cleanedContent.length} chars`);
      
      res.json({ summaryThesis: cleanedContent });
      
    } catch (error) {
      console.error("Summary+Thesis generation error:", error);
      res.status(500).json({ 
        error: error instanceof Error ? error.message : "Failed to generate summary+thesis"
      });
    }
  });

  // Thesis Deep-Dive generation endpoint
  app.post("/api/generate-thesis-deep-dive", async (req, res) => {
    try {
      const { selectedText, provider = 'deepseek', comparisonTarget } = req.body;
      
      if (!selectedText || selectedText.trim().length === 0) {
        return res.status(400).json({ error: "Selected text is required" });
      }

      console.log(`🔍 GENERATING THESIS DEEP-DIVE - Provider: ${provider}, Text length: ${selectedText.length}`);

      let prompt = `Extract the core thesis of the selected passage. Then:
(a) Quote the author's original wording of the thesis.
(b) Explain the practical or theoretical relevance of the thesis in a contemporary context.
(c) Cross-check the thesis with major modern thinkers or fields (e.g. neuroscience, philosophy of mind, AI, cognitive science, education). Indicate points of agreement, contradiction, or obsolescence. Keep the output dense and analytical.

Format the response using the following labeled sections:

Extracted Thesis: [Identify and state the central argument clearly]

Original Wording: [Quote the author's exact phrasing of the thesis from the text]

Modern Applications: [Explain contemporary relevance and practical implications]

Cross-Comparison: [Compare with modern thinkers/fields, noting agreements, contradictions, or obsolescence]

Selected passage:
"""
${selectedText}
"""`;

      if (comparisonTarget && comparisonTarget.trim()) {
        prompt += `\n\nSpecific comparison focus: Compare the thesis against ${comparisonTarget}. Provide detailed analysis of similarities, differences, and theoretical evolution.`;
      }

      prompt += `\n\nImportant: Format your response exactly as specified with the four labeled sections. Be dense, analytical, and scholarly in your approach.`;

      // Select AI service based on provider
      let generateChatResponse;
      switch (provider.toLowerCase()) {
        case 'openai':
          generateChatResponse = openaiService.generateChatResponse;
          break;
        case 'anthropic':
          generateChatResponse = anthropicService.generateChatResponse;
          break;
        case 'perplexity':
          generateChatResponse = perplexityService.generateChatResponse;
          break;
        case 'grok':
        case 'zhi5':
          generateChatResponse = grokService.generateChatResponse;
          break;
        case 'venice':
        case 'zhi6':
          generateChatResponse = veniceService.generateChatResponse;
          break;
        case 'deepseek':
        default:
          generateChatResponse = deepseekService.generateChatResponse;
          break;
      }

      const response = await generateChatResponse(prompt, selectedText, []);
      
      if (response.error) {
        return res.status(500).json({ error: response.error });
      }
      
      // Clean any markdown formatting
      const cleanedContent = removeMarkupSymbols(response.message);
      
      console.log(`✅ THESIS DEEP-DIVE GENERATED - Provider: ${provider}, Length: ${cleanedContent.length} chars`);
      
      res.json({ thesisDeepDive: cleanedContent });
      
    } catch (error) {
      console.error("Thesis Deep-Dive generation error:", error);
      res.status(500).json({ 
        error: error instanceof Error ? error.message : "Failed to generate thesis deep-dive"
      });
    }
  });

  // Suggested Readings generation endpoint
  app.post("/api/generate-suggested-readings", async (req, res) => {
    try {
      const { selectedText, provider = 'deepseek' } = req.body;
      
      if (!selectedText || selectedText.trim().length === 0) {
        return res.status(400).json({ error: "Selected text is required" });
      }

      console.log(`📚 GENERATING SUGGESTED READINGS - Provider: ${provider}, Text length: ${selectedText.length}`);

      const prompt = `Based on the themes, concepts, and subject matter in the selected passage, generate a list of relevant academic or intellectual works (books, articles, or essays). Include both historical and contemporary sources. For each item, provide:
(a) Full title
(b) Author
(c) A one-sentence explanation of its relevance.

Return a list of 5–10 entries. Each entry should have this format:

Title by Author — [1-sentence relevance summary]

Focus on well-known, influential works that are genuinely relevant to the themes and concepts in the passage. Include both foundational historical texts and important contemporary scholarship. Be specific and accurate with titles and authors.

Selected passage:
"""
${selectedText}
"""

Important: Format each entry exactly as specified: "Title by Author — [relevance summary]". Provide 7-10 high-quality, genuinely relevant academic works.`;

      // Select AI service based on provider
      let generateChatResponse;
      switch (provider.toLowerCase()) {
        case 'openai':
          generateChatResponse = openaiService.generateChatResponse;
          break;
        case 'anthropic':
          generateChatResponse = anthropicService.generateChatResponse;
          break;
        case 'perplexity':
          generateChatResponse = perplexityService.generateChatResponse;
          break;
        case 'grok':
        case 'zhi5':
          generateChatResponse = grokService.generateChatResponse;
          break;
        case 'venice':
        case 'zhi6':
          generateChatResponse = veniceService.generateChatResponse;
          break;
        case 'deepseek':
        default:
          generateChatResponse = deepseekService.generateChatResponse;
          break;
      }

      const response = await generateChatResponse(prompt, selectedText, []);
      
      if (response.error) {
        return res.status(500).json({ error: response.error });
      }
      
      // Clean any markdown formatting
      const cleanedContent = removeMarkupSymbols(response.message);
      
      console.log(`✅ SUGGESTED READINGS GENERATED - Provider: ${provider}, Length: ${cleanedContent.length} chars`);
      
      res.json({ suggestedReadings: cleanedContent });
      
    } catch (error) {
      console.error("Suggested Readings generation error:", error);
      res.status(500).json({ 
        error: error instanceof Error ? error.message : "Failed to generate suggested readings"
      });
    }
  });





  // Generate podcast script
  app.post("/api/generate-podcast-script", async (req, res) => {
    try {
      const { documentId, selectedText, mode, customInstructions } = req.body;
      
      if (!documentId) {
        return res.status(400).json({ error: "Document ID is required" });
      }
      
      // Get document
      const document = await storage.getDocument(documentId);
      if (!document) {
        return res.status(404).json({ error: "Document not found" });
      }
      
      // Determine content to use
      const contentToUse = selectedText || document.content;
      
      // Generate podcast script based on mode
      let prompt = '';
      
      switch (mode) {
        case 'normal-single':
          prompt = `Create an engaging single-person podcast script about the following content. The script should be conversational, informative, and suitable for audio narration. Include natural pauses and emphasis where appropriate.

IMPORTANT: Keep the script to approximately 450-500 words maximum to fit within a 3.5 minute podcast episode. Make it a complete, self-contained episode that naturally concludes within this timeframe.

Content: ${contentToUse}

Format the script as a natural monologue with clear sections and smooth transitions. Keep it engaging and educational.`;
          break;
          
        case 'normal-dialogue':
          prompt = `Create an engaging two-person podcast dialogue about the following content. Format it as a conversation between HOST and GUEST, with natural back-and-forth discussion. Make it informative yet conversational.

IMPORTANT: Keep the total dialogue to approximately 450-500 words maximum to fit within a 3.5 minute podcast episode. Make it a complete, self-contained episode that naturally concludes within this timeframe.

Content: ${contentToUse}

Format:
HOST: [dialogue]
GUEST: [dialogue]

Make the conversation flow naturally with questions, explanations, and insights. The hosts should build on each other's points and create an engaging discussion.`;
          break;
          
        case 'custom-single':
          prompt = `Create a single-person podcast script based on these custom instructions: ${customInstructions}

IMPORTANT: Keep the script to approximately 450-500 words maximum to fit within a 3.5 minute podcast episode. Make it a complete, self-contained episode that naturally concludes within this timeframe.

Content to discuss: ${contentToUse}

Follow the custom instructions provided while creating an engaging audio script suitable for one narrator. Maintain a conversational and engaging tone.`;
          break;
          
        case 'custom-dialogue':
          prompt = `Create a two-person podcast dialogue based on these custom instructions: ${customInstructions}

IMPORTANT: Keep the total dialogue to approximately 450-500 words maximum to fit within a 3.5 minute podcast episode. Make it a complete, self-contained episode that naturally concludes within this timeframe.

Content to discuss: ${contentToUse}

Format:
HOST: [dialogue]
GUEST: [dialogue]

Follow the custom instructions provided while creating an engaging conversation between two hosts. Make sure both hosts contribute meaningfully to the discussion.`;
          break;
          
        default:
          return res.status(400).json({ error: "Invalid podcast mode" });
      }
      
      // Generate script using OpenAI (you can switch to other providers)
      const scriptResponse = await openaiService.generateChatResponse(
        prompt,
        '',
        []
      );
      
      if (scriptResponse.error) {
        return res.status(500).json({ error: scriptResponse.error });
      }
      
      res.json({ script: scriptResponse.message });
      
    } catch (error) {
      console.error("Podcast script generation error:", error);
      res.status(500).json({ 
        error: error instanceof Error ? error.message : "Failed to generate podcast script" 
      });
    }
  });

  // Store generated audio in memory for demo purposes
  const audioCache = new Map<string, Buffer>();

  // Generate podcast audio using Azure Speech
  app.post("/api/generate-podcast-audio", async (req, res) => {
    try {
      const { script, mode } = req.body;
      
      if (!script) {
        return res.status(400).json({ error: "Script is required" });
      }
      
      console.log(`🎙️ PODCAST AUDIO GENERATION - Mode: ${mode}, Script length: ${script.length} chars`);
      
      // Use OpenAI TTS for high-quality voice generation
      if (process.env.OPENAI_API_KEY) {
        try {
          const OpenAI = (await import('openai')).default;
          const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
          
          if (mode === 'normal-dialogue' || mode === 'custom-dialogue') {
            console.log('🎤 Using OpenAI TTS with dual voices for dialogue...');
            
            // Parse dialogue and generate with different voices
            const lines = script.split('\n').filter((line: string) => line.trim());
            const audioBuffers: Buffer[] = [];
            
            for (const line of lines) {
              const speakerMatch = line.match(/^(HOST|GUEST):\s*(.*)$/);
              
              if (speakerMatch) {
                const [, speaker, text] = speakerMatch;
                const cleanText = text.trim()
                  .replace(/\*\*([^*]+)\*\*/g, '$1') // Remove bold markdown
                  .replace(/\*([^*]+)\*/g, '$1')     // Remove italic markdown
                  .replace(/#{1,6}\s*/g, '')         // Remove headers
                  .replace(/\[([^\]]*)\]/g, '')      // Remove brackets
                  .replace(/\([^)]*\)/g, '')         // Remove parentheses
                  .replace(/\s+/g, ' ')              // Normalize whitespace
                  .trim();
                
                if (cleanText.length > 0) {
                  // Use different voices for HOST and GUEST
                  const voice = speaker === 'HOST' ? 'alloy' : 'nova';
                  
                  const response = await openai.audio.speech.create({
                    model: "tts-1",
                    voice: voice,
                    input: cleanText,
                    response_format: "mp3"
                  });
                  
                  const segmentBuffer = Buffer.from(await response.arrayBuffer());
                  audioBuffers.push(segmentBuffer);
                  
                  // Add brief pause between speakers
                  const silenceBuffer = Buffer.alloc(8000); // Approximate pause
                  audioBuffers.push(silenceBuffer);
                }
              }
            }
            
            const finalAudio = Buffer.concat(audioBuffers);
            
            // Create unique audio ID and cache the audio
            const audioId = `podcast_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
            audioCache.set(audioId, finalAudio);
            
            console.log(`✅ OPENAI DUAL-VOICE PODCAST GENERATED - ID: ${audioId}, Size: ${finalAudio.length} bytes`);
            
            res.json({ audioUrl: `/api/audio/${audioId}` });
            return;
            
          } else {
            console.log('🎤 Using OpenAI TTS with single Alloy voice...');
            
            // Single voice mode - clean script for better TTS
            const cleanScript = script
              .replace(/\*\*([^*]+)\*\*/g, '$1') // Remove bold markdown
              .replace(/\*([^*]+)\*/g, '$1')     // Remove italic markdown
              .replace(/#{1,6}\s*/g, '')         // Remove headers
              .replace(/\[([^\]]*)\]/g, '')      // Remove brackets
              .replace(/\([^)]*\)/g, '')         // Remove parentheses
              .replace(/\s+/g, ' ')              // Normalize whitespace
              .trim();
            
            const response = await openai.audio.speech.create({
              model: "tts-1",
              voice: "alloy", // High-quality Alloy voice
              input: cleanScript,
              response_format: "mp3"
            });
            
            const audioBuffer = Buffer.from(await response.arrayBuffer());
            
            // Create unique audio ID and cache the audio
            const audioId = `podcast_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
            audioCache.set(audioId, audioBuffer);
            
            console.log(`✅ OPENAI SINGLE-VOICE PODCAST GENERATED - ID: ${audioId}, Size: ${audioBuffer.length} bytes`);
            
            res.json({ audioUrl: `/api/audio/${audioId}` });
            return;
          }
          
        } catch (openaiError) {
          console.error('OpenAI TTS error, trying fallback:', openaiError);
        }
      }
      
      // Fallback to Azure Speech if OpenAI fails
      if (process.env.AZURE_SPEECH_KEY && process.env.AZURE_SPEECH_REGION) {
        try {
          console.log('🎤 Falling back to Azure Speech...');
          const azureSpeechService = await import('./services/azureSpeech');
          let audioBuffer: Buffer;
          
          if (mode === 'normal-dialogue' || mode === 'custom-dialogue') {
            // Use two different voices for dialogue
            audioBuffer = await azureSpeechService.generatePodcastAudio(script, {
              speaker1: 'en-US-DavisNeural',
              speaker2: 'en-US-JennyNeural'
            });
          } else {
            // Use single voice for single host
            audioBuffer = await azureSpeechService.synthesizeSpeech(script, 'en-US-JennyNeural');
          }
          
          // Create unique audio ID and cache the audio
          const audioId = `podcast_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
          audioCache.set(audioId, audioBuffer);
          
          console.log(`✅ AZURE PODCAST GENERATED - ID: ${audioId}, Size: ${audioBuffer.length} bytes`);
          
          // Return URL that will serve this specific audio
          res.json({ audioUrl: `/api/audio/${audioId}` });
          return;
          
        } catch (azureError) {
          console.error('Azure Speech error, falling back to demo mode:', azureError);
        }
      }
      
      // Fallback: Create a simple demo audio file
      console.log('Creating demo audio (Azure Speech not available)');
      
      // Simulate audio generation delay
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      // Create a minimal MP3 header for demo (silent audio)
      const demoAudioBuffer = Buffer.from([
        0xFF, 0xFB, 0x10, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
        0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00
      ]);
      
      const audioId = `demo_${Date.now()}`;
      audioCache.set(audioId, demoAudioBuffer);
      
      console.log(`✅ PODCAST DEMO AUDIO GENERATED - ID: ${audioId}`);
      res.json({ audioUrl: `/api/audio/${audioId}` });
      
    } catch (error) {
      console.error("Podcast audio generation error:", error);
      res.status(500).json({ 
        error: error instanceof Error ? error.message : "Failed to generate podcast audio" 
      });
    }
  });
  
  // Serve generated audio files
  app.get("/api/audio/:audioId", (req, res) => {
    const { audioId } = req.params;
    const audioBuffer = audioCache.get(audioId);
    
    if (!audioBuffer) {
      return res.status(404).json({ error: "Audio not found" });
    }
    
    // Check if this is a download request
    const isDownload = req.query.download === 'true';
    
    const headers: Record<string, string> = {
      'Content-Type': 'audio/mpeg',
      'Content-Length': audioBuffer.length.toString(),
      'Cache-Control': 'public, max-age=3600',
      'Accept-Ranges': 'bytes'
    };
    
    // Force download with proper headers
    if (isDownload) {
      headers['Content-Disposition'] = `attachment; filename="podcast-${audioId}.mp3"`;
      headers['Content-Transfer-Encoding'] = 'binary';
      headers['Content-Type'] = 'application/octet-stream';
    }
    
    res.set(headers);
    res.send(audioBuffer);
  });

  // Dedicated download endpoint
  app.get("/api/download-audio/:audioId", (req, res) => {
    const { audioId } = req.params;
    const audioBuffer = audioCache.get(audioId);
    
    if (!audioBuffer) {
      return res.status(404).json({ error: "Audio not found" });
    }
    
    // Force download with aggressive headers
    res.set({
      'Content-Type': 'application/octet-stream',
      'Content-Disposition': `attachment; filename="podcast-${audioId}.mp3"`,
      'Content-Length': audioBuffer.length.toString(),
      'Content-Transfer-Encoding': 'binary',
      'Pragma': 'no-cache',
      'Cache-Control': 'no-cache, no-store, must-revalidate',
      'Expires': '0'
    });
    
    res.send(audioBuffer);
  });

  // Rewrite content based on selected text or document sections using strict outline pipeline
  app.post("/api/rewrite-content", parseRewriteReferences, async (req, res) => {
    try {
      const documentId = Number(req.body?.documentId);
      const selectedText = typeof req.body?.selectedText === "string" ? req.body.selectedText : "";
      const instructions = typeof req.body?.instructions === "string" ? req.body.instructions : "";
      let styleSample = "";
      let contentSource = "";
      const rewriteFiles = (req.files || {}) as Record<string, Express.Multer.File[]>;
      const styleSampleFile = rewriteFiles.styleSample?.[0];
      const contentSourceFile = rewriteFiles.contentSource?.[0];

      const extractRewriteReference = async (
        file: Express.Multer.File,
        label: "Style sample" | "Content source",
      ): Promise<string> => {
        await validateRewriteReferenceContents(file);
        const extracted = await extractTextFromDocument(file.path, file.mimetype);
        let plainText = plainTextFromExtractedDocument(extracted);
        if (/PDF Processing Error:/i.test(plainText)) {
          throw new Error(`Readable text could not be extracted from the PDF ${label.toLowerCase()}.`);
        }
        if (plainText.length < MIN_REWRITE_REFERENCE_TEXT_CHARS) {
          throw new Error(`${label} does not contain enough readable text.`);
        }
        if (plainText.length > MAX_REWRITE_REFERENCE_TEXT_CHARS) {
          plainText = plainText.slice(0, MAX_REWRITE_REFERENCE_TEXT_CHARS);
        }
        return plainText;
      };

      if (styleSampleFile || contentSourceFile) {
        try {
          if (styleSampleFile) styleSample = await extractRewriteReference(styleSampleFile, "Style sample");
          if (contentSourceFile) contentSource = await extractRewriteReference(contentSourceFile, "Content source");
        } catch (error) {
          return res.status(400).json({
            error: error instanceof Error ? error.message : "Rewrite reference could not be processed.",
          });
        }
      }
      
      // Determine content to rewrite
      let contentToRewrite = '';
      
      // If we have selected text, use it directly (works for both single and two-document modes)
      if (selectedText && selectedText.trim()) {
        contentToRewrite = selectedText.trim();
      } 
      // Otherwise, try to get document by ID (single document mode only)
      else if (documentId) {
        const document = await storage.getDocument(documentId);
        if (!document) {
          return res.status(404).json({ error: "Document not found" });
        }
        contentToRewrite = document.content;
      } 
      // No content available at all
      else {
        return res.status(400).json({ error: "Either documentId or selectedText is required" });
      }
      
      console.log(`🔄 REWRITE REQUEST (Outline-Aware) - Instructions: "${instructions.substring(0, 100)}...", Content length: ${contentToRewrite.length}`);
      
      // Use the new outline-aware rewrite function
      const rewrittenContent = await rewriteText(contentToRewrite, instructions.trim(), styleSample, contentSource);
      
      // Clean the response of any markdown formatting
      const cleanedRewrittenContent = removeMarkupSymbols(rewrittenContent);
      
      console.log(`✅ REWRITE COMPLETED - Output length: ${cleanedRewrittenContent.length} chars`);
      
      res.json({ rewrittenContent: cleanedRewrittenContent });
      
    } catch (error) {
      console.error("Content rewrite error:", error);
      res.status(500).json({ 
        error: error instanceof Error ? error.message : "Failed to rewrite content" 
      });
    } finally {
      const rewriteFiles = (req.files || {}) as Record<string, Express.Multer.File[]>;
      const uploadedFiles = Object.values(rewriteFiles).flat();
      await Promise.all(uploadedFiles.map(file => fs.unlink(file.path).catch(() => {})));
    }
  });

  // Generate Test Me questions
  app.post("/api/generate-test", async (req, res) => {
    try {
      const { selectedText, difficulty = 5 } = req.body;

      if (!selectedText?.trim()) {
        return res.status(400).json({ error: 'Selected text is required' });
      }

      console.log(`📝 GENERATING TEST - Difficulty: ${difficulty}/10, Text length: ${selectedText.length} chars`);

      // Use new testMeService - outline-aware generation
      const testData = await generateTest(selectedText, difficulty);
      console.log(`✅ TEST GENERATED - ${testData.questions?.length} questions`);

      res.json(testData);

    } catch (error) {
      console.error('Error generating test:', error);
      res.status(500).json({ error: 'Failed to generate test' });
    }
  });

  // Grade Test Me answers
  app.post("/api/grade-test", async (req, res) => {
    try {
      const { questions, userAnswers, selectedText } = req.body;

      if (!questions || !userAnswers) {
        return res.status(400).json({ error: 'Questions and user answers are required' });
      }

      console.log(`🔍 GRADING TEST - ${questions.length} questions`);

      // Use new testMeService - grading
      const gradingData = await gradeTest(questions, userAnswers, selectedText);
      console.log(`✅ TEST GRADED - Score: ${gradingData.score}/${gradingData.totalQuestions}`);

      res.json(gradingData);

    } catch (error) {
      console.error('Error grading test:', error);
      res.status(500).json({ error: 'Failed to grade test' });
    }
  });

  // Two-Document Test Generation - Comprehensive multi-stage test
  app.post("/api/two-doc-test", async (req, res) => {
    try {
      const { documentA, documentB, titleA, titleB, difficulty = 5 } = req.body;

      if (!documentA?.trim() || !documentB?.trim()) {
        return res.status(400).json({ error: 'Both documents are required' });
      }

      console.log(`📝 GENERATING TWO-DOCUMENT TEST`);
      console.log(`   Document A: "${titleA}" (${documentA.length} chars)`);
      console.log(`   Document B: "${titleB}" (${documentB.length} chars)`);
      console.log(`   Difficulty: ${difficulty}/10`);

      const testData = await generateTwoDocTest(documentA, documentB, titleA, titleB, difficulty);
      console.log(`✅ TWO-DOC TEST GENERATED - ${testData.questions.length} questions`);

      res.json(testData);

    } catch (error) {
      console.error('Error generating two-document test:', error);
      res.status(500).json({ error: 'Failed to generate two-document test' });
    }
  });

  // Two-Document Test Grading
  app.post("/api/two-doc-test/grade", async (req, res) => {
    try {
      const { questions, userAnswers } = req.body;

      if (!questions || !userAnswers) {
        return res.status(400).json({ error: 'Questions and user answers are required' });
      }

      console.log(`🔍 GRADING TWO-DOCUMENT TEST - ${questions.length} questions`);

      const gradingData = await gradeTwoDocTest(questions, userAnswers);
      console.log(`✅ TWO-DOC TEST GRADED - Score: ${gradingData.score}/${gradingData.totalQuestions}`);

      res.json(gradingData);

    } catch (error) {
      console.error('Error grading two-document test:', error);
      res.status(500).json({ error: 'Failed to grade two-document test' });
    }
  });

  // Generate Strict Outline
  app.post("/api/generate-strict-outline", async (req, res) => {
    try {
      const { text } = req.body;

      if (!text?.trim()) {
        return res.status(400).json({ error: 'Text is required' });
      }

      console.log(`📋 GENERATING STRICT OUTLINE - Text length: ${text.length}`);

      const outline = await generateDetailedStrictOutline(text);

      console.log(`✅ STRICT OUTLINE GENERATED - ${outline.sections.length} sections`);
      res.json(outline);

    } catch (error) {
      console.error('Error generating strict outline:', error);
      res.status(500).json({ error: 'Failed to generate strict outline' });
    }
  });

  // Generate Full Document
  app.post("/api/generate-full-document", async (req, res) => {
    try {
      const { text, customInstructions, showOutlineFirst } = req.body;

      if (!text?.trim()) {
        return res.status(400).json({ error: 'Text is required' });
      }

      console.log(`📄 GENERATING FULL DOCUMENT - Text length: ${text.length}, Show outline first: ${showOutlineFirst}`);

      if (showOutlineFirst) {
        // First generate and return just the outline
        const outline = await generateStrictOutline(text);
        console.log(`✅ OUTLINE GENERATED FIRST - ${outline.sections.length} sections`);
        res.json({ outline, document: null, stage: 'outline' });
      } else {
        // Generate full document directly
        const document = await generateFullDocument(text, customInstructions);
        console.log(`✅ FULL DOCUMENT GENERATED - ${document.length} chars`);
        res.json({ outline: null, document, stage: 'complete' });
      }

    } catch (error) {
      console.error('Error generating full document:', error);
      res.status(500).json({ error: 'Failed to generate full document' });
    }
  });

  // Generate Full Document from existing outline
  app.post("/api/generate-full-document-from-outline", async (req, res) => {
    try {
      const { text, customInstructions, outline } = req.body;

      if (!text?.trim()) {
        return res.status(400).json({ error: 'Text is required' });
      }

      if (!outline) {
        return res.status(400).json({ error: 'Outline is required' });
      }

      console.log(`📄 GENERATING FULL DOCUMENT FROM OUTLINE - Text length: ${text.length}`);

      // Pass the outline in custom instructions context for consistency
      const document = await generateFullDocument(text, customInstructions);

      console.log(`✅ FULL DOCUMENT GENERATED - ${document.length} chars`);
      res.json({ outline, document, stage: 'complete' });

    } catch (error) {
      console.error('Error generating full document from outline:', error);
      res.status(500).json({ error: 'Failed to generate full document' });
    }
  });

  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "API endpoint not found" });
  });

  const httpServer = createServer(app);
  return httpServer;
}
