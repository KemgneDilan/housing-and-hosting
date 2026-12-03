# Housing and Hosting

Une plateforme et un seul compte pour **HotelHub**, **House Renting** et **Room Renting**.

- `frontend/` : React + Tailwind (Vite, React Router), en `.jsx`
- `backend/` : API Node.js (Express), base SQLite
- `shared/` : calcul des prix et dates, utilisés par les deux

## Lancer (Node.js 22.13 ou plus)

```bash
npm run setup   # la première fois seulement
npm run dev     # lance l'API et le site ensemble
```

Puis ouvrir http://localhost:5180. `Ctrl+C` arrête tout.

**Erreur 502 ?** L'API (port 4000) ne tourne pas : arrêter puis relancer `npm run dev` depuis ce dossier, pas depuis `frontend/`.

## Comptes de démonstration (mot de passe : `demo1234`)

| Rôle | E-mail |
|---|---|
| Voyageur | `demo@housing.cm` |
| Hôte House Renting | `hote.maison@housing.cm` |
| Hôte Room Renting | `hote@housing.cm` |
| Directeur d'hôtel | `directeur@housing.cm` |
| PDG | `pdg@housing.cm` |
| Administrateur | `admin@housing.cm` |
| Super-administrateur | `superadmin@housing.cm` |

Les données sont dans `backend/data/`. Pour repartir de zéro : arrêter l'API et supprimer ce dossier.

Tests des règles métier : `cd backend && npm test`

## Mettre en ligne (Vercel + Turso)

1. Créer une base sur https://turso.tech et copier son adresse et son jeton.
2. Copier `backend/.env.example` en `backend/.env.online` et le remplir.
3. Préparer la base, une seule fois : `cd backend && npm run setup:online`
4. Importer le dépôt sur https://vercel.com/new et y mettre `DATABASE_URL`, `DATABASE_AUTH_TOKEN` et `AUTH_SECRET`.

En ligne, les comptes d'exemple n'ont pas le mot de passe `demo1234`.

## Où modifier quoi ?

| Je veux changer… | Fichier |
|---|---|
| Couleurs, textes, images d'un service | `frontend/src/config/platforms.js` |
| Une page | `frontend/src/pages/` |
| Un bouton, une carte, la navbar… | `frontend/src/design-system/` |
| Les adresses des pages | `frontend/src/App.jsx` |
| Afficher ou cacher les prix d'un service (`publicPrices`) | `shared/price-units.js` |
| La traduction anglaise | `frontend/src/i18n/en.js` |
| Les règles de réservation et de paiement | `backend/bookings.js` |
| Les offres de démonstration | `backend/seed.js` et `backend/seed-data/` |
