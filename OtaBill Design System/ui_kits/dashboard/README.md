# UI kit — Dashboard

OtaBill's business-activity overview. Replaces generic accounting dashboards with a calm, card-based view of what matters: revenue, outstanding/overdue amounts, quote & invoice status, recent activity, and proactive Otarie IA suggestions.

**Files**
- `index.html` — interactive mount (AppShell + Dashboard, light/dark toggle, cross-kit nav).
- `Dashboard.jsx` — KPI row (StatCard), revenue area chart (inline SVG, on-brand), quote/invoice status bars, recent activity list, and an "Otarie suggests" card with AI actions.

**Composes:** StatCard, Card, Badge, Avatar, Button, Tabs, OtarieOrb + the shared `AppShell`.

Charts are lightweight inline SVG using `--chart-*` tokens — no chart library. Swap the sample arrays for real data.