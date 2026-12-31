-- Audit de décembre 2026 : MET-01, MET-05, INT-03.
--
-- 1. Contenu figé du lien public : la page du client affiche ce qui a été
--    envoyé (même contenu que le PDF figé), plus jamais les lignes en direct.
-- 2. Preuve d'acceptation : supprimer un devis ne l'emporte plus en cascade.
-- 3. Garde-fou en base : seul un devis en brouillon peut changer de contenu.

ALTER TABLE "PublicDocumentAccess" ADD COLUMN "snapshot" JSONB;

ALTER TABLE "DevisAcceptance" DROP CONSTRAINT "DevisAcceptance_devisId_fkey";
ALTER TABLE "DevisAcceptance"
  ADD CONSTRAINT "DevisAcceptance_devisId_fkey"
  FOREIGN KEY ("devisId") REFERENCES "Devis"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

-- Ceinture-bretelles sous le verrou applicatif, comme pour les factures
-- émises : dès qu'un devis n'est plus un brouillon (envoyé, accepté, refusé,
-- annulé), son contenu ne change plus, quel que soit le chemin de code. Le
-- statut, la version, le lien public historique et les compteurs de
-- consultation restent modifiables. Rouvrir un devis envoyé le repasse
-- d'abord en brouillon : c'est cette commande qui rend la modification possible.
-- Pas de trigger sur DELETE, comme pour les factures : la suppression est
-- refusée par l'application, et par la clé étrangère de la preuve d'acceptation.
CREATE OR REPLACE FUNCTION devis_immutability_guard() RETURNS trigger AS $$
BEGIN
  IF OLD."status" <> 'DRAFT' AND (
    NEW."number" IS DISTINCT FROM OLD."number" OR
    NEW."amountCts" IS DISTINCT FROM OLD."amountCts" OR
    NEW."currency" IS DISTINCT FROM OLD."currency" OR
    NEW."date" IS DISTINCT FROM OLD."date" OR
    NEW."issueDate" IS DISTINCT FROM OLD."issueDate" OR
    NEW."payment" IS DISTINCT FROM OLD."payment" OR
    NEW."legal" IS DISTINCT FROM OLD."legal" OR
    NEW."clientReference" IS DISTINCT FROM OLD."clientReference" OR
    NEW."validityMode" IS DISTINCT FROM OLD."validityMode" OR
    NEW."validityDate" IS DISTINCT FROM OLD."validityDate" OR
    NEW."subtitle" IS DISTINCT FROM OLD."subtitle" OR
    NEW."showSubtitle" IS DISTINCT FROM OLD."showSubtitle" OR
    NEW."pdfSettings"::text IS DISTINCT FROM OLD."pdfSettings"::text OR
    NEW."clientId" IS DISTINCT FROM OLD."clientId" OR
    NEW."userId" IS DISTINCT FROM OLD."userId"
  ) THEN
    RAISE EXCEPTION 'Devis envoyé ou clos : contenu inaltérable. Le rouvrir pour le modifier.'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER devis_immutability
  BEFORE UPDATE ON "Devis"
  FOR EACH ROW EXECUTE FUNCTION devis_immutability_guard();

-- Lignes : aucune insertion, modification ni suppression tant que le devis
-- n'est pas un brouillon. La suppression en cascade d'un devis supprimable
-- reste possible : à ce moment le devis parent n'existe déjà plus.
CREATE OR REPLACE FUNCTION devis_line_immutability_guard() RETURNS trigger AS $$
DECLARE
  target_devis_id TEXT;
  parent_status TEXT;
BEGIN
  target_devis_id := CASE WHEN TG_OP = 'INSERT' THEN NEW."devisId" ELSE OLD."devisId" END;
  SELECT "status"::text INTO parent_status FROM "Devis" WHERE "id" = target_devis_id;
  IF parent_status IS NOT NULL AND parent_status <> 'DRAFT' THEN
    RAISE EXCEPTION 'Devis envoyé ou clos : lignes inaltérables. Le rouvrir pour le modifier.'
      USING ERRCODE = 'check_violation';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER devis_line_immutability
  BEFORE INSERT OR UPDATE OR DELETE ON "DevisLine"
  FOR EACH ROW EXECUTE FUNCTION devis_line_immutability_guard();
