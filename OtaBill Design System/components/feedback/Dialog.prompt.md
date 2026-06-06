Modal for confirmations and focused tasks.

```jsx
<Dialog title="Delete invoice?" description="This can't be undone." onClose={close}
  footer={<><Button variant="ghost" onClick={close}>Cancel</Button><Button variant="danger">Delete</Button></>}>
  Invoice #INV-1043 will be permanently removed.
</Dialog>
```