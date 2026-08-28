import { documents, documentSegments, chatSessions, chatMessages, comparisonSessions, comparisonMessages, questionSets, type Document, type ChatSession, type ChatMessage, type ComparisonSession, type ComparisonMessage, type QuestionSet, type InsertDocument, type InsertChatSession, type InsertChatMessage, type InsertComparisonSession, type InsertComparisonMessage, type InsertQuestionSet } from "@shared/schema";
import { db } from "./db";
import { and, asc, desc, eq, isNull } from "drizzle-orm";
import { chunkDocument, wordCount } from "./coherence/chunker";
import { currentUserId } from "./authContext";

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
    const userId = currentUserId();
    const segments = chunkDocument(insertDocument.content);
    return db.transaction(async tx => {
      const [document] = await tx.insert(documents).values({
        ...insertDocument,
        totalWords: wordCount(insertDocument.content),
        isChunked: segments.length > 1,
        chunkCount: Math.max(1, segments.length),
        userId,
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
    const [document] = await db.select().from(documents).where(and(eq(documents.id, id), eq(documents.userId, currentUserId())));
    return document;
  }

  async getAllDocuments(): Promise<Document[]> {
    return db.select().from(documents).where(eq(documents.userId, currentUserId())).orderBy(desc(documents.uploadedAt));
  }

  async updateDocument(id: number, updates: Partial<Document>): Promise<Document> {
    const { userId: _ignoredUserId, ...safeUpdates } = updates;
    const values: Partial<Document> = { ...safeUpdates };
    const owner = currentUserId();
    if (typeof updates.content === "string") {
      const segments = chunkDocument(updates.content);
      values.totalWords = wordCount(updates.content);
      values.isChunked = segments.length > 1;
      values.chunkCount = Math.max(1, segments.length);
      return db.transaction(async tx => {
        const [updatedDocument] = await tx.update(documents).set(values).where(and(eq(documents.id, id), eq(documents.userId, owner))).returning();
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
    const [updatedDocument] = await db.update(documents).set(values).where(and(eq(documents.id, id), eq(documents.userId, owner))).returning();
    if (!updatedDocument) throw new Error(`Document with id ${id} not found`);
    return updatedDocument;
  }

  async createChatSession(insertSession: InsertChatSession): Promise<ChatSession> {
    const userId = currentUserId();
    const documentId = insertSession.documentId && insertSession.documentId > 0 ? insertSession.documentId : null;
    if (documentId && !(await this.getDocument(documentId))) throw new Error("Document not found");
    const [session] = await db.insert(chatSessions).values({
      ...insertSession, documentId, userId,
    }).returning();
    return session;
  }

  async getChatSession(id: number): Promise<ChatSession | undefined> {
    const [session] = await db.select().from(chatSessions).where(and(eq(chatSessions.id, id), eq(chatSessions.userId, currentUserId())));
    return session;
  }

  async getChatSessionByDocumentId(documentId: number): Promise<ChatSession | undefined> {
    const userId = currentUserId();
    const predicate = documentId > 0
      ? and(eq(chatSessions.userId, userId), eq(chatSessions.documentId, documentId))
      : and(eq(chatSessions.userId, userId), isNull(chatSessions.documentId));
    const [session] = await db.select().from(chatSessions)
      .where(predicate)
      .orderBy(desc(chatSessions.createdAt));
    return session;
  }

  async createChatMessage(insertMessage: InsertChatMessage): Promise<ChatMessage> {
    if (!(await this.getChatSession(insertMessage.sessionId))) throw new Error("Chat session not found");
    const [message] = await db.insert(chatMessages).values(insertMessage).returning();
    return message;
  }

  async getChatMessages(sessionId: number): Promise<ChatMessage[]> {
    if (!(await this.getChatSession(sessionId))) return [];
    return db.select().from(chatMessages)
      .where(eq(chatMessages.sessionId, sessionId))
      .orderBy(asc(chatMessages.timestamp));
  }

  async createComparisonSession(insertSession: InsertComparisonSession): Promise<ComparisonSession> {
    const userId = currentUserId();
    if (insertSession.documentAId && !(await this.getDocument(insertSession.documentAId))) throw new Error("Document A not found");
    if (insertSession.documentBId && !(await this.getDocument(insertSession.documentBId))) throw new Error("Document B not found");
    const [session] = await db.insert(comparisonSessions).values({
      documentAId: insertSession.documentAId ?? null,
      documentBId: insertSession.documentBId ?? null,
      userId,
    }).returning();
    return session;
  }

  async getComparisonSession(id: number): Promise<ComparisonSession | undefined> {
    const [session] = await db.select().from(comparisonSessions).where(and(eq(comparisonSessions.id, id), eq(comparisonSessions.userId, currentUserId())));
    return session;
  }

  async updateComparisonSession(id: number, updates: Partial<ComparisonSession>): Promise<ComparisonSession | undefined> {
    const { userId: _ignoredUserId, ...safeUpdates } = updates;
    if (safeUpdates.documentAId && !(await this.getDocument(safeUpdates.documentAId))) throw new Error("Document A not found");
    if (safeUpdates.documentBId && !(await this.getDocument(safeUpdates.documentBId))) throw new Error("Document B not found");
    const [session] = await db.update(comparisonSessions).set(safeUpdates)
      .where(and(eq(comparisonSessions.id, id), eq(comparisonSessions.userId, currentUserId()))).returning();
    return session;
  }

  async createComparisonMessage(insertMessage: InsertComparisonMessage): Promise<ComparisonMessage> {
    if (!(await this.getComparisonSession(insertMessage.sessionId))) throw new Error("Comparison session not found");
    const [message] = await db.insert(comparisonMessages).values(insertMessage).returning();
    return message;
  }

  async getComparisonMessages(sessionId: number): Promise<ComparisonMessage[]> {
    if (!(await this.getComparisonSession(sessionId))) return [];
    return db.select().from(comparisonMessages)
      .where(eq(comparisonMessages.sessionId, sessionId))
      .orderBy(asc(comparisonMessages.timestamp));
  }

  async createQuestionSet(insertQuestionSet: InsertQuestionSet): Promise<QuestionSet> {
    const [questionSet] = await db.insert(questionSets).values({ ...insertQuestionSet, userId: currentUserId() }).returning();
    return questionSet;
  }

  async getPublicQuestionSets(): Promise<QuestionSet[]> {
    return await db
      .select()
      .from(questionSets)
      .where(eq(questionSets.userId, currentUserId()))
      .orderBy(desc(questionSets.createdAt));
  }

  async getQuestionSet(id: number): Promise<QuestionSet | undefined> {
    const [questionSet] = await db.select().from(questionSets).where(and(eq(questionSets.id, id), eq(questionSets.userId, currentUserId())));
    return questionSet;
  }

  async updateQuestionSet(id: number, updates: Partial<QuestionSet>): Promise<QuestionSet> {
    const { userId: _ignoredUserId, ...safeUpdates } = updates;
    const [updatedSet] = await db.update(questionSets)
      .set({ ...safeUpdates, updatedAt: new Date() })
      .where(and(eq(questionSets.id, id), eq(questionSets.userId, currentUserId())))
      .returning();
    if (!updatedSet) {
      throw new Error(`Question set with id ${id} not found`);
    }
    return updatedSet;
  }

  async deleteQuestionSet(id: number): Promise<void> {
    await db.delete(questionSets).where(and(eq(questionSets.id, id), eq(questionSets.userId, currentUserId())));
  }
}

export const storage = new DatabaseStorage();
