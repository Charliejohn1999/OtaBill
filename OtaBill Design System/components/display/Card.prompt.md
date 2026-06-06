The default surface. Build dashboards and panels from cards, not tables.

```jsx
<Card title="Recent activity" actions={<IconButton aria-label="More"><i data-lucide="more-horizontal" /></IconButton>}>
  …rows…
</Card>
<Card interactive elevation="raised">Clickable summary</Card>
```

Props: title, actions, footer, elevation (flat/sm/raised), padding (none/sm/md/lg), interactive.