# IA OtaBill : périmètre et garde-fous

## État actif

Le seul fournisseur implémenté dans le dépôt est Ollama via son API `/api/chat`
et le modèle configuré par `OLLAMA_MODEL` (Hermes 3 par défaut). Aucun adaptateur
LLM distant n'est actuellement actif. Changer `OLLAMA_BASE_URL` vers un service
distant change donc la frontière de données et exige une revue fournisseur,
contrat, localisation, rétention et sous-traitance avant production.

Les seules fonctions IA exposées sont :

- `POST /api/ai/draft-devis` : produit et stocke un `AiDraft` ;
- `POST /api/ai/line` : propose des lignes ou une question de clarification ;
- lecture, suppression logique et association d'un brouillon via `/api/ai/drafts`.

Le registre interne contient uniquement `draft_devis`, déclaré lecture seule.
Il n'existe plus de route `/api/tools`, ni de tool pour créer un client ou une
facture, convertir, générer un PDF, envoyer un email, supprimer ou payer.

## Frontière d'action

Un résultat IA ne crée aucun document métier. Le bouton Assistant ouvre
l'éditeur avec un préremplissage. Le client doit être choisi et le devis passe
ensuite par le `POST /api/devis` normal, avec validation TVA, montants, devise,
numérotation et ownership. Le brouillon IA n'est marqué `used` qu'après cette
sauvegarde et avec l'identifiant d'un devis du même tenant.

Une sortie contenant un champ d'action, de statut, de client ou toute propriété
hors contrat est éliminée par normalisation puis Zod. Les conditions de paiement
et mentions légales proviennent du compte ; le modèle ne peut pas les inventer.
Le registre refuse structurellement toute permission autre que `read`.

## Données et prompt injection

Avant l'appel au modèle, le backend retire au mieux les champs `client:`, emails,
numéros de téléphone et IBAN du brief. Seuls le texte de prestation minimisé,
les prix explicites, le budget détecté et la devise contractuelle sont envoyés.
Le prompt original reste dans PostgreSQL pour l'historique du tenant ; il n'est
jamais journalisé avec la réponse brute du modèle.

Cette minimisation par motifs n'est pas une anonymisation parfaite. L'interface
doit continuer à demander de ne pas coller de données personnelles inutiles, et
un passage à un LLM distant nécessite une analyse de protection des données.

Le texte utilisateur reste traité comme non fiable. Les prompts système
interdisent les actions, mais la sécurité ne repose pas sur cette instruction :
le modèle n'a ni outil d'écriture ni accès Prisma, et toute sortie est reconstruite
dans le DTO strict `BriefDraft`.

## Devise et montants

Le backend impose `CHF`, `EUR`, `USD` ou `GBP` depuis le compte. Une devise
explicitement mentionnée qui diffère de celle du compte provoque une erreur :
aucune conversion implicite n'est faite. Les totaux du brouillon sont recalculés
côté backend ; à la création réelle, les routes documents recalculent encore les
centimes et la TVA selon les règles métier ordinaires.

## Limites opératoires

- `AI_TIMEOUT_MS` : 1–120 secondes, 60 secondes par défaut ;
- `AI_MAX_OUTPUT_TOKENS` : 64–4096, 1400 par défaut ;
- `AI_RATE_LIMIT_MAX` : 1–100 appels par minute et tenant, 20 par défaut ;
- entrée draft : 10–5000 caractères ; entrée ligne : 3–2000 caractères ;
- sortie texte du fournisseur : 128 Ko maximum ;
- 1 à 8 lignes par brouillon ; réponse non streamée ; aucun retry automatique.

L'absence de retry est volontaire : un timeout peut avoir consommé du calcul,
et une nouvelle génération coûteuse doit rester une action explicite de
l'utilisateur.

## Vérifications avant production

1. Confirmer l'URL et le modèle réels, leur accessibilité et leur politique de
   données.
2. Tester un prompt CHF et le refus d'un prompt EUR sur un compte CHF.
3. Vérifier qu'un champ JSON supplémentaire est rejeté.
4. Vérifier que `/api/tools` répond 404.
5. Vérifier qu'ouvrir l'éditeur ne marque pas le brouillon utilisé avant save.
6. Inspecter les logs : aucun prompt ni contenu de réponse ne doit apparaître.
