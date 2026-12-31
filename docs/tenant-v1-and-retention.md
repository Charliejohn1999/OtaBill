# Tenant V1, clôture de compte et rétention

## Décision de modèle

La V1 reste volontairement **solo** : un `User` est un tenant et possède
directement clients, devis, factures, réglages, brouillons et conversations IA, emails et
journaux. Il n'existe ni `Organization`, ni `Membership`, ni rôle par
organisation. Cette décision évite une migration structurelle sans besoin
produit équipe ; elle ne doit jamais être présentée comme un support
multi-utilisateur.

Toutes les routes privées combinent l'identifiant demandé avec
`request.user.userId`. La matrice PostgreSQL `lot5.integration.ts` couvre les
lectures, écritures et commandes sensibles entre deux tenants. Tout nouveau
modèle privé doit porter `userId`, un index adapté et un test croisé A/B avant
merge.

Avant d'ajouter une offre équipe, créer `Organization` et `Membership`, définir
propriétaire/rôles/transfert, migrer les contraintes d'unicité et les compteurs,
puis faire évoluer les routes. Ne pas réutiliser `User.role`, qui est un rôle
d'administration de la plateforme et non un rôle d'organisation.

## Protection contre la suppression en cascade

La base interdit désormais `ON DELETE CASCADE` de `User` vers `Devis` et
`Facture`. Une tentative `User.delete` en présence d'un document échoue sur la
clé étrangère ; les lignes, artefacts PDF, acceptations, emails et événements
restent intacts. Le test `lot10.integration.ts` vérifie ce comportement sur
PostgreSQL réel.

Le produit n'expose aucun endpoint de suppression de compte. Une clôture
commence par `SUSPENDED`, qui interdit login et accès API, sans détruire
l'historique. La suppression directe d'un utilisateur en console Prisma ou SQL
est interdite en exploitation.

## Politique de conservation suisse

Pour un tenant suisse, les factures, avoirs et pièces justificatives associées
sont conservés dix ans. L'art. 958f CO impose dix ans aux livres et pièces
comptables ; le délai court à partir de la fin de l'exercice. Le PFPDT rappelle
que l'effacement peut être limité par une obligation légale et que les autres
données devenues inutiles doivent respecter nécessité, finalité et
proportionnalité : [Code des obligations, art. 958f](https://www.fedlex.admin.ch/filestore/fedlex.data.admin.ch/eli/fga/2008/417/fr/pdf-a/fedlex-data-admin-ch-eli-fga-2008-417-fr-pdf-a.pdf),
[FAQ du PFPDT](https://www.edoeb.admin.ch/fr/faq-protection-des-donnees).

| Catégorie | Règle |
|---|---|
| Facture/avoir émis, snapshot, artefact, lignes, preuve d'envoi/paiement | conservation comptable 10 ans ; immuable |
| Devis accepté et artefact signé | conserver selon contrat/contentieux et politique du tenant ; revue manuelle |
| Brouillon, devis refusé/expiré, pièce jointe non comptable | supprimer quand la finalité cesse, selon politique publiée du tenant |
| Session, reset et vérification expirés | retirés sept jours après leur fin par le ménage périodique |
| Application connectée (jetons, codes, autorisation révoquée) | jetons et codes périmés : un jour ; autorisation révoquée ou arrivée à son âge maximal : 30 jours |
| Conversation Otarie supprimée par l'utilisateur | masquée tout de suite, effacée avec ses messages 30 jours plus tard (ménage périodique) |
| Journal de l'administration (`AdminAuditLog` : action, compte visé, adresse IP, navigateur) | conservé tant que le compte de l'administrateur existe : c'est la trace des accès aux comptes des clients |
| Second facteur de l'administration | secret chiffré et empreintes des codes de secours, retirés avec le second facteur ou le compte |
| Compteurs d'usage par compte | 2 jours pour les fenêtres courtes, 400 jours pour les jours et les mois (ménage périodique) |
| Logs/Sentry/SBOM | durée minimale définie chez chaque fournisseur ; aucun corps, token ou PII par défaut |
| Backup | la suppression logique n'est définitive qu'après expiration des sauvegardes : 14 jours sur le serveur, puis 12 mois au plus pour la copie hors site (un dump par jour pendant 90 jours, un par mois ensuite, [backups.md](backups.md)) ; délai à reprendre dans la notice |

Le délai applicable peut varier selon pays, secteur ou litige. Le tenant reste
responsable du classement comptable ; OtaBill doit faire valider la politique
publique par un juriste suisse avant le lancement payant.

## Runbook de clôture

1. vérifier l'identité et la portée de la demande ; ouvrir un ticket d'audit ;
2. suspendre le compte et confirmer qu'aucun login ou appel API ne fonctionne ;
3. inventorier factures/avoirs émis, devis acceptés, litiges, backups et pays ;
4. fournir l'export requis avant anonymisation ou suppression ;
5. révoquer les liens publics qui n'ont plus de finalité ;
6. traiter uniquement les catégories éligibles, par script revu, après backup
   et dry-run ;
7. ne supprimer `User` qu'une fois tous les documents explicitement traités et
   les délais échus ; la FK restrictive constitue le dernier garde-fou ;
8. consigner opérateur, date, base légale, lignes affectées et preuve de restore.

Il n'existe volontairement pas de job de purge générique : appliquer un délai
unique à toutes les catégories serait moins sûr que cette clôture bloquée et
auditée. Tout futur job doit être dry-run par défaut, paginé, idempotent,
tenant-scoped et testé sur restauration.

Le ménage périodique (`backend/src/services/maintenance.ts`, un passage par
heure dans le backend) n'est pas un tel job : il ne touche à aucun document ni
à aucune donnée vivante d'un tenant. Il termine seulement ce que l'utilisateur
a lui-même supprimé (une conversation Otarie, après le délai annoncé à
l'écran) et retire des lignes techniques périmées (compteurs d'usage,
sessions, liens à usage unique, jetons d'applications connectées). Chaque
tâche est une suppression bornée par une date, sans effet quand elle est
rejouée.
