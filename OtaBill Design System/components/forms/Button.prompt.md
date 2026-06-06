Primary action control. Reach for it for any clickable action; use the `ai` variant exclusively for Otarie IA actions.

```jsx
<Button variant="primary">Create invoice</Button>
<Button variant="secondary" iconLeft={<i data-lucide="plus" />}>New client</Button>
<Button variant="ai" iconLeft={<OtarieOrb size={18} glow={false} />}>Ask Otarie</Button>
<Button variant="ghost">Cancel</Button>
<Button variant="danger">Delete</Button>
```

Variants: primary, secondary, ghost, danger, ai. Sizes: sm, md, lg. Supports `loading`, `fullWidth`, `iconLeft/iconRight`, and `as="a"`.