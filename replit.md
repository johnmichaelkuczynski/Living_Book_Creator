# Living Book Creator

## Overview

Living Book Creator is a web application for streamlined document processing and AI-powered contextual analysis. It enables users to upload documents, select text, and interact with AI for questions and operations. The application supports various workflows including study, content generation (podcasts, rewrites), and advanced analytical features, aiming to provide comprehensive tools for document interaction.

## User Preferences

Preferred communication style: Simple, everyday language.

## Recent Changes

**July 6, 2026**:
- HARD LOGIN WALL: users who do not sign in with Google see nothing — App.tsx wraps all routes in an AuthGate that renders a full-page "Sign in with Google" screen when unauthenticated
- Server-side gate: `app.use("/api", requireLogin)` in routes.ts right after setupAuth; all /api routes 401 for anonymous users except the auth endpoints registered inside setupAuth (`/api/auth/*`, `/api/admin/visits`)
- New `/api/admin/analytics` endpoint in routes.ts (owner-only via isAdmin, canonical auth.ts untouched): login stats + graph series for last DAY, WEEK, MONTH, YEAR, ALL TIME plus the who-logged-in list
- Administrative page upgraded: 5 stat cards + 5 bar charts (day/week/month/year/all-time) + gmail/when table; 401 treated like 403 (sign-in prompt); owner-only "Administrative" button in home header
- Diagnostics fixed for the gate: internal HTTP probes forward the caller's session cookie (`runFullDiagnostic(baseUrl, cookie)`)

**July 5, 2026**:
- OPTIONAL Google login re-added using the owner's canonical `server/auth.ts` (verbatim from textsurgeonplus.xyz, only domain values changed to livingbookcreator.xyz). passport-google-oauth20 + express-session + connect-pg-simple sessions in the `user_sessions` table
- The app itself stays fully open — login is optional. Sign in/out buttons in home and compare headers via `client/src/hooks/use-auth.ts`
- `/api/admin/visits` is gated again: only johnmichaelkuczynski@gmail.com (isAdmin in server/auth.ts); /administrative shows a sign-in prompt on 403
- Schema: users.password now nullable; users gained google_id/email/display_name; legacy drizzle sessions table renamed to `legacy_user_sessions` (physical) so connect-pg-simple owns `user_sessions`
- Secrets: expects GOOGLE_LOGIN_CLIENT_ID/GOOGLE_LOGIN_CLIENT_SECRET (falls back to GOOGLE_OAUTH_* / GOOGLE_*); without them login is disabled but the app runs normally
- Callback path is `/auth/google/callback` (plus `/api/auth/google/callback` alias) — each domain used for login must be registered in the owner's Google Cloud Console

**July 4, 2026**:
- ALL LOGIN REMOVED per user request (superseded July 5 — optional login restored)

**December 27, 2025**:
- Added Structured Diagram feature: analyzes argumentative structure with main thesis, sub-theses, supporting arguments (with evidence/reasoning), auxiliary arguments, critiques/rebuttals, and concluding formulation
- Implemented structuredDiagramService.ts using outline-based multi-section generation pattern with complexity calculation
- Created StructuredDiagramModal.tsx with color-coded visual argument structure display
- Removed Cognitive Map feature entirely: deleted service files, modal component, and all UI references
- Cleaned up TextSelectionHandler and TextSelectionToolbar components

**December 26, 2025**:
- Overhauled single-document Test Me: proportional question counts (10-30 based on text length), 5 categories, scrollable interface
- Overhauled two-document Test Me: ~32 questions across 6 categories with retry/fallback logic
- Fixed single-document Podcast: multi-section generation (3-5 sections), proportional length (20-90 exchanges based on text), fixed download button bug
- All test interfaces now show all questions at once with scrollable view

## System Architecture

### Frontend
- **Framework**: React 18 with TypeScript
- **Routing**: Wouter
- **UI**: Radix UI components with shadcn/ui design system, styled with Tailwind CSS.
- **State Management**: TanStack Query (React Query)
- **Math Rendering**: KaTeX integration.
- **Document Viewing**: iframe-based viewers for stable rendering.

### Backend
- **Runtime**: Node.js with Express.js
- **Language**: TypeScript
- **File Processing**: Multer for PDF, DOCX, TXT uploads; Mammoth.js for text extraction and HTML formatting preservation.
- **AI Integration**: OpenAI GPT-4o, DeepSeek, Anthropic, Perplexity, and Grok for analysis and chat.
- **Audio Processing**: Generates SSML scripts for natural speech (e.g., "alloy" for HOST, "nova" for GUEST) for podcast generation.

### Data Storage
- **Database**: PostgreSQL with Drizzle ORM, hosted on Neon Database.
- **Schema Management**: Drizzle Kit for migrations.

### Core Features & Design Patterns
- **Document Processing Pipeline**: Manages file uploads, text extraction, math notation formatting, and storage while preserving document structure.
- **Text Selection System**: Allows users to highlight text for targeted AI analysis with auto-complete functionality for short documents.
- **Contextual AI Chat**: AI interactions are focused on the selected text.
- **Content Generation**: Includes comprehensive podcast generation (single, dialogue, custom modes) and content rewriting with custom instructions.
- **Study Tools**: Features include Study Guide generation, Test Me (customizable difficulty, varied question types for single and two-document modes), Suggested Readings, Thesis Deep-Dive, Dialectical Analysis, Position Statement Generators, and Structured Diagram (argumentative structure analysis).
- **Two-Document Comparison**: Supports side-by-side comparison with comprehensive dual-document functions including Test Me, Podcast generation, Compare & Contrast, Mentalities, Question Set, Create Dialogue, Rewrite, Synthesize, and Mind Map generation. All functions support auto-complete for short documents and manual text selection.
- **User Experience**: Employs a clean UI with a popup toolbar for text selection, toast notifications, and flexible input options. Chat input and content generation buttons are persistently accessible.
- **Credit System**: Implemented user authentication, credit tracking, and Stripe payment integration for AI operations.

## External Dependencies

- **@neondatabase/serverless**: PostgreSQL database connectivity.
- **drizzle-orm & drizzle-kit**: ORM and migration tools.
- **@tanstack/react-query**: Server state management.
- **multer**: File upload handling.
- **openai**: AI chat completions.
- **@radix-ui/***: UI component primitives.
- **tailwindcss**: CSS framework.
- **wouter**: React router.
- **KaTeX**: Math notation rendering.
- **html-react-parser**: HTML content rendering.
- **mammoth.js**: DOCX to HTML conversion.
- **mermaid.js**: Diagram generation.
- **docx**: DOCX file generation.
- **Microsoft Azure TTS**: Text-to-speech synthesis.
- **Vite**: Build tool.
- **DeepSeek, Anthropic, Perplexity, Grok (xAI)**: Additional AI providers.
- **Stripe**: Payment processing.