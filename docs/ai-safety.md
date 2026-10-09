# IA OtaBill : périmètre et garde-fous

## État actif

Deux surfaces IA coexistent :

1. **Otarie IA conversationnelle** (page Otarie IA, zone Otarie du tableau de
   bord), active dès que `ANTHROPIC_API_KEY` est configurée. Modèle hébergé via
   l'API Anthropic (SDK officiel `@anthropic-ai/sdk`), modèle `AI_CHAT_MODEL`
   (`claude-opus-5-5` par défaut), effort `AI_CHAT_EFFORT` (`medium` par défaut).
2. **Générateur de brief** (ancien assistant), utilisé seulement quand la clé
   n'est pas configurée : Ollama via `/api/chat`, modèle `OLLAMA_MODEL`
   (Hermes 3), routes `POST /api/ai/draft-devis` et `POST /api/ai/line`.

Routes de la conversation (`backend/src/routes/aiChat.ts`) :

- `GET /api/ai/chat/status` : `{ enabled }` ;
- `POST /api/ai/chat` : un message, réponse en Server-Sent Events ;
- `GET /api/ai/conversations`, `GET /api/ai/conversations/:id`,
  `DELETE /api/ai/conversations/:id` (suppression logique).

## Frontière de données (à valider avant production)

Avec Otarie conversationnelle, **les données quittent le serveur** : le message
de l'utilisateur, l'historique de la conversation et les résultats des outils
sont envoyés à l'API Anthropic. Avant d'activer la clé en production :

- vérifier les conditions commerciales et l'accord de traitement des données
  (DPA) d'Anthropic : rétention, sous-traitants, localisation, absence
  d'entraînement sur les données d'API ;
- ajouter Anthropic comme sous-traitant dans la politique de confidentialité
  et informer les utilisateurs ;
- en Suisse (nLPD) et en France (RGPD), documenter le transfert hors de
  l'Espace économique européen si applicable.

Minimisation appliquée :

- **Messages de l'utilisateur** : emails et IBAN retirés avant l'envoi
  (`minimizeChatMessage`). Les numéros de documents et montants sont gardés ;
  la page demande de ne pas coller de données personnelles inutiles.
- **Résultats d'outils** : noms des clients, ville et pays, numéros, objets,
  libellés et montants des documents, statuts et dates. **Jamais** : email,
  téléphone, adresse postale, IBAN, numéro d'identification du client.
- **Contexte** : nom de l'entreprise, pays, devise et régime TVA du compte,
  date du jour.

Le texte saisi par des personnes (noms, libellés, descriptions) est traité comme
une donnée : le prompt système le précise, et surtout le modèle n'a aucun outil
capable d'écrire.

## Outils d'Otarie (`backend/src/services/otarie/tools.ts`)

Tous filtrent par `userId` et valident leur entrée (Zod) avant tout accès base ;
une entrée invalide renvoie une erreur au modèle sans requête.

Lecture seule : `search_clients`, `list_quotes`, `list_invoices` (dont le
statut « en retard », même définition que le tableau de bord), `get_document`,
`get_account_summary` (même calcul que le tableau de bord),
`search_price_history`.

Propositions (aucun document métier créé) :

- `propose_quote` : enregistre un `AiDraft` (comme l'ancien assistant) et
  affiche une carte « Ouvrir dans l'éditeur » ; le devis n'existe qu'après
  l'enregistrement par l'utilisateur, qui marque alors le brouillon utilisé ;
- `propose_invoice_reminder` : facture émise et non payée seulement ; la carte
  ouvre la fenêtre de relance pré-remplie, l'utilisateur envoie lui-même ;
- `propose_invoice_from_quote` : devis accepté et non facturé seulement ; la
  carte ouvre la facture pré-remplie, l'utilisateur l'émet lui-même.

Il n'existe aucun outil pour créer, modifier, émettre, envoyer, supprimer ou
encaisser. En ajouter un exige une revue de ce document, une confirmation
explicite dans l'interface et des tests d'isolation par tenant.

## Conversation et rejeu

Les messages sont stockés dans `AiConversation` / `AiMessage` avec le contenu
exact échangé avec le modèle (texte, réflexion, appels et résultats d'outils).
L'historique est **rejoué tel quel et uniquement allongé** : un tour d'outils
(appel du modèle + résultats) est enregistré en une fois, jamais un appel sans
son résultat ; un tour en échec n'enregistre rien. Les lignes `event` ne
servent qu'à réafficher les cartes de proposition et ne sont pas envoyées au
modèle.

## Fiabilité et coûts

- Refus du modèle : `fallbacks: "default"` (beta
  `server-side-fallback-2026-07-01`) rejoue la demande sur le modèle de secours
  recommandé ; sinon la page affiche un message neutre.
- Cache de prompt : bloc système stable et définitions d'outils mis en cache,
  fin d'historique en cache automatique ; le contexte du jour est placé après.
- Entrées d'outils diffusées en continu (`eager_input_streaming`) puis validées ;
  un appel coupé par `max_tokens` n'est jamais exécuté.
- Limites : 4 000 caractères par message, 40 messages utilisateur par
  conversation, 8 allers-retours d'outils par réponse, 16 000 jetons de sortie,
  `AI_RATE_LIMIT_MAX` envois par minute et par tenant.

## Générateur de brief (Ollama)

Inchangé : un brief produit un `AiDraft` validé par le DTO strict `BriefDraft`,
devise imposée par le compte, aucune action. `AI_TIMEOUT_MS`,
`AI_MAX_OUTPUT_TOKENS` et `AI_RATE_LIMIT_MAX` s'appliquent. Changer
`OLLAMA_BASE_URL` vers un service distant change la frontière de données et
exige la même revue que ci-dessus.

## Vérifications avant production

1. Revue fournisseur et confidentialité faite (section frontière de données).
2. `GET /api/ai/chat/status` renvoie `enabled: true` avec la clé configurée.
3. Demander « Qui me doit de l'argent ? » : la réponse cite les factures en
   retard du tableau de bord, avec leurs montants et devises.
4. Demander un devis pour un client existant : la carte ouvre l'éditeur
   pré-rempli, rien n'est créé avant l'enregistrement.
5. Avec deux comptes, vérifier qu'une conversation n'est ni lisible ni
   continuable par l'autre compte.
6. Inspecter les logs : aucun message, résultat d'outil ni réponse du modèle
   n'y apparaît (seuls le nom et le message d'erreur technique sont journalisés).
7. `/api/tools` répond toujours 404.
