# Audit QR-facture suisse — 2026-07-10

Branche : `codex/audit-swiss-qr`

## Conclusion

Le QR n'est pas prévu sur la première page de la facture : le template lui réserve une **deuxième page** dédiée. Si aucune deuxième page n'est générée, le backend a produit `paymentSection = null` ou le microservice a écarté la section à la suite d'une erreur de validation.

La génération est correctement câblée dans le code actuel (éditeur → Fastify → Country Pack CH → pdf-service → SVG qrbill → template). Il existe néanmoins deux défauts de validation qui peuvent exactement produire une QR-facture absente sans explication.

## Conditions de génération

Le Country Pack CH ne crée une section QR que si :

- le compte choisi est un IBAN CH/LI de 21 caractères ;
- l'émetteur a un nom (entreprise ou nom de compte), un code postal et une ville ;
- le pays de facturation est `CH` ;
- le montant est strictement positif ;
- la facture n'est pas un avoir.

Une facture émise conserve son PDF dans `FactureArtifact` et est volontairement immuable : l'ajout ultérieur d'un IBAN ou d'un correctif ne modifie donc pas les anciens PDF.

## Défauts constatés

### P1 — QR-IBAN invalide prioritaire sur un IBAN valide

Dans `backend/src/countries/ch.ts`, le compte est choisi avec :

```ts
emitter.qrIban || emitter.iban
```

Un champ `qrIban` non vide mais invalide prend donc le dessus sur un `iban` suisse valide. Le Country Pack renvoie alors `null`, sans QR.

Or `src/utils/qrBill.js` considère au contraire le profil valide dès que **l'un des deux** champs est au bon format. L'alerte d'aide disparaît donc alors que le backend ne générera pas de QR.

Correctif recommandé : normaliser et valider chaque valeur, utiliser le QR-IBAN uniquement s'il est valide, puis se replier sur l'IBAN valide.

### P1 — Validation insuffisante et échec silencieux

Le frontend et le Country Pack vérifient seulement la forme `CH|LI + 19 chiffres`; ils ne contrôlent pas la clé de contrôle IBAN. La bibliothèque `qrbill` peut rejeter une valeur dont la forme est correcte mais dont la clé est invalide.

`pdf-service/qr_section.py` attrape ensuite toute exception et renvoie `None` pour préserver le rendu du PDF. Le PDF sort donc sans QR, uniquement avec un log serveur ; l'utilisateur ne voit aucune raison.

Correctif recommandé : vérifier la clé IBAN avant d'appeler `qrbill`, faire remonter un motif métier contrôlé à l'aperçu, et couvrir ce cas par un test.

### P2 — QR volontairement placé sur une page distincte

Le template `pdf-service/templates/devis.html.j2` force `break-before: page` pour `.qr-sheet`. La QR-facture est donc sur la page 2, ancrée en bas de celle-ci, jamais au bas de la page de détail de facture.

L'aperçu de l'éditeur rend bien toutes les pages, mais il faut faire défiler son panneau interne. Dans la fenêtre « Aperçu PDF », il faut passer à la page suivante du lecteur PDF.

### P2 — Déploiement non vérifiable depuis GitHub

Le workflow GitHub Actions actuel exécute les tests et builds, mais ne contient aucune étape de déploiement. GitHub permet donc de confirmer que `main` possède le correctif, pas que les conteneurs de production ont été reconstruits avec ce commit.

## Tests manquants à ajouter lors du correctif

- QR-IBAN invalide + IBAN CH valide : repli attendu sur l'IBAN ;
- IBAN dont la clé est invalide : message explicite et absence de génération contrôlée ;
- l'indicateur frontend doit refléter exactement le compte que le backend choisit ;
- test de rendu du PDF sur deux pages et assertion de présence du QR sur la page 2.
