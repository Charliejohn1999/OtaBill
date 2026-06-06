Section switcher.

```jsx
<Tabs variant="line" defaultValue="quotes" items={[
  { value:"all", label:"All" },
  { value:"quotes", label:"Quotes", count:8 },
  { value:"invoices", label:"Invoices", count:23 },
]} onChange={setTab} />
```

Variants: line (page nav), pill (compact in-card).