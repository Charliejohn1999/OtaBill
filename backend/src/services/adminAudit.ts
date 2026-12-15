import type { Prisma } from "@prisma/client";
import type { FastifyRequest } from "fastify";

// Journal de l'administration (audit de décembre 2026, SEC-09).
//
// Chaque action d'un administrateur y laisse une ligne : consultation d'un
// compte, suspension, réactivation, et tout ce qui touche au second facteur
// (configuration, validation, code faux, saisie fermée, retrait). Une action
// qui modifie des données écrit sa ligne dans la même transaction : il n'y a
// ni action sans trace, ni trace d'une action qui n'a pas eu lieu.

export const ADMIN_AUDIT_ACTIONS = [
  "user.view",
  "user.suspend",
  "user.reactivate",
  "user.promote",
  "second_factor.setup_started",
  "second_factor.enabled",
  "second_factor.verified",
  "second_factor.recovery_code_used",
  "second_factor.failed",
  "second_factor.locked",
  "second_factor.removed",
  "second_factor.reset",
] as const;

export type AdminAuditAction = (typeof ADMIN_AUDIT_ACTIONS)[number];

type Metadata = Record<string, string | number | boolean | null>;

export function auditEntry(
  adminId: string,
  action: AdminAuditAction,
  target: { type: "User" | "AdminSecondFactor"; id: string | null },
  metadata: Metadata = {},
): Prisma.AdminAuditLogUncheckedCreateInput {
  return { adminId, action, targetType: target.type, targetId: target.id, metadata };
}

// D'où vient l'action : adresse et navigateur, bornés.
export function requestOrigin(request: FastifyRequest): Metadata {
  const agent = request.headers["user-agent"];
  return { ip: request.ip ?? null, userAgent: typeof agent === "string" ? agent.slice(0, 200) : null };
}
