# UI kit — Invoice / quote editor

A two-pane editor with a **live PDF preview**. Document settings are visual toggles that update the preview instantly — no hidden config screens.

**Files**
- `index.html` — interactive mount (active nav = Invoices).
- `InvoiceEditor.jsx` — left: client/details, editable line items (add/remove), live totals, and a **Document settings** card (show logo, payment notes, VAT breakdown, mark-as-paid stamp, accent color). Right: a sticky A4 PDF preview that reflects every change in real time.

Editing line items and flipping settings updates both the totals and the preview. "Suggest items" is an Otarie entry point.

**Composes:** Card, Button, Input, Select, Switch, Badge, Avatar, Tabs, OtarieOrb.