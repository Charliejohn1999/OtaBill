The Otarie IA composer — the front door to every AI flow.

```jsx
<AiPromptBar value={q} onChange={setQ} onSubmit={ask}
  orb={<OtarieOrb size={28} state={busy ? "thinking" : "idle"} />} />
```

Enter submits, Shift+Enter newlines. Pair the orb's state with your request lifecycle.