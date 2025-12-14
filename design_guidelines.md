# Living Book Creator - Design Guidelines

## Design Approach
**System Selected:** Linear/Notion-inspired productivity design
**Rationale:** Information-dense study tool requiring clarity, hierarchy, and professional polish. Users need to focus on content while accessing powerful AI features seamlessly.

## Core Design Elements

### Typography
- **Headings:** Inter (600-700 weight), sizes: 32/24/20/16px
- **Body:** Inter (400-500), 14-16px for readability
- **Code/Monospace:** JetBrains Mono for file names, technical details

### Layout System
**Spacing Units:** Tailwind 2, 4, 6, 8, 12, 16 (e.g., p-4, gap-6, mt-8)
- Tight spacing (2-4) for inline elements, form groups
- Medium (6-8) for card padding, section spacing  
- Large (12-16) for page margins, major sections

### Component Library

**Document Viewer (Main Canvas)**
- Full-height split view: Document left (60%), Tools right (40%)
- Document area: White background, subtle shadow, rounded corners (rounded-lg)
- Text selection highlight with subtle accent glow
- Floating toolbar on selection with action buttons

**Collapsible Chat Panel**
- Slides from right edge, overlay on mobile, pushes content on desktop
- Width: 400px desktop, full-width mobile
- Header: Question input field, collapse button
- Message list: User messages (right-aligned, subtle background), AI responses (left-aligned, border)
- Auto-scroll to latest, typing indicators

**Cards System**
- Study materials grid: 2-3 columns desktop, 1 mobile
- Card structure: Icon/thumbnail top, title (font-semibold), description, action footer
- Hover: Subtle lift (shadow-lg transition)
- Examples: "Study Guide," "Podcast Script," "Practice Test"

**Question Set Interface**
- Question list: Numbered items with expand/collapse
- Batch generation: Progress indicator, queue status
- Answer display: Expandable accordion with rich formatting support

**Document Upload Zone**
- Dashed border, center-aligned icon + text
- Drag-and-drop active state: Solid border, background shift
- Supported formats badge row underneath

**Modals**
- Centered overlay with backdrop blur
- Max-width: 600px standard, 900px for rich content
- Structure: Header with close (×), content area, action footer
- Enter/exit: Fade + scale animation (200ms)

**Navigation**
- Top bar: Logo left, document name center, user menu right
- Sidebar (optional): Library, Recent, Settings (icons + labels)
- Breadcrumb for multi-document navigation

**Forms & Inputs**
- Input fields: Border style, focus ring, consistent height (h-10/h-12)
- Buttons: Primary (filled), Secondary (bordered), Ghost (text-only)
- File upload button with icon prefix, truncated filename display

### Buttons on Images
- Backdrop blur (backdrop-blur-md), semi-transparent background
- White text with subtle shadow for readability
- No custom hover states - default button styling handles all contexts

## Images

**Hero Section:** Yes - Large hero image
- **Description:** Bright, modern workspace scene showing an open book/document with laptop, warm natural lighting, subtle depth of field. Conveys focus and learning.
- **Placement:** Full-width hero section, 60vh height, overlay gradient (bottom to top, dark to transparent)
- **Text Overlay:** Centered heading "Transform Your Documents Into Interactive Study Experiences" + CTA buttons with backdrop blur

**Feature Illustrations (Optional):**
- Document upload: Abstract illustration of files flowing into system
- AI interaction: Clean iconography showing question → answer flow
- Study materials: Visual representations of guides, tests, podcasts (icons/simple graphics)

## Layout Structure

**Marketing/Landing Page:**
1. Hero (image-based, described above)
2. Feature Grid (3 columns): Upload, Analyze, Generate
3. Interactive Demo Preview: Screenshot/mockup of document viewer in action
4. Use Cases: 2-column layout (Students, Professionals, Researchers)
5. Testimonials: 3-card grid with quotes
6. CTA Section: Centered, gradient background, prominent signup

**Application Interface:**
- App header (fixed top)
- Main workspace: Document viewer + side panel layout
- Footer: Minimal utility links only when needed

## Animations
- Smooth panel slide-ins (300ms ease)
- Card hover lifts (150ms)
- Modal fade/scale
- Keep minimal - focus on content, not distraction