import React, { useEffect, useState } from "react";
import { FilePlus2, Send, MailCheck, MailOpen, Eye, CheckCircle2, XCircle, AlertTriangle, CreditCard, Bell } from "lucide-react";

// Timeline lisible du cycle de vie d'un document. Ne montre que des libellés
// humains (fournis par le backend) ; aucun détail technique.
const ICONS = {
  CREATED: { icon: FilePlus2, color: "var(--muted)" },
  SENT: { icon: Send, color: "var(--accent)" },
  DELIVERED: { icon: MailCheck, color: "var(--accent)" },
  OPENED: { icon: MailOpen, color: "var(--accent)" },
  VIEWED: { icon: Eye, color: "var(--accent)" },
  ACCEPTED: { icon: CheckCircle2, color: "var(--green)" },
  CONFIRMATION_SENT: { icon: MailCheck, color: "var(--green)" },
  FAILED: { icon: XCircle, color: "var(--red)" },
  BOUNCED: { icon: AlertTriangle, color: "var(--red)" },
  PAID: { icon: CreditCard, color: "var(--green)" },
  REMINDER_SENT: { icon: Bell, color: "var(--amber)" },
};

function formatWhen(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const time = date.toLocaleTimeString("fr-CH", { hour: "2-digit", minute: "2-digit" });
  const today = new Date();
  const sameDay = date.toDateString() === today.toDateString();
  if (sameDay) return `Aujourd'hui, ${time}`;
  const day = date.toLocaleDateString("fr-CH", { day: "2-digit", month: "short" });
  return `${day}, ${time}`;
}

export function DocumentTimeline({ load, refreshKey }) {
  const [items, setItems] = useState(null);

  useEffect(() => {
    if (!load) return;
    let cancelled = false;
    load().then((list) => { if (!cancelled) setItems(list || []); }).catch(() => { if (!cancelled) setItems([]); });
    return () => { cancelled = true; };
  }, [load, refreshKey]);

  if (items === null) {
    return <div className="text-[12px]" style={{ color: "var(--faint)" }}>Chargement…</div>;
  }
  if (!items.length) {
    return <div className="text-[12px]" style={{ color: "var(--faint)" }}>Aucun événement pour l'instant. Les étapes apparaîtront ici après l'envoi.</div>;
  }

  return (
    <ol className="flex flex-col gap-2.5">
      {items.map((event) => {
        const meta = ICONS[event.type] || { icon: FilePlus2, color: "var(--muted)" };
        const Icon = meta.icon;
        return (
          <li key={event.id} className="flex items-center gap-2.5">
            <span className="grid place-items-center w-7 h-7 rounded-full shrink-0" style={{ background: "var(--surface2)", color: meta.color }}>
              <Icon size={14} />
            </span>
            <span className="text-[13px] flex-1 min-w-0" style={{ color: "var(--text)" }}>{event.label}</span>
            <span className="text-[11px] shrink-0" style={{ color: "var(--faint)" }}>{formatWhen(event.occurredAt)}</span>
          </li>
        );
      })}
    </ol>
  );
}
