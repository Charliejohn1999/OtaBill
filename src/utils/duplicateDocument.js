// Duplication d'un devis ou d'une facture.
//
// La copie n'est jamais créée directement en base : elle ouvre un éditeur
// pré-rempli (location.state.prefill) et passe ensuite par la création
// normale (numéro attribué à l'enregistrement, brouillon, contrôles TVA).
// Seul le contenu est repris : client, lignes, conditions, mentions, objet et
// apparence. Numéro, dates, statut, paiement, pièces jointes, envois, liens
// publics et lien vers le devis source restent propres à l'original.

export function canDuplicate(kind, doc) {
  if (!doc?.id) return false;
  // Un avoir n'a de sens que rattaché à sa facture d'origine.
  return !(kind === "factures" && doc.kind === "CREDIT_NOTE");
}

function copyLines(lines = []) {
  return lines.map((l) => ({
    label: l.label || "",
    description: l.description || "",
    qty: Number(l.qty),
    price: Number(l.price),
    unit: l.unit,
    vatRateCode: l.vatRateCode || null,
  }));
}

export function buildDuplicatePrefill(kind, doc) {
  const common = {
    duplicateOf: doc.number || "",
    clientId: doc.clientId || "",
    lines: copyLines(doc.lines),
    payment: doc.payment || "",
    legal: doc.legal || "",
    pdfSettings: doc.pdfSettings || null,
    subtitle: doc.subtitle || "",
  };
  if (kind === "devis") {
    // Une date de validité personnalisée appartient à l'original : la copie
    // repart sur la durée par défaut, recalculée depuis sa propre date.
    const validityMode = doc.validityMode && doc.validityMode !== "CUSTOM" ? doc.validityMode : "ONE_MONTH";
    return { ...common, validityMode };
  }
  // Même logique pour une échéance à date fixe.
  const dueMode = doc.dueMode && doc.dueMode !== "CUSTOM" ? doc.dueMode : "RECEPTION";
  return { ...common, showSubtitle: Boolean(doc.showSubtitle), dueMode };
}
