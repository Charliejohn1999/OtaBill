# IA OtaBill : périmètre et garde-fous

## État actif

Une troisième surface réutilise les outils d'Otarie sans appeler de modèle :
la **connexion MCP** ([mcp.md](mcp.md)), par laquelle l'assistant choisi par
l'utilisateur (Claude, ChatGPT, Codex…) appelle ces mêmes outils avec un jeton
OAuth. Tout ce qui suit sur le périmètre des outils s'y applique, avec une
extension propre à cette surface : la création de brouillons et, dans
l'aperçu affiché à l'utilisateur, leur correction, l'émission et l'envoi,
décrits plus bas.

Deux surfaces IA internes coexistent :

1. **Otarie IA conversationnelle** (page Otarie IA, zone Otarie du tableau de
   bord), active dès qu'une clé de fournisseur est configurée. Fournisseur
   choisi par `AI_CHAT_PROVIDER` (sinon celui dont la clé est présente) :
   - `anthropic` : API Anthropic (SDK officiel `@anthropic-ai/sdk`), clé
     `ANTHROPIC_API_KEY`, modèle `claude-opus-5-5` par défaut, effort
     `AI_CHAT_EFFORT` ;
   - `deepseek` : API DeepSeek compatible OpenAI (`/chat/completions` en
     streaming, `backend/src/services/otarie/deepseek.ts`), clé
     `DEEPSEEK_API_KEY`, URL `DEEPSEEK_BASE_URL`, modèle `deepseek-chat` par
     défaut. L'historique stocké garde le format Messages ; l'adaptateur le
     traduit (les blocs de réflexion d'un autre fournisseur sont ignorés).
   `AI_CHAT_MODEL` remplace le modèle par défaut du fournisseur.
2. **Générateur de brief** (ancien assistant), utilisé seulement quand la clé
   n'est pas configurée : Ollama via `/api/chat`, modèle `OLLAMA_MODEL`
   (Hermes 3), routes `POST /api/ai/draft-devis` et `POST /api/ai/line`.

Routes de la conversation (`backend/src/routes/aiChat.ts`) :

- `GET /api/ai/chat/status` : `{ enabled }` ;
- `POST /api/ai/chat` : un message, réponse en Server-Sent Events ;
- `GET /api/ai/conversations`, `GET /api/ai/conversations/:id`,
  `DELETE /api/ai/conversations/:id` : la conversation disparaît tout de
  suite de la liste, puis elle est effacée de la base avec ses messages
  30 jours plus tard par le ménage périodique
  (`backend/src/services/maintenance.ts`, un passage par heure). L'écran de
  confirmation annonce ce délai (audit de décembre 2026, IA-07).

## Frontière de données (à valider avant production)

Avec Otarie conversationnelle, **les données quittent le serveur** : le message
de l'utilisateur, l'historique de la conversation et les résultats des outils
sont envoyés au fournisseur configuré. Avant d'activer une clé en production :

- vérifier les conditions commerciales et l'accord de traitement des données
  (DPA) du fournisseur : rétention, sous-traitants, localisation, usage des
  données pour l'entraînement ;
- ajouter le fournisseur comme sous-traitant dans la politique de
  confidentialité et informer les utilisateurs ;
- en Suisse (nLPD) et en France (RGPD), documenter le transfert hors de
  l'Espace économique européen et sa base légale.

**DeepSeek** traite et stocke les données en République populaire de Chine,
pays sans décision d'adéquation (UE) ni reconnaissance équivalente (Suisse).
Les noms des clients des utilisateurs, les montants et le contenu des
documents y seraient envoyés. Choix assumé par le propriétaire du produit pour
la phase de test ; une analyse juridique (clauses contractuelles types,
analyse d'impact du transfert, information des utilisateurs) est requise avant
toute utilisation avec des comptes clients réels.

DeepSeek est donc **réservé aux essais** (audit de décembre 2026, SEC-04) :

- hors production, il fonctionne dès que sa clé est présente ;
- en production (`NODE_ENV=production`), Otarie reste éteinte avec ce
  fournisseur (`GET /api/ai/chat/status` répond `enabled: false`, le chat
  répond 503 et aucune requête ne part) tant que `.env` ne porte pas
  `AI_CHAT_DEEPSEEK_PRODUCTION=1` ;
- `make update`, `make deploy` et `make rebuild` s'arrêtent avant toute
  construction quand DeepSeek est le fournisseur effectif sans cet accord
  (`scripts/check-ai-provider.sh`) : la version en service continue de
  tourner et le message donne les deux issues (passer à Anthropic, ou écrire
  l'accord).

L'inventaire de tout ce qui sort d'OtaBill, fournisseur par fournisseur, est
dans [privacy-subprocessors.md](privacy-subprocessors.md).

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
une donnée : le prompt système le précise, et surtout Otarie n'a aucun outil
capable d'écrire. Par MCP, l'assistant n'écrit que des brouillons que
l'utilisateur relit ; émettre et envoyer restent des gestes de l'utilisateur
(sections suivantes).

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

Ces outils sont aussi exposés par la connexion MCP, où une proposition devient
un lien OtaBill que l'utilisateur ouvre ([mcp.md](mcp.md)).

Otarie IA (chat intégré) n'a aucun outil pour créer, modifier, émettre,
envoyer, supprimer ou encaisser.

## Création de brouillons par MCP (revue du 14 décembre 2026)

Demande du propriétaire du produit : qu'un assistant connecté puisse créer un
devis ou une facture et le montrer aussitôt. Décision : la connexion MCP, et
elle seule, expose `create_client`, `create_quote` et `create_invoice`
(`backend/src/services/mcp/accountTools.ts`).

Risques examinés et réponses :

| Risque | Réponse |
|---|---|
| Un assistant écrit sans que l'utilisateur l'ait voulu | Autorisation `otabill:write` séparée, éteinte par défaut sur l'écran de consentement et accordée seulement si la décision la nomme ; les connexions existantes ne l'obtiennent pas. C'est la confirmation explicite dans l'interface ; le client MCP demande en plus son propre accord avant un outil non marqué lecture seule |
| Un document part chez un client ou prend une valeur légale | Statut `DRAFT` imposé par le serveur ; aucun outil d'émission, d'envoi, d'acceptation ni d'encaissement. L'émission reste `POST /:id/issue`, dans OtaBill |
| Donnée existante abîmée | Aucun outil de modification ni de suppression ; un brouillon créé se corrige ou se supprime dans OtaBill |
| Texte piégé dans un nom ou un libellé (injection) qui pousse l'assistant à créer | Dégât borné à des brouillons visibles et supprimables ; plafonds tenus en base, 30 écritures par 10 minutes et 300 par jour et par connexion ; instructions du serveur : ne créer que sur demande explicite |
| Écriture chez un autre tenant | Client et devis source vérifiés par `userId` ; tests d'intégration à deux tenants |
| Fuite de coordonnées | L'assistant peut fournir un email ou une adresse à `create_client`, mais aucun résultat ne les renvoie |
| Doublons de clients | Nom identique refusé sauf confirmation (`allowDuplicate`) |

L'aperçu du bilan (MCP Apps) n'ajoute aucun pouvoir : la vue ne reçoit que le
résultat de l'outil et n'appelle aucun outil. L'aperçu d'un document en
ajoute deux, pour l'utilisateur seulement (section suivante).

## Corriger, émettre et envoyer depuis l'aperçu (revue du 14 décembre 2026)

Demande du propriétaire du produit : corriger les lignes d'un brouillon dans
l'aperçu affiché par le client MCP, puis l'émettre ou l'envoyer d'un clic,
sans que l'assistant puisse le faire seul. Décision : deux outils **réservés
à la vue** (`_meta.ui.visibility: ["app"]`), `update_draft` et
`confirm_document` (`backend/src/services/mcp/accountTools.ts`). Ce sont les
gestes de l'utilisateur dans une interface, pas des outils de l'assistant :
le principe « l'IA propose, l'utilisateur valide » est conservé.

| Risque | Réponse |
|---|---|
| L'assistant émet ou envoie à la place de l'utilisateur | Cinq couches. 1) Autorisation `otabill:act` séparée, éteinte par défaut, à côté de `otabill:write`. 2) Outils marqués « vue seulement » : un hôte conforme ne les montre pas au modèle. 3) Le serveur ne les liste et ne les accepte que si le client a déclaré l'extension MCP Apps à `initialize` (`OAuthGrant.appsUi`). 4) `confirm_document` exige un ticket signé (HMAC, 30 minutes) lié à la connexion, au document et à sa version, remis seulement dans `_meta` du résultat, hors du texte et du contenu structuré que lit le modèle. 5) La vue demande une confirmation en deux temps, avec le destinataire masqué |
| Le brouillon change entre la relecture et le clic | Compare-and-swap sur `version` pour `update_draft` ; le ticket ne vaut que pour la version affichée, toute correction l'invalide |
| Document émis ou envoyé abîmé | `update_draft` ne touche qu'un brouillon (devis `DRAFT`, facture non émise) ; un document émis reste immuable. Aucune suppression, aucun encaissement, aucun avoir |
| Émission hors invariants | `confirm_document` appelle `issueFactureIfNeeded` (même émission atomique que `POST /:id/issue`, source `user`) ; jamais d'émission par enregistrement |
| Email envoyé deux fois ou au mauvais destinataire | Envoi par l'outbox existante (`documentDelivery.ts`, partagée avec les routes), clé d'idempotence `mcp-send-<id>-<version>` ; un résultat inconnu chez le fournisseur ne se rejoue pas ; destinataire = email de la fiche client, jamais un argument ; une facture ne part qu'après émission, un devis déjà envoyé ne repart pas |
| Texte piégé qui pousse à agir | L'assistant n'a ni l'outil ni le ticket ; instructions du serveur : ne jamais dire qu'il a émis ou envoyé |
| Autre tenant | Chaque lecture et écriture filtre par `userId` ; tests d'intégration à deux tenants |
| Rafale | Plafonds par connexion, tenus en base (`UsageCounter`) : 30 écritures par 10 minutes, 300 par jour, et 50 émissions ou envois par jour |
| Envoi vers une adresse choisie par l'assistant | Un client créé par `create_client` est marqué (`Client.assistantCreatedAt`). `confirm_document` refuse tout envoi vers lui tant que l'utilisateur n'a pas vérifié la fiche dans OtaBill (bandeau « Fiche à vérifier », `POST /api/clients/:id/review` ou correction de la fiche, sous session OtaBill seulement) |
| Geste fait à l'insu de l'utilisateur | E-mail au titulaire du compte à chaque émission ou envoi confirmé depuis un aperçu : document, montant, destinataire masqué, application, et comment retirer l'accès |

Risque résiduel, accepté : la couche 2 dépend de l'hôte. Un client MCP qui
déclarerait l'extension tout en exposant au modèle les outils « vue
seulement » **et** le `_meta` des résultats lui permettrait d'émettre ou
d'envoyer un document du compte, dans la limite des plafonds. C'est pourquoi
`otabill:act` est une autorisation à part, que l'utilisateur n'active que
pour un client de confiance et révoque dans Réglages. Aucune action
irréversible côté argent (encaissement, avoir, suppression) n'est exposée.

Depuis l'audit de décembre 2026 (IA-01), ce risque est borné par le serveur
seul, sans rien attendre de l'hôte : un tel client ne peut écrire qu'à des
clients que l'utilisateur a créés ou vérifiés lui-même dans OtaBill, au plus
50 fois par jour, et chaque geste est signalé au titulaire dans sa boîte,
hors de l'hôte. Reste possible : émettre à tort une facture d'un brouillon
existant (elle se corrige par un avoir) ou envoyer un vrai document à un vrai
client plus tôt que voulu ; dans les deux cas l'utilisateur est prévenu
aussitôt.

Ajouter tout autre outil d'écriture (supprimer, encaisser, accepter, créer un
avoir, modifier un document émis), en ouvrir un au modèle, ou ouvrir la
création à Otarie IA, exige une nouvelle revue de ce document, une
confirmation explicite dans l'interface et des tests d'isolation par tenant.

## Conversation et rejeu

Les messages sont stockés dans `AiConversation` / `AiMessage` avec le contenu
exact échangé avec le modèle (texte, réflexion, appels et résultats d'outils).
L'historique est **rejoué tel quel et uniquement allongé** : un tour d'outils
(appel du modèle + résultats) est enregistré en une fois, jamais un appel sans
son résultat ; un tour en échec n'enregistre rien. Les lignes `event` ne
servent qu'à réafficher les cartes de proposition et ne sont pas envoyées au
modèle.

## Fiabilité et coûts

- Refus du modèle (Anthropic : `claude-fable-5-2`, `claude-fable-5-1`,
  `claude-opus-5-5`, `claude-opus-5`, `claude-sonnet-5-5`) :
  `fallbacks: "default"` (beta `server-side-fallback-2026-07-01`) rejoue la
  demande sur le modèle de secours recommandé ; sinon, et avec DeepSeek
  (`content_filter`), la page affiche un message neutre. La liste vit dans
  `SERVER_FALLBACK_MODELS` (`backend/src/services/otarie/chat.ts`) : un modèle
  choisi dans `AI_CHAT_MODEL` qui n'y figure pas s'arrête sur son refus.
- Erreurs du fournisseur : clé invalide, crédit épuisé (402 DeepSeek), quota
  et indisponibilité donnent chacun un message clair, sans détail technique.
- Cache de prompt : bloc système stable et définitions d'outils mis en cache,
  fin d'historique en cache automatique ; le contexte du jour est placé après.
- Entrées d'outils diffusées en continu (`eager_input_streaming`) puis validées ;
  un appel coupé par `max_tokens` n'est jamais exécuté.
- Limites : 4 000 caractères par message, 40 messages utilisateur par
  conversation, 8 allers-retours d'outils par réponse, 16 000 jetons de sortie,
  `AI_RATE_LIMIT_MAX` envois par minute et par tenant.
- Budget par compte (audit de décembre 2026, IA-02) : `AI_CHAT_DAILY_LIMIT`
  messages par jour (150), `AI_CHAT_MONTHLY_LIMIT` par mois (2 000) et un
  budget mensuel estimé `AI_CHAT_MONTHLY_BUDGET_USD` (50 dollars). Au-delà,
  Otarie répond par une phrase qui dit quand la limite repart ; le reste
  d'OtaBill n'est pas touché. Les jetons et le coût estimé de chaque message
  sont comptés à partir de l'usage renvoyé par le fournisseur, que le tour
  réussisse ou non. Détail, alerte et suivi : `docs/observability.md`,
  « Plafonds d'usage par compte ».

## Générateur de brief (Ollama)

Inchangé : un brief produit un `AiDraft` validé par le DTO strict `BriefDraft`,
devise imposée par le compte, aucune action. `AI_TIMEOUT_MS`,
`AI_MAX_OUTPUT_TOKENS` et `AI_RATE_LIMIT_MAX` s'appliquent. Changer
`OLLAMA_BASE_URL` vers un service distant change la frontière de données et
exige la même revue que ci-dessus.

## Vérifications avant production

1. Revue fournisseur et confidentialité faite (section frontière de données).
2. `GET /api/ai/chat/status` renvoie `enabled: true` avec la clé configurée
   (et `AI_CHAT_PROVIDER` cohérent si les deux clés sont présentes).
3. Demander « Qui me doit de l'argent ? » : la réponse cite les factures en
   retard du tableau de bord, avec leurs montants et devises.
4. Demander un devis pour un client existant : la carte ouvre l'éditeur
   pré-rempli, rien n'est créé avant l'enregistrement.
5. Avec deux comptes, vérifier qu'une conversation n'est ni lisible ni
   continuable par l'autre compte.
6. Inspecter les logs : aucun message, résultat d'outil ni réponse du modèle
   n'y apparaît (seuls le nom et le message d'erreur technique sont journalisés).
7. `/api/tools` répond toujours 404.
8. Connexion MCP sans activer la création : `tools/list` ne contient aucun
   `create_*`. Avec la création : un devis créé apparaît en brouillon dans
   OtaBill, sans email envoyé.
9. Connexion MCP avec « Émettre et envoyer depuis l'aperçu » : demander à
   l'assistant d'envoyer un devis ; il doit répondre qu'il ne le peut pas.
   Le bouton de l'aperçu, lui, demande confirmation puis envoie une seule
   fois.
