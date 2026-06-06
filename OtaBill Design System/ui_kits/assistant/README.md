# UI kit — Otarie IA workspace

The AI workspace: a conversation that produces real artifacts. Otarie drafts quotes, creates clients and assembles documents inline; the user reviews and approves. Generation shows live mascot states (thinking → generating).

**Files**
- `index.html` — interactive mount (active nav = Otarie IA).
- `AssistantWorkspace.jsx` — message thread with user/AI bubbles, inline **QuoteDraft** action card (line items + Use/Edit/Regenerate), suggestion chips, the `AiPromptBar` composer, and a right rail of generated drafts + an Otarie tip.

Try it: click a suggestion chip or type a prompt and send — Otarie "thinks", then "generates", then appends a quote draft. Canned response; wire to a real model for production.

**Composes:** AiPromptBar, OtarieOrb, Avatar, Badge, Button, Card.