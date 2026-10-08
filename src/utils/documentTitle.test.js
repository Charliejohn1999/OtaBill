import { describe, expect, it } from "vitest";
import { documentTitle } from "./documentTitle";

describe("document title in lists", () => {
  it("prefers the subject when there is one", () => {
    expect(documentTitle({ subtitle: " Refonte du site ", lines: [{ label: "Atelier" }] })).toEqual({ title: "Refonte du site", more: 0 });
  });

  it("falls back to the first service and counts the others", () => {
    expect(documentTitle({ subtitle: "", lines: [{ label: "Atelier stratégie" }, { label: "Suivi" }, { label: " " }] }))
      .toEqual({ title: "Atelier stratégie", more: 1 });
    expect(documentTitle({ lines: [{ label: "Maintenance" }] })).toEqual({ title: "Maintenance", more: 0 });
  });

  it("says so when the document has no service yet", () => {
    expect(documentTitle({ lines: [] })).toEqual({ title: "Sans prestation", more: 0, empty: true });
  });
});
