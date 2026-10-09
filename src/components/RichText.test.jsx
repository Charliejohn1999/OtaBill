import React from "react";
import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import { RichText } from "./RichText.jsx";

describe("Otarie text rendering", () => {
  it("renders paragraphs, lists and bold without raw HTML", () => {
    const html = renderToString(<RichText text={"Tu as **2 factures** en retard :\n- F-2026-0007\n- F-2026-0009\n\n<img src=x onerror=alert(1)>"} />);
    expect(html).toContain("<strong>2 factures</strong>");
    expect(html).toContain("<ul><li>F-2026-0007</li><li>F-2026-0009</li></ul>");
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;img");
  });
});
