---
name: otabill-design
description: Use this skill to generate well-branded interfaces and assets for OtaBill, either for production or throwaway prototypes/mocks/etc. Contains essential design guidelines, colors, type, fonts, assets, the Otarie IA mascot, and UI kit components for prototyping.
user-invocable: true
---

Read the README.md file within this skill, and explore the other available files.

OtaBill is a calm, premium invoicing & quoting platform with an AI copilot, **Otarie IA**. The system covers light + dark mode, tokens (`styles.css` + `tokens/`), React components (`components/`), the mascot orb, and full UI kits (`ui_kits/`).

If creating visual artifacts (slides, mocks, throwaway prototypes, etc), copy assets out and create static HTML files for the user to view — link `styles.css`, load `_ds_bundle.js`, and read components from `window.OtaBillDesignSystem_6d1178`. If working on production code, copy assets and read the rules here to become an expert in designing with this brand.

Key rules to honor: sentence case everywhere; reserve the warm coral→pink gradient strictly for AI/Otarie moments; teal is the primary; compose from cards, not dense tables; tabular mono for all amounts; no emoji; the mascot stays abstract (no face) and only appears for real AI moments. See README.md → CONTENT FUNDAMENTALS, VISUAL FOUNDATIONS, ICONOGRAPHY.

If the user invokes this skill without any other guidance, ask them what they want to build or design, ask some questions, and act as an expert designer who outputs HTML artifacts _or_ production code, depending on the need.
