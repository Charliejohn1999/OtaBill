import { expect, it } from "vitest";
import { validDocumentLines } from "./editorLines.js";

it("preserves named free services and removes placeholders or invalid prices", () => {
  const free = { label: "Installation offerte", price: 0, qty: 1 };
  const paid = { label: "Conseil", price: 100, qty: 1 };
  expect(validDocumentLines([free, paid, { label: "", price: 10 },
    { label: "Invalid", price: "abc" }, { label: "Negative", price: -1 }])).toEqual([free, paid]);
});
