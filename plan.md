# AI Tutor implementation plan

## Product approach
Build the first usable slice of the documented React + Vite AI Tutor as a calm, high-signal learning workspace. The landing page creates a clear path into authentication, the auth view is deliberately lightweight for the prototype, and the dashboard makes chat the primary surface while keeping visible progress, the lesson path, and conversation history close at hand.

## Design

### Design movement
Editorial study-desk interface: warm paper surfaces, ink-like type, and confident cobalt accents arranged as a vertical learning journey rather than a generic SaaS grid.

### Core principles
- Conversation is the hero: the composer and message thread get the strongest visual weight.
- Progress feels earned: XP, streaks, and lesson steps appear as tangible, legible signals.
- Warmth without noise: ivory, navy, and a single citrus accent keep the app friendly and focused.
- Small moments of feedback reinforce momentum after every interaction.

### Color philosophy
The off-white canvas feels like a well-used notebook; deep ink gives the workspace seriousness; cobalt is the ownable action color for learning momentum; tangerine is reserved for streaks, rewards, and moments of energy.

### Layout paradigm
A rail-and-canvas workspace: a compact left rail gives orientation, the chat canvas is a tall reading surface, and a slim right utility rail turns progress into an always-visible side note. On smaller screens, the rails collapse into stacked sections.

### Signature elements
- A cobalt vertical lesson path with glowing progress nodes.
- Soft paper cards with subtle grain-like gradients and ink borders.
- Tiny “thinking” status lines and reward toasts that make the agent feel present.

### Interaction philosophy
Actions should read as low-friction study moves. Mode switching is immediate and understandable, sending a message always produces a visible progress response, and locked lessons explain what to do next instead of feeling like dead ends.

### Animation
Use restrained ease-out motion: cards lift 4px on hover, the lesson path draws in from top to bottom, and new messages fade/slide into the thread. Avoid looping motion except for the small live-status dots.

### Typography system
Use a serif display face for headlines and lesson titles paired with a clean sans-serif body for controls and chat. Headline scale is expressive but never oversized; labels use compact uppercase tracking.

### Brand essence
The conversational tutor for students who learn by explaining. Personality: curious, grounded, encouraging.

### Brand voice
Headlines are direct and warm; CTAs are action-led and specific.
- “Make the idea make sense.”
- “Explain it back to me.”

### Wordmark & logo
A compact open-book mark made from two offset cobalt strokes beside the wordmark “arc / tutor”; the slash signals a two-way conversation between teacher and learner.

### Signature brand color
Cobalt blue `#3154D8`.

## Project structure
- `client/src/pages/Home.tsx`: landing page and dashboard interaction shell for the current vertical slice.
- `client/src/pages/Auth.tsx`: lightweight registration/login transition into the workspace.
- `client/src/pages/Dashboard.tsx`: chat, role toggle, conversations, lesson path, progress widgets, and local XP updates.
- `client/src/App.tsx`: route composition and shared providers.
- `client/src/index.css`: global design tokens and responsive layout rules.
- `public/manus-routes.json`: source route manifest for `/`, `/auth`, and `/dashboard`.
- `server/` and `drizzle/`: preserved managed full-stack foundation for later persistence, auth, streaming, and agent orchestration.
