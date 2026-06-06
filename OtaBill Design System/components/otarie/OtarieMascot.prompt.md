The Otarie IA brand character — the literal mascot (sea lion), distinct from the abstract `<OtarieOrb>`. Use it for brand moments: onboarding, empty/success states, the AI workspace, full-screen loaders.

```jsx
<OtarieMascot size={180} state="idle" />
<OtarieMascot size={140} state="generating" />        {/* integrated progress + sparks */}
<OtarieMascot size={120} variant="head" wave />        {/* head/bust waving hello */}
```

States: `idle` · `thinking` · `working` · `generating` · `success` · `error`. Each keeps the same silhouette; only the eyes, mouth and small props change.

Variants:
- `full` (default) — the whole figure. Best at 120px+; great for empty states, loaders and the assistant panel.
- `head` — head + shoulders bust. Best for avatars and tight chrome; add `wave` for a hello.

Rules:
- Reserve for real brand/AI moments — never generic decoration (same discipline as the AI sunset gradient).
- Pair with a short status line ("Otarie rédige votre devis…").
- It breathes and blinks on its own and respects `prefers-reduced-motion`.
- On dark surfaces, give it a little breathing room or a faint halo — the marine body can blend into deep navy.
- The mascot shares its DNA with the logo (`assets/logo/otarie-mark.svg`): round head, whiskers, little wave. Keep them consistent.

Branded loaders (swim / wave / bubbles) live in `assets/mascot/otarie.css` as `.ota-swim`, `.ota-wave`, `.ota-bubbles`.
