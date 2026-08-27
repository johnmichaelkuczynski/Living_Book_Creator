import { documents, documentSegments, chatSessions, chatMessages, comparisonSessions, comparisonMessages, questionSets, type Document, type ChatSession, type ChatMessage, type ComparisonSession, type ComparisonMessage, type QuestionSet, type InsertDocument, type InsertChatSession, type InsertChatMessage, type InsertComparisonSession, type InsertComparisonMessage, type InsertQuestionSet } from "@shared/schema";
import { db } from "./db";
import { asc, desc, eq, isNull } from "drizzle-orm";
import { chunkDocument, wordCount } from "./coherence/chunker";

export interface IStorage {
  // Document methods
  createDocument(document: InsertDocument): Promise<Document>;
  getDocument(id: number): Promise<Document | undefined>;
  getAllDocuments(): Promise<Document[]>;
  updateDocument(id: number, updates: Partial<Document>): Promise<Document>;
  
  // Chat session methods
  createChatSession(session: InsertChatSession): Promise<ChatSession>;
  getChatSession(id: number): Promise<ChatSession | undefined>;
  getChatSessionByDocumentId(documentId: number): Promise<ChatSession | undefined>;
  
  // Chat message methods
  createChatMessage(message: InsertChatMessage): Promise<ChatMessage>;
  getChatMessages(sessionId: number): Promise<ChatMessage[]>;
  
  // Comparison session methods
  createComparisonSession(session: InsertComparisonSession): Promise<ComparisonSession>;
  getComparisonSession(id: number): Promise<ComparisonSession | undefined>;
  updateComparisonSession(id: number, updates: Partial<ComparisonSession>): Promise<ComparisonSession | undefined>;
  
  // Comparison message methods
  createComparisonMessage(message: InsertComparisonMessage): Promise<ComparisonMessage>;
  getComparisonMessages(sessionId: number): Promise<ComparisonMessage[]>;
  
  // Question set methods
  createQuestionSet(questionSet: InsertQuestionSet): Promise<QuestionSet>;
  getPublicQuestionSets(): Promise<QuestionSet[]>;
  getQuestionSet(id: number): Promise<QuestionSet | undefined>;
  updateQuestionSet(id: number, updates: Partial<QuestionSet>): Promise<QuestionSet>;
  deleteQuestionSet(id: number): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  async createDocument(insertDocument: InsertDocument): Promise<Document> {
    const segments = chunkDocument(insertDocument.content);
    return db.transaction(async tx => {
      const [document] = await tx.insert(documents).values({
        ...insertDocument,
        totalWords: wordCount(insertDocument.content),
        isChunked: segments.length > 1,
        chunkCount: Math.max(1, segments.length),
        userId: insertDocument.userId ?? null,
      }).returning();
      for (let offset = 0; offset < segments.length; offset += 250) {
        await tx.insert(documentSegments).values(
          segments.slice(offset, offset + 250).map(segment => ({ ...segment, documentId: document.id })),
        );
      }
      return document;
    });
  }

  async getDocument(id: number): Promise<Document | undefined> {
    const [document] = await db.select().from(documents).where(eq(documents.id, id));
    return document;
  }

  async getAllDocuments(): Promise<Document[]> {
    return db.select().from(documents).orderBy(desc(documents.uploadedAt));
  }

  async updateDocument(id: number, updates: Partial<Document>): Promise<Document> {
    const values: Partial<Document> = { ...updates };
    if (typeof updates.content === "string") {
      const segments = chunkDocument(updates.content);
      values.totalWords = wordCount(updates.content);
      values.isChunked = segments.length > 1;
      values.chunkCount = Math.max(1, segments.length);
      return db.transaction(async tx => {
        const [updatedDocument] = await tx.update(documents).set(values).where(eq(documents.id, id)).returning();
        if (!updatedDocument) throw new Error(`Document with id ${id} not found`);
        await tx.delete(documentSegments).where(eq(documentSegments.documentId, id));
        for (let offset = 0; offset < segments.length; offset += 250) {
          await tx.insert(documentSegments).values(
            segments.slice(offset, offset + 250).map(segment => ({ ...segment, documentId: id })),
          );
        }
        return updatedDocument;
      });
    }
    const [updatedDocument] = await db.update(documents).set(values).where(eq(documents.id, id)).returning();
    if (!updatedDocument) throw new Error(`Document with id ${id} not found`);
    return updatedDocument;
  }

  async createChatSession(insertSession: InsertChatSession): Promise<ChatSession> {
    const [session] = await db.insert(chatSessions).values({
      ...insertSession, userId: insertSession.userId ?? null,
    }).returning();
    return session;
  }

  async getChatSession(id: number): Promise<ChatSession | undefined> {
    const [session] = await db.select().from(chatSessions).where(eq(chatSessions.id, id));
    return session;
  }

  async getChatSessionByDocumentId(documentId: number): Promise<ChatSession | undefined> {
    const [session] = await db.select().from(chatSessions)
      .where(eq(chatSessions.documentId, documentId))
      .orderBy(desc(chatSessions.createdAt));
    return session;
  }

  async createChatMessage(insertMessage: InsertChatMessage): Promise<ChatMessage> {
    const [message] = await db.insert(chatMessages).values(insertMessage).returning();
    return message;
  }

  async getChatMessages(sessionId: number): Promise<ChatMessage[]> {
    return db.select().from(chatMessages)
      .where(eq(chatMessages.sessionId, sessionId))
      .orderBy(asc(chatMessages.timestamp));
  }

  async createComparisonSession(insertSession: InsertComparisonSession): Promise<ComparisonSession> {
    const [session] = await db.insert(comparisonSessions).values({
      documentAId: insertSession.documentAId ?? null,
      documentBId: insertSession.documentBId ?? null,
      userId: insertSession.userId ?? null,
    }).returning();
    return session;
  }

  async getComparisonSession(id: number): Promise<ComparisonSession | undefined> {
    const [session] = await db.select().from(comparisonSessions).where(eq(comparisonSessions.id, id));
    return session;
  }

  async updateComparisonSession(id: number, updates: Partial<ComparisonSession>): Promise<ComparisonSession | undefined> {
    const [session] = await db.update(comparisonSessions).set(updates)
      .where(eq(comparisonSessions.id, id)).returning();
    return session;
  }

  async createComparisonMessage(insertMessage: InsertComparisonMessage): Promise<ComparisonMessage> {
    const [message] = await db.insert(comparisonMessages).values(insertMessage).returning();
    return message;
  }

  async getComparisonMessages(sessionId: number): Promise<ComparisonMessage[]> {
    return db.select().from(comparisonMessages)
      .where(eq(comparisonMessages.sessionId, sessionId))
      .orderBy(asc(comparisonMessages.timestamp));
  }

  async createQuestionSet(insertQuestionSet: InsertQuestionSet): Promise<QuestionSet> {
    const [questionSet] = await db.insert(questionSets).values(insertQuestionSet).returning();
    return questionSet;
  }

  async getPublicQuestionSets(): Promise<QuestionSet[]> {
    return await db
      .select()
      .from(questionSets)
      .where(isNull(questionSets.userId))
      .orderBy(desc(questionSets.createdAt));
  }

  async getQuestionSet(id: number): Promise<QuestionSet | undefined> {
    const [questionSet] = await db.select().from(questionSets).where(eq(questionSets.id, id));
    return questionSet;
  }

  async updateQuestionSet(id: number, updates: Partial<QuestionSet>): Promise<QuestionSet> {
    const [updatedSet] = await db.update(questionSets)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(questionSets.id, id))
      .returning();
    if (!updatedSet) {
      throw new Error(`Question set with id ${id} not found`);
    }
    return updatedSet;
  }

  async deleteQuestionSet(id: number): Promise<void> {
    await db.delete(questionSets).where(eq(questionSets.id, id));
  }
}

export const storage = new DatabaseStorage();
