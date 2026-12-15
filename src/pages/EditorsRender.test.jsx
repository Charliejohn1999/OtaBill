import React from "react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { renderToString } from "react-dom/server";

const clients = [{ id: "client-1", name: "Client SA", city: "Lausanne" }];
const quote = {
  id: "devis-1",
  number: "D-2026-0001",
  clientId: "client-1",
  status: "brouillon",
  date: "2026-07-10",
  amount: 1200,
  lines: [{ label: "Audit", description: "", qty: 1, price: 1200, unit: "hour" }],
};
const invoice = {
  id: "facture-1",
  number: "F-2026-0001",
  clientId: "client-1",
  status: "impayé",
  date: "2026-07-10",
  amount: 1200,
  lines: [{ label: "Audit", description: "", qty: 1, price: 1200, unit: "hour" }],
};

describe("document editors render", () => {
  let DevisEditor;
  let FactureEditor;

  beforeAll(async () => {
    Object.defineProperty(globalThis, "localStorage", {
      value: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
      configurable: true,
    });
    ({ DevisEditor } = await import("./DevisEditor.jsx"));
    ({ FactureEditor } = await import("./FactureEditor.jsx"));
  });

  it("renders the quote editor without crashing", () => {
    const html = renderToString(
      <DevisEditor
        go={vi.fn()}
        toast={vi.fn()}
        id="devis-1"
        clients={clients}
        devis={[quote]}
        onSave={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    expect(html).toContain("Édition du devis");
  });

  it("renders a new quote editor with an ISO issue date", () => {
    const html = renderToString(
      <DevisEditor
        go={vi.fn()}
        toast={vi.fn()}
        clients={clients}
        devis={[]}
        onSave={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    expect(html).toContain("Édition du devis");
    expect(html).toMatch(/type="date"[^>]+value="\d{4}-\d{2}-\d{2}"/);
  });

  it("renders the invoice editor without crashing", () => {
    const html = renderToString(
      <FactureEditor
        go={vi.fn()}
        toast={vi.fn()}
        id="facture-1"
        clients={clients}
        devis={[quote]}
        factures={[invoice]}
        onSave={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    expect(html).toContain("Édition de la facture");
  });

  it("renders a new invoice as a draft with an explicit issue action", () => {
    const html = renderToString(
      <FactureEditor
        go={vi.fn()}
        toast={vi.fn()}
        clients={clients}
        devis={[]}
        factures={[]}
        onSave={vi.fn()}
        onIssue={vi.fn()}
        onSend={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    expect(html).toContain("Brouillon");
    expect(html).toContain("Émettre");
    expect(html).not.toContain(">Envoyer<");
  });

  it("renders an issued invoice as immutable and sendable", () => {
    const html = renderToString(
      <FactureEditor
        go={vi.fn()}
        toast={vi.fn()}
        id="facture-1"
        clients={clients}
        devis={[]}
        factures={[{ ...invoice, status: "envoyée", issuedAt: "2026-07-12T10:00:00.000Z" }]}
        onSave={vi.fn()}
        onIssue={vi.fn()}
        onSend={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    expect(html).toContain("Facture émise");
    // Déjà envoyée : l'action principale devient la relance.
    expect(html).toContain("Relancer");
    expect(html).not.toContain(">Enregistrer<");
    // Le formulaire d'une facture émise est en lecture seule.
    expect(html).toMatch(/<fieldset[^>]*disabled/);
  });

  it("offers to send a freshly issued invoice and to record its payment", () => {
    const html = renderToString(
      <FactureEditor
        go={vi.fn()}
        toast={vi.fn()}
        id="facture-1"
        clients={clients}
        devis={[]}
        factures={[{ ...invoice, status: "émise", issuedAt: "2026-07-12T10:00:00.000Z", dueDate: "2099-01-01T00:00:00.000Z" }]}
        onSave={vi.fn()}
        onSend={vi.fn()}
        onUpdateStatus={vi.fn()}
      />,
    );

    expect(html).toContain("Envoyer");
    expect(html).not.toContain("Relancer");
    expect(html).toContain("Marquer payée");
    expect(html).toContain("Due le 1 janv. 2099.");
  });

  it("shows the due date of a draft invoice in the main section", () => {
    const html = renderToString(
      <FactureEditor go={vi.fn()} toast={vi.fn()} clients={clients} devis={[]} factures={[]} onSave={vi.fn()} onIssue={vi.fn()} />,
    );
    expect(html).toContain('id="facture-due-mode"');
    expect(html).not.toContain("Marquer payée");
  });

  it("drives the quote status from actions, not from a field", () => {
    const html = renderToString(
      <DevisEditor go={vi.fn()} toast={vi.fn()} id="devis-1" clients={clients} devis={[quote]} onSave={vi.fn()} onSend={vi.fn()} onUpdateStatus={vi.fn()} onDelete={vi.fn()} />,
    );
    expect(html).not.toContain('aria-label="Statut du document"');
    expect(html).toContain("Envoyer");
    expect(html).toContain('aria-label="Plus d&#x27;actions"');
    expect(html).not.toContain("Supprimer ce devis");
  });

  it("freezes an accepted quote and leads to its invoice", () => {
    const accepted = { ...quote, status: "accepté" };
    const html = renderToString(
      <DevisEditor go={vi.fn()} toast={vi.fn()} id="devis-1" clients={clients} devis={[accepted]} factures={[]} onSave={vi.fn()} onSend={vi.fn()} />,
    );
    expect(html).toContain("Devis accepté");
    expect(html).toContain("Créer la facture");
    expect(html).toMatch(/<fieldset[^>]*disabled/);
    expect(html).not.toContain(">Enregistrer<");

    const invoiced = renderToString(
      <DevisEditor go={vi.fn()} toast={vi.fn()} id="devis-1" clients={clients} devis={[accepted]} factures={[{ ...invoice, fromDevis: "devis-1" }]} onSave={vi.fn()} />,
    );
    expect(invoiced).toContain("Voir la facture");
    expect(invoiced).toMatch(/facturé par (<!-- -->)?F-2026-0001/);

    // Tant que la facture est un brouillon, elle n'a pas de numéro à citer.
    const drafted = renderToString(
      <DevisEditor go={vi.fn()} toast={vi.fn()} id="devis-1" clients={clients} devis={[accepted]} factures={[{ ...invoice, number: "", status: "brouillon", issuedAt: null, fromDevis: "devis-1" }]} onSave={vi.fn()} />,
    );
    expect(drafted).toContain("Sa facture est en brouillon.");
    expect(drafted).not.toContain("facturé par");
  });
});
