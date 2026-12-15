-- Alertes d'exploitation envoyées aux administrateurs (audit de décembre 2026,
-- INF-02) : une ligne par alerte, pour ne pas réécrire le même message à
-- chaque passage du contrôle des sauvegardes.
CREATE TABLE "OpsAlertState" (
    "key" TEXT NOT NULL,
    "signature" TEXT NOT NULL DEFAULT '',
    "since" TIMESTAMP(3),
    "sentSignature" TEXT NOT NULL DEFAULT '',
    "lastSentAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OpsAlertState_pkey" PRIMARY KEY ("key")
);
