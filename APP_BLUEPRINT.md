LIVING BOOK CREATOR - COMPLETE APPLICATION BLUEPRINT

PART 1: APPLICATION FUNCTIONS

The app has 25 core functions split across single-document mode, two-document mode, and system-level utilities.

SINGLE-DOCUMENT MODE (Home page, /)

1. DOCUMENT UPLOAD & VIEWING
Location: Header → "Upload Document" button, or Home page drag-and-drop
Purpose: Upload PDF, DOCX, or TXT files; preserve structure, math notation, and HTML formatting
Database: Stores in documents and document_chunks tables
Endpoint: POST /api/upload (multipart) and POST /api/documents/create-from-text
Output: Persisted document rendered in iframe-based viewer (SmartDocumentViewer)

2. TEXT SELECTION → CONTEXTUAL CHAT
Location: Highlight any passage in the document viewer → popup toolbar
Purpose: Ask the AI questions about a specific passage (not the whole doc)
Endpoint: POST /api/chat/selection
Output: AI response anchored to the selected text + document context

3. CONTEXTUAL CHAT (Full Document)
Location: Persistent chat panel on the right
Purpose: General Q&A grounded in the active document
Endpoint: POST /api/chat/contextual and POST /api/chat/:documentId/message
Output: Streaming response with conversation history persisted

4. STUDY GUIDE
Location: BottomToolbar → "Study Guide" button (after selection or full doc)
Purpose: Generate a structured, length-proportional study guide
Endpoint: POST /api/study-guide
Output: Formatted study guide in StudyGuideModal with copy/download

5. TEST ME (single doc)
Location: BottomToolbar → "Test Me"
Purpose: 10–30 questions (proportional to text length) across 5 categories: Factual Comprehension, Conceptual Understanding, Analysis & Interpretation, Application & Synthesis, Critical Evaluation
Difficulty: Slider 1–10
Endpoint: POST /api/generate-test, grading via POST /api/grade-test
Output: Scrollable TestMeModal with all questions visible at once

6. SUMMARY + THESIS
Location: BottomToolbar → "Summary/Thesis"
Purpose: Extract main thesis and a structured summary, kept distinct
Endpoint: POST /api/summary-thesis (also /api/generate-summary-thesis)
Output: SummaryThesisModal

7. THESIS DEEP-DIVE
Location: BottomToolbar → "Thesis Deep-Dive"
Purpose: Long-form unpacking of a single thesis with arguments, evidence, foundations, implications
Endpoint: POST /api/generate-thesis-deep-dive
Output: ThesisDeepDiveModal

8. SUGGESTED READINGS
Location: BottomToolbar → "Suggested Readings"
Purpose: Curated reading list anchored to selected text's themes/discipline
Endpoint: POST /api/generate-suggested-readings
Output: SuggestedReadingsModal

9. POSITION STATEMENT
Location: BottomToolbar → "Position Statement"
Purpose: Extract explicit position(s) the text takes on a topic
Endpoint: POST /api/position-statement (+ POST /api/position-statement-quotes for verbatim)
Output: PositionStatementModal

10. DIALECTICAL ANALYSIS
Location: BottomToolbar → "Dialectical Analysis"
Purpose: Reconstruct argumentative back-and-forth: claims, counter-claims, rebuttals
Endpoint: POST /api/dialectical-analysis
Output: DialecticalAnalysisModal

11. STRUCTURED DIAGRAM
Location: BottomToolbar → "Structured Diagram"
Purpose: Color-coded argumentative structure — main thesis, sub-theses, supporting arguments (with evidence/reasoning), auxiliary arguments, critiques/rebuttals, concluding formulation
Endpoint: POST /api/generate-structured-diagram
Output: StructuredDiagramModal (multi-section, color-coded)

12. STRICT OUTLINE
Location: BottomToolbar → "Strict Outline"
Purpose: Numbered section-by-section outline matching the document's actual structure, with key themes as badges
Endpoint: POST /api/generate-strict-outline
Output: Formatted outline view in StudyGuideOutput

13. FULL DOCUMENT REWRITE
Location: BottomToolbar → "Full Document"
Purpose: Two-pass pipeline — strict outline first, then full document expansion in one continuous flow
Endpoint: POST /api/generate-full-document (+ /api/generate-full-document-from-outline)
Output: Reconstructed document, downloadable as DOCX

14. REWRITE (selection)
Location: BottomToolbar → "Rewrite"
Purpose: Rewrite the selected passage per custom instructions, provider-of-choice
Endpoint: POST /api/rewrite and POST /api/rewrite-chunk
Output: RewriteModal / RewritePanel

15. QUESTION SET
Location: BottomToolbar → "Question Set"
Purpose: Generate a saveable set of questions about the text
Endpoint: POST /api/question-sets/generate (+ /generate-stream)
Storage: question_sets table — GET/POST/PUT/DELETE /api/question-sets[/:id]
Output: QuestionSetModal

16. PODCAST GENERATION (single doc)
Location: BottomToolbar → "Podcast"
Purpose: Multi-section script (3–5 sections) scaled to length (20–90 exchanges); single, dialogue, or custom mode
Endpoints: POST /api/generate-podcast, POST /api/generate-podcast-script, POST /api/generate-podcast-audio, POST /api/podcast-audio
Audio: Azure TTS via azureSpeech.ts and azureTTSSimple.ts (alloy/host, nova/guest voices, SSML)
Download: GET /api/download-podcast/:filename, GET /api/audio/:audioId, GET /api/download-audio/:audioId
Output: PodcastModal with embedded audio player and MP3 download

17. DOCUMENT FORMATTER
Location: Header → "Formatter" button (separate page /formatter)
Purpose: Math notation cleanup, structured text editing
Endpoint: POST /api/format-text
Output: Inline formatted text with download

18. DOCUMENT EXPORT
Location: Per-modal "Download" buttons
Purpose: Export rewrites, study guides, outlines, etc. as DOCX
Endpoint: POST /api/export-document
Output: .docx file via downloads/ directory

TWO-DOCUMENT MODE (Compare page, /compare)

19. SIDE-BY-SIDE COMPARISON UI
Location: Header → "Compare Docs"
Purpose: Load two documents simultaneously, with shared toolset
Components: DualTextSelectionInterface, ComparisonChatInterface, ResizableChatPanel

20. COMPARE & CONTRAST
Endpoint: POST /api/compare-contrast
Purpose: Deep section-by-section comparison (theses, methodology, assumptions, evidence, implications, strengths, weaknesses, philosophical foundations, applications, synthesis)
Output: Long-form comparison persisted to ComparisonChatInterface

21. MENTALITIES
Endpoint: POST /api/compare-mentalities
Purpose: Analyze the worldview / mental framework behind each author

22. SYNTHESIZE
Endpoints: POST /api/documents/synthesize, POST /api/synthesize-documents
Purpose: Generate a synthesis that integrates both documents' arguments

23. CREATE DIALOGUE (two-doc)
Endpoint: POST /api/create-dialogue
Purpose: Generate a dialogue between the two authors

24. TWO-DOC QUESTION SET
Endpoint: POST /api/two-doc-question-set
Purpose: Cross-document question set

25. TWO-DOC TEST ME
Endpoint: POST /api/two-doc-test (+ grading /api/two-doc-test/grade)
Purpose: ~32 questions across 6 categories spanning both documents

26. TWO-DOC PODCAST
Service: twoDocumentPodcastService.ts
Purpose: Comparative podcast script + audio between the two documents

27. COMPARATIVE DIAGRAM
Endpoint: POST /api/generate-comparative-diagram
Purpose: Multi-section comparative argument structure across both docs
Output: ComparativeDiagramModal (color-coded, multi-section)

28. COMPARISON CHAT
Endpoints: POST /api/compare/message, GET /api/compare/messages/:sessionId
Purpose: Persistent chat session anchored to both documents

29. CONTENT REWRITE (two-doc)
Endpoint: POST /api/rewrite-content
Purpose: Rewrite selected content with reference to both documents

SYSTEM & UTILITY

30. SYSTEM DIAGNOSTIC
Location: Header → "Diagnostic" button on every page (/diagnostic)
Purpose: One-click 27-check self-test: env vars, DB connection, every AI provider live ping, every major endpoint reachable
Endpoint: POST /api/diagnostics/run
Output: Color-coded pass/fail/warn/skip report with per-check timing

31. AUTHENTICATION & CREDITS
Endpoints:
  POST /api/auth/register, POST /api/auth/login, POST /api/auth/logout, GET /api/auth/me
  GET /api/credits/transactions, POST /api/credits/add, POST /api/credits/deduct
  POST /api/create-payment-intent (Stripe-ready)
Storage: users, credit_transactions tables

32. EMAIL (optional)
Endpoint: POST /api/email/send
Service: server/services/email.ts (currently SendGrid-disabled stub)


PART 2: COMPLETE FILE TREE

/
├── APP_BLUEPRINT.md                    # This document
├── README.md                           # Public-facing project description
├── replit.md                           # Project documentation and preferences
├── design_guidelines.md                # Design conventions
├── package.json                        # Dependencies and scripts
├── tsconfig.json                       # TypeScript configuration
├── vite.config.ts                      # Vite bundler configuration
├── drizzle.config.ts                   # Database ORM configuration
├── tailwind.config.ts                  # Tailwind CSS configuration
├── postcss.config.js                   # PostCSS configuration
├── components.json                     # Shadcn UI config
│
├── /client/                            # FRONTEND (React 18 + TypeScript + Vite)
│   ├── index.html                      # Vite HTML entry
│   ├── /src/
│   │   ├── App.tsx                     # Root: QueryClientProvider, AuthProvider, Router (wouter)
│   │   ├── main.tsx                    # React entry point
│   │   ├── index.css                   # Tailwind + global styles
│   │   │
│   │   ├── /pages/                     # Route pages
│   │   │   ├── home.tsx                # Main single-doc workspace (route /)
│   │   │   ├── compare.tsx             # Two-document workspace (route /compare)
│   │   │   ├── compare-fixed.tsx       # Alternate compare layout
│   │   │   ├── formatter.tsx           # Document Formatter (route /formatter)
│   │   │   ├── diagnostic.tsx          # System Diagnostic console (route /diagnostic)
│   │   │   └── not-found.tsx           # 404 page
│   │   │
│   │   ├── /components/                # Feature components
│   │   │   ├── FileUpload.tsx                  # Drag-and-drop upload
│   │   │   ├── SmartDocumentViewer.tsx         # Adaptive doc viewer
│   │   │   ├── DocumentViewer.tsx              # Base viewer
│   │   │   ├── DocumentViewerIframe.tsx        # iframe-based renderer
│   │   │   ├── ChunkedDocumentViewer.tsx       # Large-doc chunked view
│   │   │   ├── VirtualizedDocumentViewer.tsx   # Virtualized scrolling
│   │   │   ├── DocumentFormatter.tsx           # Formatter page body
│   │   │   ├── ChatInterface.tsx               # Single-doc chat
│   │   │   ├── ChatSidePanel.tsx               # Resizable chat side panel
│   │   │   ├── ResizableChatPanel.tsx          # Resizable wrapper
│   │   │   ├── ComparisonChatInterface.tsx     # Two-doc chat
│   │   │   ├── TextSelectionHandler.tsx        # Mouse-selection plumbing
│   │   │   ├── TextSelectionPopup.tsx          # Floating action popup
│   │   │   ├── TextSelectionToolbar.tsx        # Selection toolbar
│   │   │   ├── SimpleTextSelection.tsx         # Lightweight selector
│   │   │   ├── DualTextSelectionInterface.tsx  # Two-doc selection
│   │   │   ├── BottomToolbar.tsx               # Bottom action bar (study/test/etc.)
│   │   │   ├── StudyGuideModal.tsx             # Study guide output
│   │   │   ├── StudyGuideOutput.tsx            # Outline/study display
│   │   │   ├── SimpleStudyGuide.tsx            # Lightweight guide
│   │   │   ├── TestMeModal.tsx                 # Single-doc test
│   │   │   ├── TestModal.tsx                   # Legacy test modal
│   │   │   ├── TwoDocumentTestMeModal.tsx      # Two-doc test
│   │   │   ├── PodcastModal.tsx                # Podcast UI + audio
│   │   │   ├── PodcastProgressIndicator.tsx    # Generation progress
│   │   │   ├── TwoDocumentPodcastModal.tsx     # Two-doc podcast
│   │   │   ├── RewriteModal.tsx                # Rewrite output
│   │   │   ├── RewritePanel.tsx                # Inline rewrite panel
│   │   │   ├── SummaryThesisModal.tsx          # Summary + thesis
│   │   │   ├── ThesisDeepDiveModal.tsx         # Thesis deep-dive
│   │   │   ├── SuggestedReadingsModal.tsx      # Reading list
│   │   │   ├── PositionStatementModal.tsx      # Position statement
│   │   │   ├── DialecticalAnalysisModal.tsx    # Dialectical analysis
│   │   │   ├── StructuredDiagramModal.tsx      # Structured argument diagram
│   │   │   ├── ComparativeDiagramModal.tsx     # Two-doc comparative diagram
│   │   │   ├── SynthesizeDocumentsModal.tsx    # Synthesize two docs
│   │   │   ├── QuestionSetModal.tsx            # Single-doc question set
│   │   │   ├── TwoDocumentQuestionSetModal.tsx # Two-doc question set
│   │   │   ├── ProgressModal.tsx               # Long-op progress
│   │   │   ├── LoadingIndicator.tsx            # Spinner/skeleton
│   │   │   ├── AuthDialog.tsx                  # Login/register dialog
│   │   │   ├── AddCreditsDialog.tsx            # Credit purchase dialog
│   │   │   ├── MathRenderer.tsx                # KaTeX/MathJax wrapper
│   │   │   ├── KaTeXRenderer.tsx               # KaTeX-specific renderer
│   │   │   ├── SimpleMathRenderer.tsx          # Lightweight math
│   │   │   │
│   │   │   └── /ui/                    # Shadcn primitives (Radix UI)
│   │   │       ├── button.tsx, card.tsx, dialog.tsx, input.tsx
│   │   │       ├── select.tsx, slider.tsx, tabs.tsx, textarea.tsx
│   │   │       ├── toast.tsx, toaster.tsx, tooltip.tsx, badge.tsx
│   │   │       ├── resizable.tsx, scroll-area.tsx, sidebar.tsx
│   │   │       └── ... (47 UI primitives total)
│   │   │
│   │   ├── /contexts/                  # React contexts
│   │   │   └── AuthContext.tsx         # Auth state provider
│   │   │
│   │   ├── /hooks/                     # React hooks
│   │   │   ├── use-toast.ts            # Toast notifications
│   │   │   ├── use-mobile.tsx          # Viewport breakpoint
│   │   │   └── useDebounce.ts          # Debounced value hook
│   │   │
│   │   └── /lib/                       # Utilities
│   │       ├── queryClient.ts          # TanStack Query setup + default fetcher
│   │       ├── utils.ts                # cn() and helpers
│   │       └── mathUtils.ts            # Math notation helpers
│
├── /server/                            # BACKEND (Node + Express + TypeScript)
│   ├── index.ts                        # Server entry: Express bootstrap on port 5000
│   ├── routes.ts                       # MAIN FILE: 60+ API endpoints (~3,600 lines)
│   ├── storage.ts                      # IStorage CRUD: documents, chunks, sessions, messages, users, credits
│   ├── db.ts                           # Drizzle ORM connection (Neon PostgreSQL via @neondatabase/serverless)
│   ├── vite.ts                         # Vite dev-server integration
│   │
│   └── /services/                      # AI + processing services
│       ├── grok.ts                         # xAI/Grok client (default provider; baseURL https://api.x.ai/v1, model grok-4)
│       ├── openai.ts                       # OpenAI GPT-4o client
│       ├── anthropic.ts                    # Anthropic Claude client (claude-haiku-4-5)
│       ├── deepseek.ts                     # DeepSeek HTTPS client
│       ├── perplexity.ts                   # Perplexity HTTPS client
│       ├── azureSpeech.ts                  # Azure TTS SSML driver
│       ├── azureTTSSimple.ts               # Simplified Azure TTS wrapper
│       ├── documentProcessor.ts            # PDF/DOCX/TXT extraction, math notation processing
│       ├── documentChunker.ts              # Chunking for large documents
│       ├── studyGuideService.ts            # Study guide generation
│       ├── testMeService.ts                # Single-doc test generator (5 categories)
│       ├── strictOutlineService.ts         # Outline generator
│       ├── fullDocumentService.ts          # Full-document rewrite pipeline
│       ├── summaryThesisService.ts         # Summary + thesis extractor
│       ├── structuredDiagramService.ts     # Argument diagram (single)
│       ├── dialecticalService.ts           # Dialectical analysis
│       ├── positionsService.ts             # Position statement extractor
│       ├── positionsQuotesService.ts       # Position + verbatim quotes
│       ├── rewriteService.ts               # Rewrite service
│       ├── synthesizeService.ts            # Two-doc synthesizer
│       ├── podcastService.ts               # Single-doc podcast script + audio
│       ├── twoDocumentPodcastService.ts    # Two-doc podcast
│       ├── twoDocCompareService.ts         # Two-doc compare/contrast (10-section pipeline)
│       ├── twoDocMentalitiesService.ts     # Two-doc mentalities
│       ├── twoDocDialogueService.ts        # Two-doc dialogue
│       ├── twoDocQuestionSetService.ts     # Two-doc question set
│       ├── twoDocTestService.ts            # Two-doc test (6 categories, ~32 Qs)
│       ├── twoDocMindMapService.ts         # Legacy mind map (replaced by comparative diagram)
│       ├── twoDocComparativeDiagramService.ts # Comparative diagram (multi-section)
│       ├── diagnosticsService.ts           # 27-check system diagnostic
│       └── email.ts                        # Email stub (SendGrid placeholder)
│
├── /shared/                            # Shared types between client and server
│   └── schema.ts                       # Drizzle schema + Zod insert schemas + inferred types
│
├── /uploads/                           # Multer upload directory (PDF/DOCX/TXT)
├── /downloads/                         # Generated DOCX/MP3 output directory
├── /attached_assets/                   # User-uploaded reference assets
└── /test/                              # Test fixtures


PART 3: FILE DESCRIPTIONS

SERVER FILES

File                                                | Purpose
----------------------------------------------------|------------------------------------------------------------
server/index.ts                                     | Express server entry. Bootstraps app, mounts routes, starts on port 5000.
server/routes.ts                                    | MAIN FILE: All 60+ API endpoints. Auth, docs, chat, every analysis tool, diagnostics.
server/storage.ts                                   | IStorage interface + DatabaseStorage impl. CRUD for documents, chunks, chat & comparison sessions/messages, users, credits, question sets.
server/db.ts                                        | Drizzle ORM connection to Neon PostgreSQL via @neondatabase/serverless Pool.
server/vite.ts                                      | Vite dev-server middleware integration for Express.
server/services/grok.ts                             | xAI/Grok client. Default provider. baseURL https://api.x.ai/v1, model grok-4.
server/services/openai.ts                           | OpenAI client (GPT-4o family).
server/services/anthropic.ts                        | Anthropic SDK client (claude-haiku-4-5 default).
server/services/deepseek.ts                         | DeepSeek HTTPS client (deepseek-chat).
server/services/perplexity.ts                       | Perplexity HTTPS client (sonar).
server/services/azureSpeech.ts                      | Azure Cognitive Services TTS — SSML generation for podcast voices.
server/services/azureTTSSimple.ts                   | Simplified TTS wrapper used by single-doc podcast pipeline.
server/services/documentProcessor.ts                | File parsing (PDF/DOCX/TXT). Uses mammoth.js for DOCX → HTML.
server/services/documentChunker.ts                  | Splits large documents into chunks for storage and processing.
server/services/studyGuideService.ts                | Length-proportional structured study guide generator.
server/services/testMeService.ts                    | 5-category single-doc test generator with proportional counts.
server/services/twoDocTestService.ts                | 6-category two-doc test (~32 Qs) with retry/fallback.
server/services/strictOutlineService.ts             | Section-by-section outline matching real document structure.
server/services/fullDocumentService.ts              | Two-pass full-document rewrite: outline → full text in one flow.
server/services/summaryThesisService.ts             | Distinct summary + main-thesis extractor.
server/services/structuredDiagramService.ts         | Argument structure (thesis, sub-theses, supporting/auxiliary args, critiques).
server/services/twoDocComparativeDiagramService.ts  | Two-doc comparative argument structure (multi-section).
server/services/dialecticalService.ts               | Dialectical reconstruction: claims, counter-claims, rebuttals, concessions.
server/services/positionsService.ts                 | Position statement extraction.
server/services/positionsQuotesService.ts           | Position statement + verbatim quote support.
server/services/rewriteService.ts                   | Custom-instruction rewriting (passage or full doc).
server/services/synthesizeService.ts                | Two-document synthesis.
server/services/podcastService.ts                   | Single-doc podcast: multi-section script + audio generation.
server/services/twoDocumentPodcastService.ts        | Two-doc comparative podcast.
server/services/twoDocCompareService.ts             | Compare & Contrast: 10-section deep analysis pipeline.
server/services/twoDocMentalitiesService.ts         | "Mentalities" — worldview/framework comparison.
server/services/twoDocDialogueService.ts            | Generated dialogue between two authors.
server/services/twoDocQuestionSetService.ts         | Cross-document question set.
server/services/twoDocMindMapService.ts             | Legacy mind map (superseded by comparative diagram).
server/services/diagnosticsService.ts               | 27-check system diagnostic. Checks env, DB, all providers (live ping), all endpoints.
server/services/email.ts                            | Email stub (SendGrid currently disabled).

CLIENT PAGES

File                                | Purpose
------------------------------------|------------------------------------------------------------
client/src/App.tsx                  | Root component. Mounts QueryClientProvider, AuthProvider, Toaster, TooltipProvider, and wouter Router.
client/src/pages/home.tsx           | Main single-doc workspace. Upload, viewer, chat, all analysis modals, navigation header.
client/src/pages/compare.tsx        | Two-document workspace. Dual viewers, comparison chat, two-doc toolset, header with shared nav.
client/src/pages/compare-fixed.tsx  | Alternate compare layout (legacy/experimental).
client/src/pages/formatter.tsx      | Document Formatter page — math/text cleanup workspace.
client/src/pages/diagnostic.tsx     | System Diagnostic console. Run-button + summary card + grouped check list.
client/src/pages/not-found.tsx      | 404 fallback.

CLIENT COMPONENTS (feature-level)

File                                                          | Purpose
--------------------------------------------------------------|------------------------------------------------------------
client/src/components/FileUpload.tsx                          | Drag-and-drop + button upload, multipart to /api/upload.
client/src/components/SmartDocumentViewer.tsx                 | Adaptive viewer that selects iframe vs. chunked vs. virtualized.
client/src/components/DocumentViewerIframe.tsx                | iframe-based renderer (stable HTML rendering of DOCX/PDF).
client/src/components/ChunkedDocumentViewer.tsx               | Chunk-aware viewer for long docs.
client/src/components/VirtualizedDocumentViewer.tsx           | react-virtual style scrolling for very long docs.
client/src/components/DocumentFormatter.tsx                   | Formatter UI body (used by /formatter).
client/src/components/ChatInterface.tsx                       | Single-doc chat surface (messages, input, send).
client/src/components/ChatSidePanel.tsx                       | Right-side resizable chat panel.
client/src/components/ResizableChatPanel.tsx                  | Wrapper with drag-handles.
client/src/components/ComparisonChatInterface.tsx             | Chat surface for two-doc compare sessions.
client/src/components/TextSelectionHandler.tsx                | Selection events + popup placement plumbing.
client/src/components/TextSelectionPopup.tsx                  | Floating action menu over highlighted text.
client/src/components/TextSelectionToolbar.tsx                | Toolbar of selection-driven actions.
client/src/components/SimpleTextSelection.tsx                 | Lightweight selection helper.
client/src/components/DualTextSelectionInterface.tsx          | Synchronized selection across two viewers.
client/src/components/BottomToolbar.tsx                       | Bottom action bar with the full single-doc tool palette.
client/src/components/StudyGuideModal.tsx                     | Study guide output + copy/download.
client/src/components/StudyGuideOutput.tsx                    | Shared formatted output for outlines/guides.
client/src/components/SimpleStudyGuide.tsx                    | Lightweight inline study display.
client/src/components/TestMeModal.tsx                         | Single-doc test UI (scrollable, all questions visible).
client/src/components/TestModal.tsx                           | Legacy test modal (kept for fallback).
client/src/components/TwoDocumentTestMeModal.tsx              | Two-doc test UI (6 categories).
client/src/components/PodcastModal.tsx                        | Podcast generator + embedded audio + MP3 download.
client/src/components/PodcastProgressIndicator.tsx            | Multi-section progress display.
client/src/components/TwoDocumentPodcastModal.tsx             | Two-doc podcast UI.
client/src/components/RewriteModal.tsx                        | Rewrite output dialog.
client/src/components/RewritePanel.tsx                        | Inline rewrite panel for chunk-level rewrites.
client/src/components/SummaryThesisModal.tsx                  | Summary + thesis display.
client/src/components/ThesisDeepDiveModal.tsx                 | Thesis deep-dive long-form view.
client/src/components/SuggestedReadingsModal.tsx              | Reading list display.
client/src/components/PositionStatementModal.tsx              | Position statement output.
client/src/components/DialecticalAnalysisModal.tsx            | Dialectical analysis display.
client/src/components/StructuredDiagramModal.tsx              | Color-coded argument structure (single-doc).
client/src/components/ComparativeDiagramModal.tsx             | Color-coded comparative diagram (two-doc).
client/src/components/SynthesizeDocumentsModal.tsx            | Two-doc synthesis output.
client/src/components/QuestionSetModal.tsx                    | Single-doc question set CRUD.
client/src/components/TwoDocumentQuestionSetModal.tsx         | Two-doc question set CRUD.
client/src/components/ProgressModal.tsx                       | Long-op progress dialog.
client/src/components/LoadingIndicator.tsx                    | Spinner/skeleton.
client/src/components/AuthDialog.tsx                          | Login/register dialog.
client/src/components/AddCreditsDialog.tsx                    | Credit-purchase dialog (Stripe-ready).
client/src/components/MathRenderer.tsx                        | KaTeX/MathJax wrapper.
client/src/components/KaTeXRenderer.tsx                       | KaTeX-only renderer.
client/src/components/SimpleMathRenderer.tsx                  | Lightweight math renderer.

SHARED FILES

File              | Purpose
------------------|------------------------------------------------------------
shared/schema.ts  | Drizzle pgTable definitions: documents, document_chunks, chat_sessions, chat_messages, comparison_sessions, comparison_messages, users, credit_transactions, question_sets. Plus drizzle-zod insert schemas and inferred TS types.


PART 4: DATABASE SCHEMA

The app uses Neon PostgreSQL via Drizzle ORM. Connection is made through @neondatabase/serverless using DATABASE_URL.

Table                 | Columns
----------------------|--------------------------------------------------------------------------------------------
documents             | id, filename, original_name, file_type, file_size, content, is_chunked, chunk_count, total_words, user_id, uploaded_at
document_chunks       | id, document_id, chunk_index, content, word_count, start_position, end_position, is_modified, timestamp
chat_sessions         | id, document_id, user_id, created_at
chat_messages         | id, session_id, role ('user'|'assistant'), content, timestamp
comparison_sessions   | id, document_a_id, document_b_id, user_id, created_at
comparison_messages   | id, session_id, role, content, timestamp
users                 | id, username (unique), password, credits, created_at
credit_transactions   | id, user_id, amount, type ('purchase'|'usage'|'refund'), description, [created_at]
question_sets         | id, user_id, document_id, title, questions (JSON), created_at, updated_at

Migration management: `npm run db:push` (drizzle-kit push). Schema source of truth: shared/schema.ts.


PART 5: API ENDPOINTS SUMMARY

Authentication
  POST   /api/auth/register             - Create user account
  POST   /api/auth/login                - Login (session cookie)
  POST   /api/auth/logout               - Logout
  GET    /api/auth/me                   - Current user (200 or 401)

Credits & Payments
  GET    /api/credits/transactions      - List transactions
  POST   /api/credits/add               - Add credits (admin/manual)
  POST   /api/credits/deduct            - Deduct credits (per AI call)
  POST   /api/create-payment-intent     - Stripe PaymentIntent

Documents
  POST   /api/upload                    - Upload PDF/DOCX/TXT (multipart)
  POST   /api/documents/create-from-text - Create doc from pasted text
  GET    /api/documents                 - List all documents
  GET    /api/documents/:id             - Get single document
  PUT    /api/documents/:id             - Update document
  GET    /api/documents/:documentId/chunks - List document chunks
  POST   /api/export-document           - Export as DOCX
  POST   /api/format-text               - Reformat text (uses OpenAI)
  POST   /api/rewrite-chunk             - Rewrite a single chunk

Chat
  POST   /api/chat/selection            - Chat about a selected passage
  POST   /api/chat/contextual           - Chat against full document context
  POST   /api/chat/message              - Generic chat message
  POST   /api/chat/:documentId/message  - Document-scoped chat send
  GET    /api/chat/:documentId/messages - Document-scoped chat history
  GET    /api/chat/messages             - Generic chat history

Single-Document Analysis
  POST   /api/study-guide               - Study guide
  POST   /api/summary-thesis            - Summary + thesis
  POST   /api/generate-summary-thesis   - Summary + thesis (alt entry)
  POST   /api/generate-thesis-deep-dive - Thesis deep-dive
  POST   /api/generate-suggested-readings - Suggested readings
  POST   /api/position-statement        - Position statement
  POST   /api/position-statement-quotes - Position + verbatim quotes
  POST   /api/dialectical-analysis      - Dialectical analysis
  POST   /api/generate-structured-diagram - Structured argument diagram
  POST   /api/generate-strict-outline   - Strict outline
  POST   /api/generate-full-document    - Outline + full document (one pass)
  POST   /api/generate-full-document-from-outline - Document from existing outline
  POST   /api/rewrite                   - Rewrite passage
  POST   /api/rewrite-content           - Rewrite arbitrary content
  POST   /api/generate-test             - Generate test (5 categories, 10–30 Qs)
  POST   /api/grade-test                - Grade test answers

Question Sets
  GET    /api/question-sets             - List
  POST   /api/question-sets             - Create
  PUT    /api/question-sets/:id         - Update
  DELETE /api/question-sets/:id         - Delete
  POST   /api/question-sets/generate    - Generate (sync)
  POST   /api/question-sets/generate-stream - Generate (streaming)

Podcast
  POST   /api/generate-podcast          - Full podcast pipeline (script + audio)
  POST   /api/generate-podcast-script   - Script only
  POST   /api/generate-podcast-audio    - Audio only (from script)
  POST   /api/podcast-audio             - Direct audio synthesis
  GET    /api/download-podcast/:filename - Download MP3
  GET    /api/audio/:audioId            - Stream audio
  GET    /api/download-audio/:audioId   - Download audio

Two-Document Mode
  POST   /api/compare-contrast          - Compare & Contrast (10-section)
  POST   /api/compare-mentalities       - Mentalities comparison
  POST   /api/documents/synthesize      - Synthesize (with persistence)
  POST   /api/synthesize-documents      - Synthesize (stateless)
  POST   /api/create-dialogue           - Generate dialogue between authors
  POST   /api/two-doc-question-set      - Cross-doc question set
  POST   /api/two-doc-mind-map          - Legacy mind map
  POST   /api/two-doc-test              - Cross-doc test
  POST   /api/two-doc-test/grade        - Grade cross-doc test
  POST   /api/generate-comparative-diagram - Comparative diagram
  POST   /api/compare/message           - Two-doc chat send
  GET    /api/compare/messages/:sessionId - Two-doc chat history

Email
  POST   /api/email/send                - Send email (stub)

System
  POST   /api/diagnostics/run           - Run 27-check system diagnostic


PART 6: AI PROVIDER ROUTING

Default provider: Grok (xAI). Every analysis endpoint accepts an aiProvider parameter and routes accordingly.

Provider     | Env Var               | Default Model              | Client                       | Notes
-------------|-----------------------|----------------------------|------------------------------|-------------------------------------------
Grok (xAI)   | XAI_API_KEY           | grok-4                     | openai SDK + baseURL         | DEFAULT for all generation tasks
OpenAI       | OPENAI_API_KEY        | gpt-4o (formatter: gpt-4o) | openai SDK                   | Used internally for format-text
Anthropic    | ANTHROPIC_API_KEY     | claude-haiku-4-5           | @anthropic-ai/sdk            | Available on request
DeepSeek     | DEEPSEEK_API_KEY      | deepseek-chat              | fetch (api.deepseek.com)     | Available on request
Perplexity   | PERPLEXITY_API_KEY    | sonar                      | fetch (api.perplexity.ai)    | Available on request
Azure TTS    | AZURE_SPEECH_KEY      | (alloy host, nova guest)   | Azure Cognitive Services     | Podcast voice synthesis
             | AZURE_SPEECH_REGION   |                            |                              |

Provider selection: every modal exposes a provider dropdown; the selected value is sent in the request body as `aiProvider`. Services that don't yet honor the parameter fall back to Grok.


PART 7: GENERATION PATTERNS

Pattern A — Single-Pass Generation (small content)
  Used by: summary-thesis, position-statement, dialectical-analysis
  Flow: selection → prompt → AI → modal display
  Time: 2–10s

Pattern B — Outline-Based Multi-Section Generation (large content)
  Used by: study-guide, structured-diagram, comparative-diagram, full-document, podcast, compare-contrast
  Flow:
    1. Calculate complexity / target length proportional to input
    2. Generate outline (sections / topics / argument structure)
    3. For each section: generate detailed content sequentially or in parallel
    4. Stitch into final structured output
  Time: 10s–2min depending on input length

Pattern C — Category-Based Generation (structured outputs)
  Used by: test-me (5 cats), two-doc-test (6 cats), question-set
  Flow:
    1. Generate outline
    2. For each category: generate N questions (with retry/fallback for parse errors)
    3. Total questions = sum across categories

Pattern D — Two-Pass Pipeline (full-document rewrite)
  Used by: generate-full-document
  Flow: generate strict outline → expand to full document in same request → return both
  No mid-pipeline user confirmation.

Pattern E — Script + Audio Pipeline (podcast)
  Used by: generate-podcast, two-doc podcast
  Flow:
    1. Multi-section script generation (3–5 sections, 20–90 exchanges proportional)
    2. SSML construction with voice tags (alloy/host, nova/guest)
    3. Azure TTS synthesis → MP3 → download URL


PART 8: SYSTEM DIAGNOSTIC

The Diagnostic page (/diagnostic) runs a 27-check end-to-end self-test in three categories:

SYSTEM (10 checks)
  - DATABASE_URL set
  - Database connection (SELECT 1)
  - Documents table reachable
  - Each provider's env var present (XAI, OpenAI, Anthropic, DeepSeek, Perplexity)
  - Azure TTS credentials present (key + region)

AI PROVIDERS (5 checks) — live "say OK" pings (5 tokens each, ~free)
  - Grok (xAI)
  - OpenAI
  - Anthropic
  - DeepSeek
  - Perplexity

FUNCTIONAL (12 checks) — real HTTP calls to own endpoints
  - POST /api/documents/create-from-text
  - GET  /api/documents/:id
  - GET  /api/documents
  - POST /api/format-text
  - POST /api/chat/selection           (Grok plumbing)
  - POST /api/summary-thesis
  - POST /api/study-guide
  - POST /api/generate-test
  - POST /api/generate-strict-outline
  - POST /api/compare-contrast         (reachability/validation only — full run is 2 min)
  - GET  /api/compare/messages/:sessionId
  - GET  /api/auth/me                  (200 or 401 are both passes)

Each check has a 45s timeout. Total run: ~50–60s. Report shows pass/fail/warn/skip with per-check timing and detail.

Engine: server/services/diagnosticsService.ts → POST /api/diagnostics/run
UI:    client/src/pages/diagnostic.tsx, accessible from a "Diagnostic" button in every page header.


PART 9: STORAGE & PERSISTENCE PRINCIPLES

- All persistent state lives in Neon PostgreSQL through Drizzle ORM. No SQLite, no local JSON databases, no Replit Key-Value.
- File uploads land in /uploads (server-side) and are also stored as text content in the documents table.
- Generated artifacts (DOCX exports, podcast MP3s) land in /downloads with a UUID-based filename and are served via dedicated GET endpoints.
- Auth uses session cookies; password storage is bcrypt-hashed in the users table.
- Comparison and chat sessions are persisted so multi-turn conversations survive reloads.


PART 10: WORKFLOWS & DEPLOYMENT

- Dev: `npm run dev` (NODE_ENV=development tsx server/index.ts) — Express + Vite middleware on port 5000.
- Build: `npm run build` — Vite builds client; esbuild bundles server to dist/.
- Start (prod): `npm run start` — node dist/index.js.
- Schema push: `npm run db:push` (or `db:push --force` for non-interactive).
- TypeScript check: `npm run check`.

ENVIRONMENT VARIABLES (all configured via Replit Secrets)
  DATABASE_URL          - Neon PostgreSQL connection string
  XAI_API_KEY           - Grok (default provider) — REQUIRED for full functionality
  OPENAI_API_KEY        - Used by Formatter and as fallback
  ANTHROPIC_API_KEY     - Optional alternative provider
  DEEPSEEK_API_KEY      - Optional alternative provider
  PERPLEXITY_API_KEY    - Optional alternative provider
  AZURE_SPEECH_KEY      - Required for podcast audio synthesis
  AZURE_SPEECH_REGION   - Required for podcast audio synthesis
  STRIPE_SECRET_KEY     - Optional, for credit purchases
  SENDGRID_API_KEY      - Optional, for email (stub currently)


PART 11: ROUTING MAP

Frontend routes (wouter, client/src/App.tsx)
  /            → Home (single-document workspace)
  /compare     → Compare (two-document workspace)
  /formatter   → Document Formatter
  /diagnostic  → System Diagnostic console
  *            → NotFound (404)

Cross-page navigation: every page header includes consistent buttons — Diagnostic, Compare Docs / Single Document, Formatter, plus context-sensitive actions (Upload, Start Fresh, Clear All, Auth).


PART 12: DESIGN CONVENTIONS

- React 18 + TypeScript, no class components.
- Routing via wouter (Link / useLocation).
- Server state via TanStack Query v5 (object-form only).
- Forms via shadcn `useForm` + `zodResolver` + drizzle-zod insert schemas.
- UI built on Radix UI primitives styled with Tailwind + shadcn conventions.
- Icons from lucide-react.
- Math rendering: KaTeX primary, MathJax fallback for complex expressions.
- Document rendering via iframe for stability and CSS isolation.
- Modal scrolling: DialogContent uses CSS grid; wrap content in `flex flex-col max-h-[85vh] overflow-hidden` and use `overflow-y-auto` with `maxHeight: calc(85vh - 80px)` for scrollable bodies.
- HTML content in two-doc mode must be passed through `cleanHtmlText()` before being sent to AI endpoints.
- Never use `document.createElement` in components that receive a `document` prop — always use `window.document` to avoid prop shadowing.
- Every interactive element gets a `data-testid` attribute following `{action}-{target}` or `{type}-{content}` naming.


PART 13: ENFORCEMENT INVARIANTS

These invariants are checked by the Diagnostic and enforced by the codebase:

- The database MUST be Neon PostgreSQL via DATABASE_URL. No Replit Key-Value, no SQLite, no local JSON databases.
- Grok (xAI) is the DEFAULT provider. Other providers are opt-in per request.
- Every AI-generation tool MUST expose a provider selector in its UI.
- Long-form generators MUST scale output to input length (tests, podcasts, outlines).
- Two-document features MUST run inputs through `cleanHtmlText()` before any AI call.
- Full Document Rewrite MUST execute outline + full-document in one pass with no mid-pipeline user prompt.
- The Diagnostic MUST be reachable from every page header and MUST return within ~60 seconds for the standard run.
- Generated artifacts (DOCX, MP3) MUST be downloadable from the modal that produced them.
