# Living Book Creator

## Overview

Living Book Creator is a web application for streamlined document processing and AI-powered contextual analysis. It enables users to upload documents, select text, and interact with AI for questions and operations. The application supports various workflows including study, content generation (podcasts, rewrites), and advanced analytical features, aiming to provide comprehensive tools for document interaction.

## User Preferences

Preferred communication style: Simple, everyday language.

## Recent Changes

**July 4, 2026**:
- Removed Clerk entirely. Login is now direct Google OAuth 2.0 (hand-rolled authorization-code flow) using the owner's shared Google OAuth client (GOOGLE_OAUTH_CLIENT_ID/SECRET from Account Vault)
- Sessions: HMAC-signed httpOnly SameSite=Lax cookies (SESSION_SECRET), 30-day expiry
- Routes: GET /api/auth/google (302 to Google), GET /api/auth/google/callback (upsert user + login event + session), POST /api/auth/logout, GET /api/auth/me
- Admin page unchanged; server-side email gate (johnmichaelkuczynski@gmail.com) now checks the session
- Each domain's callback URL must be registered in the shared client's Authorized redirect URIs in Google Cloud Console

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