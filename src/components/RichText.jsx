import React from "react";

// Texte d'Otarie : paragraphes, listes et gras, rendus sans HTML brut.
function inline(text, keyBase) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => (part.startsWith("**") && part.endsWith("**") && part.length > 4
    ? <strong key={`${keyBase}-${i}`}>{part.slice(2, -2)}</strong>
    : <React.Fragment key={`${keyBase}-${i}`}>{part}</React.Fragment>));
}

export function RichText({ text }) {
  const blocks = [];
  let list = null;
  text.split("\n").forEach((raw, index) => {
    const line = raw.trimEnd();
    const bullet = line.match(/^\s*[-*•]\s+(.*)$/);
    const numbered = line.match(/^\s*\d+[.)]\s+(.*)$/);
    if (bullet || numbered) {
      const type = bullet ? "ul" : "ol";
      if (!list || list.type !== type) { list = { type, items: [] }; blocks.push(list); }
      list.items.push((bullet || numbered)[1]);
      return;
    }
    list = null;
    if (!line.trim()) { blocks.push({ type: "gap" }); return; }
    const last = blocks[blocks.length - 1];
    if (last?.type === "p") last.lines.push(line); else blocks.push({ type: "p", lines: [line], key: index });
  });
  return blocks.filter((b) => b.type !== "gap").map((block, i) => {
    if (block.type === "p") {
      return <p key={i}>{block.lines.map((l, j) => <React.Fragment key={j}>{j > 0 && <br />}{inline(l, `${i}-${j}`)}</React.Fragment>)}</p>;
    }
    const Tag = block.type;
    return <Tag key={i}>{block.items.map((item, j) => <li key={j}>{inline(item, `${i}-${j}`)}</li>)}</Tag>;
  });
}
