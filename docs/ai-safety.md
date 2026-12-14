# IA OtaBill : périmètre et garde-fous

## État actif

Une troisième surface réutilise les outils d'Otarie sans appeler de modèle :
la **connexion MCP** ([mcp.md](mcp.md)), par laquelle l'assistant choisi par
l'utilisateur (Claude, ChatGPT, Codex…) appelle ces mêmes outils avec un jeton
OAuth. Tout ce qui suit sur le périmètre des outils s'y applique, avec une
extension propre à cette surface : la création de brouillons, décrite plus
bas.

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
  `DELETE /api/ai/conversations/:id` (suppression logique).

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
capable d'écrire. Par MCP, l'écriture se limite à des brouillons que
l'utilisateur relit (section suivante).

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
| Texte piégé dans un nom ou un libellé (injection) qui pousse l'assistant à créer | Dégât borné à des brouillons visibles et supprimables ; plafond de 30 créations par 10 minutes et par connexion ; instructions du serveur : ne créer que sur demande explicite |
| Écriture chez un autre tenant | Client et devis source vérifiés par `userId` ; tests d'intégration à deux tenants |
| Fuite de coordonnées | L'assistant peut fournir un email ou une adresse à `create_client`, mais aucun résultat ne les renvoie |
| Doublons de clients | Nom identique refusé sauf confirmation (`allowDuplicate`) |

Les aperçus affichés dans le client (MCP Apps) n'ajoutent aucun pouvoir : la
vue ne reçoit que le résultat de l'outil et ne peut appeler aucun outil.

Ajouter tout autre outil d'écriture (modifier, émettre, envoyer, supprimer,
encaisser), ou ouvrir la création à Otarie IA, exige une nouvelle revue de ce
document, une confirmation explicite dans l'interface et des tests
d'isolation par tenant.

## Conversation et rejeu

Les messages sont stockés dans `AiConversation` / `AiMessage` avec le contenu
exact échangé avec le modèle (texte, réflexion, appels et résultats d'outils).
L'historique est **rejoué tel quel et uniquement allongé** : un tour d'outils
(appel du modèle + résultats) est enregistré en une fois, jamais un appel sans
son résultat ; un tour en échec n'enregistre rien. Les lignes `event` ne
servent qu'à réafficher les cartes de proposition et ne sont pas envoyées au
modèle.

## Fiabilité et coûts

- Refus du modèle (Anthropic, modèles Opus, Sonnet et Fable) :
  `fallbacks: "default"` (beta `server-side-fallback-2026-07-01`) rejoue la
  demande sur le modèle de secours recommandé ; sinon, et avec DeepSeek
  (`content_filter`), la page affiche un message neutre.
- Erreurs du fournisseur : clé invalide, crédit épuisé (402 DeepSeek), quota
  et indisponibilité donnent chacun un message clair, sans détail technique.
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
