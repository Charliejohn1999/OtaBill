// Qui demande l'accès, tel que l'écran de consentement le présente.
//
// Le nom d'une application connectée est libre : n'importe qui peut
// enregistrer un client appelé « Claude ». Ce qui ne se falsifie pas, c'est
// l'endroit où l'accès est remis une fois accordé. L'écran met donc cette
// destination en titre et donne le nom pour ce qu'il est : une déclaration
// (audit de décembre 2026, IA-05).
export function consentIdentity(request) {
  const name = String(request?.client?.name || "").trim();
  const target = String(request?.redirectTarget || "").trim();
  const claim = name ? `se présente comme « ${name} » (nom déclaré, non vérifié)` : "ne déclare aucun nom";
  if (request?.redirectLocal) {
    return {
      subject: "une application de cet appareil",
      connected: "L'application de cet appareil est connectée à OtaBill",
      lede: `Elle ${claim}, répond sur ${target} et demande l'accès au compte`,
    };
  }
  if (request?.redirectApp || !target) {
    return {
      subject: "une application installée",
      connected: "L'application installée est connectée à OtaBill",
      lede: `Elle ${claim}${target ? `, s'ouvre par un lien ${target}://` : ""} et demande l'accès au compte`,
    };
  }
  return {
    subject: target,
    connected: `${target} est connecté à OtaBill`,
    lede: `Cette application ${claim} et demande l'accès au compte`,
  };
}

// Ligne d'une application connectée, dans les réglages : la destination
// d'abord quand elle est connue, le nom déclaré ensuite.
export function grantIdentity(grant) {
  const name = String(grant?.clientName || "").trim() || "Application";
  const target = String(grant?.clientTarget || "").trim();
  if (!target || target.toLowerCase() === name.toLowerCase()) return { title: name, detail: "" };
  return { title: name, detail: target };
}
