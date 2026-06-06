Single-line text field. Pass `label`/`hint` for full form fields, or use bare for inline/search inputs.

```jsx
<Input label="Company name" placeholder="Acme Studio" required />
<Input placeholder="Search clients…" iconLeft={<i data-lucide="search" />} />
<Input label="Email" error="Enter a valid email" defaultValue="bad@" />
```

Props: label, hint, error, required, iconLeft, iconRight, size (sm/md/lg).