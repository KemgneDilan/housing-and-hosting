# Housing and Hosting — Document d'architecture

Plateforme unifiée regroupant trois services de logement :

| Service | Vocation | Identité reprise de | Unité de prix |
|---|---|---|---|
| **HotelHub** | Réservation de chambres d'hôtel | projet `hotelhub/` (violet / or, Playfair Display) | nuit |
| **House Renting** | Location de maisons entières | projet `room-renting/` — KamerStay (forêt / or / ivoire, Cormorant Garamond) | nuit |
| **Room Renting** | Chambres et maisons d'hôtes | projet `house-renting/` — Loomdaah (bleu ciel, Outfit) | gratuit |

> Les identités visuelles sont affectées par configuration (`frontend/src/config/platforms.js`) :
> échanger deux identités se fait en modifiant le bloc `theme` des plateformes, sans toucher aux composants.

---

## 1. Architecture frontend

**Une seule application React (Vite + React Router), en `.jsx`**, pas trois applications.
Les trois services partagent la même route `/:platform` et les mêmes pages ; seule la configuration change.

```
frontend/src/
├── main.jsx                 démarrage : thème, notifications, compte
├── App.jsx                  les routes
├── pages/                   accueil, service, offres, détail, connexion, compte, page introuvable
├── config/platforms.js      ce qui DIFFÈRE entre les services (données, pas code)
├── theme/                   système de thèmes
├── design-system/ui/        composants simples : Button, Card, Input, Modal…
├── design-system/patterns/  blocs complets : Navbar, OfferCard, BookingWidget…
├── hooks/                   logique partagée : useAuth, useOffers, useBooking…
└── services/api-client.js   tous les appels à l'API

backend/
├── server.js                toutes les routes de l'API (Express)
├── bookings.js              réservations, paiements, remboursements, avis
├── offers.js                recherche, annonces, hôtels
├── users.js, auth.js        comptes, rôles, sessions
├── files.js                 photos et pièces d'identité
├── db.js, schema.js, seed.js  base SQLite et données de démonstration
└── tests/                   tests des règles métier

shared/                      prix, dates et unités, utilisés par les deux
```

**Règle d'or : aucune condition `if (platform === "hotelhub")` dans les composants.**
Toute différence est une donnée de `PlatformConfig` :

| Différence | Champ de configuration |
|---|---|
| Couleurs, typo, arrondis | `theme` |
| Disposition du hero | `hero.variant` : `centered` / `split` / `banner` |
| Disposition des cartes | `cardVariant` : `classic` / `overlay` |
| Vocabulaire | `offerNoun`, `bookingCta`, `extrasTitle`, `searchPlaceholder` |
| Informations affichées sur les cartes | `facts` : `stars`, `bedrooms`, `surface`, `capacity`… |
| Règles de réservation et affichage des prix | `rules` |
| Arguments marketing | `features`, `tagline`, `pitch`, `hero.image` |

Ajouter un 4ᵉ service = ajouter une entrée dans `PLATFORMS` + des offres en base.

## 2. Design System

Deux niveaux, tous **paramétrés par le thème courant** : ils n'utilisent que des utilitaires
sémantiques (`bg-primary`, `text-ink`, `text-muted`, `border-line`, `rounded-card`,
`rounded-control`, `font-display`), jamais une couleur en dur.

- **`ui/`, les atomes** : `Button` (variantes `primary` / `accent` / `outline` / `ghost` / `light`, tailles,
  icône, état `loading`, rend un `<Link>` si `href`), `Card`, `Badge` (tons), `Input` / `Select`
  (libellé, aide, erreur, icône), `Modal`, `Toast`, `Rating`, `Stars`, `Price`, `Skeleton`,
  `EmptyState`, `Alert`, `Icon` (registre par nom, ce qui permet de référencer une icône depuis la configuration).
- **`patterns/`, les compositions métier** : `OfferCard` (une seule carte pour hôtel, maison et chambre d'hôtes,
  avec 2 dispositions), `BookingWidget`, `OfferExplorer` (filtres synchronisés
  avec l'URL), `Hero` (3 dispositions), `Navbar` (marque et liens contextuels, sélecteur de services)…

## 3. Authentification unifiée (SSO)

**Principe : les trois services sont des routes de la même application, donc à la même adresse.
Un seul cookie de session les authentifie donc tous.**

```
Navigateur                       API Express                                  Base
   │  POST /api/auth/login  ───────►  vérifie scrypt(password)  ──────────────►  users
   │  ◄── Set-Cookie: hh_session=<JWT HS256>; HttpOnly; SameSite=Lax; Path=/
   │
   │  GET /hotelhub        ── cookie ──►  page affichée ; GET /api/auth/me   → utilisateur connecté
   │  GET /room-renting    ── cookie ──►  même cookie, même utilisateur     → aucune reconnexion
   │  POST /api/bookings   ── cookie ──►  requireUser() → 401 si absent
```

- **Jeton** : JWT HS256 (`sub`, `role`, `exp`) signé avec `AUTH_SECRET`, vérifié en temps constant.
- **Cookie `httpOnly`** : le jeton est inaccessible au JavaScript (protection contre le vol par XSS).
  `SameSite=Lax` bloque les requêtes POST intersites (CSRF) ; `Secure` est activé en production.
- **Côté client** : un seul `AuthProvider` monté à la racine, au-dessus de la landing et des 3 services.
  Changer de service ne le démonte jamais. Au démarrage, il demande l'utilisateur courant à l'API (`/api/auth/me`). `BroadcastChannel` propage connexion et déconnexion aux autres onglets.
- **Accès libre jusqu'à la souscription** : aucune page n'exige de compte, sauf `/compte`.
  Le `BookingWidget` appelle `requireAuth(action)` : si l'utilisateur n'est pas connecté, une fenêtre
  de connexion ou d'inscription s'ouvre, puis **la réservation reprend automatiquement**.
- **Mots de passe** : `scrypt` avec un sel aléatoire de 16 octets. Les redirections `?next=` n'acceptent que des chemins internes.

**Évolution si les services sont un jour séparés en sous-domaines** (`hotelhub.hh.cm`, `rooms.hh.cm`) :
poser le cookie avec `Domain=.hh.cm` pour qu'il couvre tous les sous-domaines. **Si ce sont des domaines totalement distincts** :
un fournisseur d'identité central (OpenID Connect, par exemple Keycloak) et un flux *Authorization Code + PKCE* ;
chaque service redirige vers l'IdP, qui reconnaît sa propre session et renvoie l'utilisateur immédiatement, sans nouvelle saisie.

## 4. Stratégie de thématisation

1. `ThemeTokens` (`frontend/src/theme/tokens.js`) définit le contrat : `primary`, `accent`, `surface`, `surfaceAlt`,
   `card`, `ink`, `muted`, `line`, `heroOverlay`, `fontDisplay`, `radiusCard`, `radiusControl`…
2. `<ThemeScope platform="…">` convertit les tokens en variables CSS `--hh-*` posées sur un élément.
3. `globals.css` (Tailwind v4, `@theme inline`) expose ces variables en utilitaires :
   `--color-primary: var(--hh-primary)`, `--radius-card: var(--hh-radius-card)`, etc.
4. Les thèmes sont **imbriquables** : sur la landing, chaque vitrine est rendue dans le thème de
   son service ; dans « Mes réservations », chaque carte garde la couleur de son service.

Ce qui varie au-delà des couleurs : typographie de titre, arrondis (angles vifs pour House Renting,
formes pilules pour Room Renting), dégradé des images, disposition du hero et des cartes, images.
La cohérence globale tient au fait que la structure, la police de texte (Inter), les espacements et la navigation sont communs.

## 5. Landing page et redirection

1. **Hero Housing and Hosting** avec trois accès directs, chacun aux couleurs de son service.
2. **« Comment ça marche »** : explorer librement, un seul compte, passer d'un service à l'autre.
3. **Une vitrine par service** (`PlatformShowcase`) : accroche, arguments, 3 offres coup de cœur,
   bouton **« Découvrir en détail »** vers `/{platform}`, et lien vers toutes les offres. Les vitrines alternent leur disposition.
4. **Appel à l'action final** (création de compte).

Dans chaque service, la barre de navigation permet de passer aux autres services, et le bloc `OtherPlatforms`
y renvoie aussi en bas de page. La session est conservée.

## 6. Backend recommandé

| Couche | Choix livré (développement) | Recommandation production |
|---|---|---|
| API | Express (`backend/server.js`) : une API REST unique | identique |
| Base | SQLite intégré à Node (`node:sqlite`), sans dépendance | **PostgreSQL** (même schéma) avec Prisma ou Drizzle |
| Sessions | JWT HS256 dans un cookie httpOnly | identique, avec rotation des clés ; Redis si l'on veut révoquer les sessions |
| Fichiers / images | URL distantes | stockage objet (S3 / MinIO) et CDN |

**Schéma commun** : `users` (comptes uniques), `offers` (colonne `platform` qui distingue les services, et champs
optionnels `stars` / `bedrooms` / `surface`), `bookings` (référencent `offer_id` et dénormalisent `platform`).

**Règles par service** (`shared/price-units.js`)

| Service | Étapes d'une réservation | Prix en vitrine |
|---|---|---|
| HotelHub | à payer → payée → acceptée par l'hôtel → terminée | oui |
| House Renting | à payer (total ou acompte de 50 %) → confirmée → terminée | non, seulement au paiement |
| Room Renting | demande → réponse de l'hôte sous 24 h → terminée | aucun : échange gratuit |

Le montant est toujours recalculé par l'API. Un logement ne peut pas être réservé deux fois aux mêmes dates ;
une maison entière ou un hôtel privatisé bloque toutes ses chambres.

## 7. Plan de développement

| Phase | Contenu | Livrable | Statut |
|---|---|---|---|
| 0. Cadrage | Analyse des 3 projets, modèle de domaine commun | ce document | ✅ |
| 1. Fondations | Tokens, ThemeScope, design system `ui/` | composants atomiques thémables | ✅ |
| 2. Backend | Schéma, seed, auth JWT, API offres et réservations | API REST testée | ✅ |
| 3. SSO | AuthProvider, requireAuth, page connexion, modale | connexion unique pour les 3 services | ✅ |
| 4. Sous-plateformes | `/:platform` : accueil, exploration, détail, réservation | 3 services fonctionnels | ✅ |
| 5. Landing et compte | vitrines, « Mes réservations » multi-services | parcours complet | ✅ |
| 6. Production | PostgreSQL, paiement (Mobile Money / carte), e-mails de confirmation | mise en ligne | à faire |
| 7. Espaces pros | hôte, directeur, PDG, admin, super-admin | 5 espaces | ✅ |
| 8. Qualité | tests unitaires (pricing, auth), tests E2E (Playwright), accessibilité, CI | pipeline CI | à faire |

## 8. Défis techniques et solutions

| Défi | Solution retenue |
|---|---|
| **State global partagé** entre plateformes | Un seul `AuthProvider` et un seul `ToastProvider` à la racine. Les données métier ne sont pas mises en cache globalement : elles passent par `useAsync` et sont rechargées par clé, ce qui évite les incohérences entre services. |
| **Partage de contexte et de thème** | `ThemeScope` fournit plateforme et thème par contexte React et variables CSS. Les composants appellent `usePlatform()` au lieu de recevoir la configuration en props. |
| **Cohérence des données** (prix, disponibilités) | Calcul du devis partagé front et back ; montant recalculé côté serveur ; transaction `BEGIN IMMEDIATE` contre la double réservation ; offre servie uniquement sous sa plateforme (une maison n'apparaît pas dans HotelHub). |
| **Hétérogénéité des 3 modèles d'origine** (`Chambre` / `Hotel`, `Annonce`, `Listing`) | Modèle `Offer` unique avec champs optionnels et `extras` génériques (services d'hôtel, expériences d'hôte, prestations incluses). |
| **Pas de re-authentification** | Même origine et cookie unique ; utilisateur lu une seule fois au démarrage ; synchronisation entre onglets. |
| **Sécurité** | Cookie httpOnly et SameSite, scrypt, JWT vérifié en temps constant, redirections internes uniquement, validation serveur de toutes les entrées. |
| **Montée en charge** | Base PostgreSQL et pool de connexions ; offres publiques facilement mises en cache (CDN) puisque seules les réservations dépendent de l'utilisateur. |
