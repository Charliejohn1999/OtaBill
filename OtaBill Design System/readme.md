# OtaBill Design System

> Invoicing & quoting, made calm. The design language for OtaBill and its AI copilot, **Otarie IA**.

OtaBill is a modern invoicing and quoting platform for freelancers, consultants, agencies and small businesses. It pairs a clean billing workflow with **Otarie IA** — a smart business copilot that drafts quotes, creates clients and assembles documents. This system encodes the brand so any agent can build on-brand screens, components and assets.

**Design north star:** *"Stripe's precision meets Abby's friendliness, with a touch of Raycast and a calm, intelligent AI mascot."* Modern SaaS, friendly but professional, calm and trustworthy, premium without feeling corporate.

### Source & provenance
This system was authored from a written brand brief — **no existing codebase or Figma file** was provided. Everything here (palette, type pairing, mascot, components) is an original interpretation of that brief. If/when production code or a Figma library exists, reconcile against it and update this README.

- Inspiration references (not copied): Abby, Linear, Stripe Dashboard, Notion, Arc Browser, Raycast.
- **Substitutions flagged for your review** (see *Caveats* at the bottom): the **Geist** webfonts load from Google Fonts CDN (not self-hosted binaries); **Lucide** is used as the icon set; the **Otarie IA mascot** is an original abstract "intelligence orb," not supplied art.

---

## CONTENT FUNDAMENTALS — how OtaBill writes

The voice is **calm, helpful, intelligent and efficient** — a knowledgeable colleague, never a salesperson or a chirpy chatbot.

- **Person:** Speak to the user as **"you."** Otarie refers to itself sparingly in the third person ("Otarie drafted your quote") or first person in chat ("I've prepared a draft"). Never "we" for the AI.
- **Casing:** **Sentence case everywhere** — buttons, headings, menus, table headers. (`Create invoice`, not `Create Invoice`.) The product name is **OtaBill**; the assistant is **Otarie IA** (orb + name on first mention, "Otarie" thereafter).
- **Tone:** Plain, confident, warm. Short declarative sentences. Lead with the outcome ("Quote ready"), not the mechanism. Reassure during waits ("Otarie is matching line items to your last invoice").
- **Verbs:** Action-first and specific — *Create, Send, Draft, Duplicate, Mark as paid, Ask Otarie*. Avoid vague *Submit / OK / Manage*.
- **Numbers & money:** Always formatted with currency symbol and grouping (`€48,250.00`). Rendered in **tabular mono** so columns align. Dates are human (`12 Mar 2025`); IDs are mono (`INV-2025-0143`).
- **AI copy:** Frame Otarie as a **copilot, not a bot**. No "Hi! I'm a chatbot 🤖", no exclamation spam. Offer drafts the user reviews and approves; make it clear they're in control ("Review draft", "Use this quote", "Edit before sending").
- **Empty & error states:** Friendly and constructive, never blaming. ("No quotes yet — ask Otarie to draft your first one.") Errors say what happened and the next step.
- **Emoji:** **Not used** in product UI. Personality comes from the mascot, motion and color — not emoji.
- **Length:** Ruthlessly concise. A button is 1–3 words; a toast title 2–4; helper text one line.

**Examples**
- Button: `Create invoice` · `Ask Otarie` · `Mark as paid` · `Download PDF`
- Toast: *"Quote ready — Otarie drafted Q-2025-014."*
- Empty: *"Nothing overdue. Nice and tidy."*
- Loading: *"Drafting your quote…"* with the generating orb.

---

## VISUAL FOUNDATIONS

**Overall vibe.** Crisp and airy with a faint cool tint. Generous negative space, soft elevation, confident typography, restrained color. The canvas does the quiet work; color is spent on meaning (brand, status, AI).

**Color.**
- **Primary — OtaBill Teal** (`--brand` `#0E9C8A`): calm, trustworthy, ocean-leaning (a nod to *Otarie*, the sea lion). Used for primary actions, active nav, selection, focus, key data series. Full 50→900 ramp.
- **Neutrals — cool slate:** a slightly blue-cool gray family for text, borders and surfaces (Linear-like precision). Text strong → muted → subtle; borders are hairline-light.
- **Otarie IA accent — warm sunset gradient** (`--ai-grad`, coral `#FF9E6B` → pink `#FF5470`): **reserved exclusively for AI moments** — the abstract orb, AI buttons, generation progress, AI-tagged items. The warm-on-cool contrast is the signature move; do not use it as a generic decorative gradient.
- **Otarie brand character — ocean blues** (navy `#173461` + electric `#2E6BFF` + sky `#39A9FF` + off-white): the palette of the **mascot, the logo and the branded loaders only** (tokens `--ota-*`, defined in `tokens/colors.css`). It lives *alongside* the teal product palette — never replacing it. Teal = product UI; ocean blue = brand character & logo.
- **Semantic:** success (green), warning (amber), danger (red), info (blue), each with an `-fg` text tone and a `-subtle` background tint.
- **Data-viz:** a 6-hue categorical set (`--chart-1..6`) led by teal and coral so charts feel on-brand.

**Backgrounds.** Flat, near-white app canvas (`--bg-app` `#F7F9FB`); white cards. **No photographic or full-bleed imagery in the app chrome**, no noise/grain, no busy patterns. The only gradients are (a) the Otarie accent and (b) the logo mark. Dark mode swaps to deep slate (`#0B0E12` canvas, `#14191F` cards).

**Typography.** **Geist** (sans) for everything UI + display; **Geist Mono** for amounts, IDs and code. Tight negative tracking on large sizes, semibold (600) for headings, medium (500) for controls/labels, regular (400) for body. Numerals are tabular. Scale runs display 36 → h1 28 → … → caption 12; KPI "metric" size 32 in mono.

**Spacing & layout.** 4px base grid (`--space-*`). Desktop-first: fixed **248px sidebar** + **60px top bar**, content max ~1280px. Compose from **cards, not dense tables** — when tabular data is needed it lives inside a card with airy 12–14px row padding and hairline dividers.

**Corner radii.** Balanced and friendly: **8px** controls (buttons, inputs, selects), **12px** cards/panels, **16px** modals, **pill** for chips/tags/avatars/toggles.

**Borders & dividers.** Hairline 1px, very light (`--border` `#E5E9ED`). Cards use a subtle border *and* a soft shadow. Inner hairline (`--hairline`) keeps edges crisp on tinted swatches.

**Elevation / shadows.** Soft, layered, low-contrast — premium not heavy. Five steps xs→xl, each a two-layer ambient shadow. Cards sit at `sm`; menus/popovers at `md`–`lg`; modals at `xl`. Dark mode deepens ambient shadow and adds a 1px top highlight on raised surfaces.

**Transparency & blur.** Sparingly: modal overlays use a dark scrim + light 2px blur; the AI accent has soft tinted-glass surfaces (`--ai-grad-soft`). No frosted-glass everywhere.

**Motion.** Calm and confident. Entrances ease-out (`cubic-bezier(0.22,1,0.36,1)`), 120–320ms. **No bounce, no spring** on UI. Hover = subtle background/contrast shift; cards lift 2px. Press = 0.5px nudge down (buttons) — never aggressive shrink. The **mascot breathes** (slow scale 1→1.045) and never wiggles. All motion respects `prefers-reduced-motion`.

**Hover / press states.**
- Primary button: hover → darker teal (`--brand-hover`); press → `--brand-active` + 0.5px down.
- Secondary/ghost: hover → faint surface tint; press → slightly stronger tint.
- AI button: hover → `brightness(1.05)`; keeps its glow.
- Cards (interactive): hover → larger shadow + border-strong + 2px lift.

**Cards (the workhorse).** White surface, 12px radius, 1px light border, `--shadow-sm`. Optional header (title + actions, bottom divider) and a sunken footer. This is the default container for everything.

**Focus.** A 3px teal focus ring (`--focus-ring`) on `:focus-visible`, paired with the element's own border. Always visible, never removed.

---

## ICONOGRAPHY

- **Icon set: [Lucide](https://lucide.dev)** — clean, consistent 1.5–2px stroke icons that match the Linear/Raycast precision of the brand. *(Substitution flagged: no proprietary icon set was supplied; Lucide is the closest free match. Swap if a house set arrives.)*
- **Delivery:** in static HTML (cards, UI kits) load Lucide from CDN — `<script src="https://unpkg.com/lucide@latest/dist/umd/lucide.min.js"></script>` then `<i data-lucide="name"></i>` + `lucide.createIcons()`. In React, pass an icon node into component `icon*` props.
- **Sizing:** 16px inside buttons/inputs, 18px for standalone icon buttons, 20–24px for nav. Stroke matches text weight. Color inherits `currentColor` — default `--text-muted`, brand where active.
- **Emoji / unicode:** **not used** as iconography anywhere.
- **Brand marks:** SVG, in `assets/logo/`. **Official logo (since nov. 2026, used in the app, landing and favicon):** the OtaScout sea lion balancing a ball, recoloured for OtaBill (pine green `#0E7C5A` sea lion since dec. 2026, yellow `#FFB800` ball, ink `#0E1F3D` constructed lowercase wordmark « otabill »). `otarie-mark.svg` (white sea lion on a green tile), `otarie-symbol.svg` (sea lion alone), `otarie-lockup.svg` / `otarie-lockup-dark.svg` (symbol + wordmark, light/dark), `otarie-favicon.svg` (small-size cut, also exported as `public/favicon.ico` and `public/apple-touch-icon.png`). *(Legacy teal aperture marks `otabill-mark.svg` / `otabill-lockup*.svg` are kept for reference.)*
- **Otarie IA has two visual presences, by purpose:**
  - **`OtarieMascot`** — the literal character (sea lion: round head, big eyes, flippers, whiskers). Six states (`idle · thinking · working · generating · success · error`), `full` figure or `head`/bust + `wave`. Use for brand moments: onboarding, empty/success states, the AI workspace, full-screen loaders. Ocean-blue palette; shares its DNA with the logo.
  - **`OtarieOrb`** — the abstract intelligence orb (no face). Use inline and small, anywhere the AI is thinking/generating/speaking (buttons, chips, the composer). Warm sunset palette.
- **Branded loaders:** `.ota-swim` (Otarie swims across), `.ota-wave` (a tide rises), `.ota-bubbles` (bubbles fill) — in `assets/mascot/otarie.css`. Prefer these over a generic progress bar during AI generation.

---

## INDEX — what's in this system

**Foundations (root):**
- `styles.css` — the single entry point consumers link. Imports-only manifest.
- `tokens/` — `colors.css`, `typography.css`, `spacing.css`, `radii.css`, `shadows.css`, `motion.css`, `fonts.css`, `base.css`.
- `assets/logo/` — mark, lockup, mono lockup.
- `guidelines/foundations/` — specimen cards for the Design System tab (Colors, Type, Spacing, Brand).

**Components** (`components/<group>/` — React primitives; props in each `.d.ts`, usage in each `.prompt.md`):
- `forms/` — Button, IconButton, Input, Textarea, Select, Switch, Checkbox
- `display/` — Card, StatCard, Badge, Avatar, Tag
- `navigation/` — Tabs
- `feedback/` — Dialog, Toast, Tooltip, ProgressBar
- `otarie/` — **OtarieMascot** (the brand character), **OtarieOrb** (the abstract AI orb), **AiPromptBar** (the AI composer)

Mount in HTML via `const { Button } = window.OtaBillDesignSystem_6d1178` after loading `_ds_bundle.js`.

**UI kits** (`ui_kits/<product>/` — full-screen, interactive recreations):
- `dashboard/` — business activity overview (revenue, quotes, invoices, payments, recent activity, AI actions)
- `assistant/` — the Otarie IA workspace (conversation + actions, quote drafts, client creation, generation states)
- `invoicing/` — the quote/invoice editor with a live PDF preview and visual document settings

**Skill:** `SKILL.md` — makes this folder usable as a downloadable Claude Agent Skill.

---

## CAVEATS (please review)
1. **Fonts via CDN.** Geist & Geist Mono load from Google Fonts, not self-hosted `.woff2`. For offline/production reliability, drop the binaries into `tokens/fonts/` and replace the `@import` in `tokens/fonts.css` with `@font-face` rules.
2. **Icons = Lucide (substitution).** No proprietary set was provided. Confirm Lucide is acceptable or supply a house set.
3. **Otarie brand character & logo are original.** The `OtarieMascot` sea lion, the branded loaders and the Otarie logo marks were created from the brief (no supplied art). The earlier abstract `OtarieOrb` is kept for inline AI moments. Happy to iterate form, palette and motion.
4. **No source of truth.** Built from a written brief only — colors, type pairing and component details are interpretations. Reconcile against real product code/Figma when available.
