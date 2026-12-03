// ============================================================
//  Configuration des sous-plateformes.
//  C'est le SEUL endroit où les 3 services diffèrent : textes,
//  thème, images, dispositions, unité de prix, faits affichés…
//  Ajouter une 4e plateforme = ajouter une entrée ici (+ des offres en base).
// ============================================================

import { RULES, isPlatform } from "@shared/price-units.js";

export const PLATFORMS = {
  hotelhub: {
    id: "hotelhub",
    name: "HotelHub",
    logo: "hotel",
    tagline: "Les meilleurs hôtels du Cameroun, réservés en quelques clics.",
    pitch:
      "Comparez les chambres des hôtels sélectionnés à Douala, Yaoundé, Kribi et ailleurs : disponibilités en temps réel, services de l'établissement et échanges directs avec l'hôtel.",
    inspiredBy: "HotelHub",
    hero: {
      variant: "centered",
      eyebrow: "Réservation d'hôtels",
      title: "Votre chambre d'hôtel, sans compromis",
      subtitle:
        "Des établissements vérifiés, partout au Cameroun.",
      image:
        "https://images.unsplash.com/photo-1566073771259-6a8506099945?w=1800&auto=format&fit=crop&q=80",
    },
    cardVariant: "classic",
    offerNoun: { singular: "chambre d'hôtel", plural: "chambres d'hôtel" },
    rules: RULES["hotelhub"],
    searchPlaceholder: "Hôtel, ville, type de chambre…",
    facts: ["stars", "category", "capacity"],
    extrasTitle: "Services de l'établissement",
    bookingCta: "Réserver la chambre",
    features: [
      {
        icon: "badge-check",
        title: "Hôtels vérifiés",
        text: "Chaque établissement est contrôlé par notre équipe.",
      },
      {
        icon: "zap",
        title: "Disponibilités en direct",
        text: "Vous voyez tout de suite les chambres libres à vos dates.",
      },
      {
        icon: "concierge",
        title: "Services inclus",
        text: "Petit-déjeuner, navette, spa : tout est visible avant de réserver.",
      },
    ],
    theme: {
      dark: { primary: "#A678E8", primaryHover: "#B98FF0", onPrimary: "#1C1230", surface: "#1C1714", surfaceAlt: "#2A2522", card: "#26201C" },
      primary: "#531F8F",
      primaryHover: "#3F176D",
      onPrimary: "#FFFFFF",
      accent: "#C5A031",
      onAccent: "#1C1714",
      surface: "#FBF9F6",
      surfaceAlt: "#F2ECE4",
      card: "#FFFFFF",
      ink: "#1C1714",
      muted: "#655D57",
      line: "#E7DFD4",
      heroOverlay:
        "linear-gradient(180deg, rgba(40,12,72,.45) 0%, rgba(28,23,20,.80) 100%)",
      fontDisplay: "'Playfair Display', Georgia, serif",
      radiusCard: "1rem",
      radiusControl: "0.625rem",
    },
  },

  "house-renting": {
    id: "house-renting",
    name: "House Renting",
    logo: "house",
    tagline: "Villas, maisons et appartements, rien que pour vous.",
    pitch:
      "Posez vos valises dans une maison entière : villas en bord de mer, maisons familiales, appartements meublés. Plus d'espace, plus d'intimité, et un hôte identifié à votre écoute.",
    inspiredBy: "KamerStay",
    hero: {
      variant: "split",
      eyebrow: "Maisons entières",
      title: "Une maison entière, rien que pour vous",
      subtitle:
        "De l'espace, du calme et une cuisine à vous : des maisons choisies dans tout le Cameroun.",
      image:
        "https://images.unsplash.com/photo-1613490493576-7fde63acd811?w=1600&auto=format&fit=crop&q=80",
    },
    cardVariant: "classic",
    offerNoun: { singular: "maison", plural: "maisons" },
    rules: RULES["house-renting"],
    searchPlaceholder: "Ville, quartier, villa, appartement…",
    facts: ["category", "bedrooms", "surface", "capacity"],
    extrasTitle: "Inclus dans votre séjour",
    bookingCta: "Réserver cette maison",
    features: [
      { icon: "key", title: "Toute la maison pour vous", text: "Aucune pièce partagée : vous vivez à votre rythme, en famille ou entre amis." },
      { icon: "utensils", title: "Comme à la maison", text: "Cuisine équipée, salon, jardin : cuisinez, recevez, détendez-vous." },
      { icon: "users", title: "Idéal à plusieurs", text: "Plusieurs chambres et de grands espaces communs pour rester ensemble." },
      { icon: "shield", title: "Hôtes vérifiés", text: "Chaque hôte a fait contrôler sa pièce d'identité." },
      { icon: "wallet", title: "Paiement souple", text: "Mobile Money, carte, porte-monnaie ou espèces, avec acompte possible." },
      { icon: "compass", title: "Partout au Cameroun", text: "De la plage de Kribi aux hauts plateaux de Bafoussam." },
    ],
    theme: {
      dark: { primary: "#8FC7A8", primaryHover: "#A5D6BA", onPrimary: "#12291F", surface: "#121A16", surfaceAlt: "#1A2520", card: "#1F2B25" },
      primary: "#1A3C2E",
      primaryHover: "#12291F",
      onPrimary: "#F7F3EC",
      accent: "#C9943A",
      onAccent: "#1C1C1C",
      surface: "#F7F3EC",
      surfaceAlt: "#EDE3D3",
      card: "#FFFDF9",
      ink: "#1C1C1C",
      muted: "#5E5A52",
      line: "#E1D5C2",
      heroOverlay:
        "linear-gradient(180deg, rgba(26,60,46,.35) 0%, rgba(26,60,46,.75) 100%)",
      fontDisplay: "'Cormorant Garamond', Georgia, serif",
      radiusCard: "0.375rem",
      radiusControl: "0.25rem",
    },
  },

  "room-renting": {
    id: "room-renting",
    name: "Room Renting",
    logo: "bed",
    tagline: "Des chambres d'hôtes chez l'habitant, pour vivre le pays.",
    pitch:
      "Séjournez chez des hôtes passionnés : repas partagés, balades guidées, ateliers. Une chambre confortable et une vraie rencontre, de Kribi à Maroua.",
    inspiredBy: "Loomdaah",
    hero: {
      variant: "banner",
      eyebrow: "Chambres d'hôtes",
      title: "Ta maison est chez moi",
      subtitle:
        "Des chambres chez l'habitant et des hôtes qui partagent leur culture.",
      image:
        "https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?w=1800&auto=format&fit=crop&q=80",
    },
    cardVariant: "overlay",
    offerNoun: { singular: "chambre d'hôtes", plural: "chambres d'hôtes" },
    rules: RULES["room-renting"],
    searchPlaceholder: "Ville, hôte, expérience…",
    facts: ["category", "capacity"],
    extrasTitle: "Expériences proposées par l'hôte",
    bookingCta: "Séjourner chez l'hôte",
    features: [
      { icon: "heart", title: "Un échange gratuit", text: "L'accueil repose sur l'entraide et le partage entre membres." },
      { icon: "users", title: "Une vraie rencontre", text: "Partagez le quotidien d'une famille et repartez avec des amis." },
      { icon: "utensils", title: "Repas partagés", text: "Découvrez la cuisine locale à la table de vos hôtes." },
      { icon: "compass", title: "Expériences offertes", text: "Randonnées, ateliers, contes : votre hôte vous fait vivre sa région." },
      { icon: "sparkles", title: "Des hôtes qui vous ressemblent", text: "Vos centres d'intérêt servent à trouver les hôtes les plus proches de vous." },
      { icon: "shield", title: "Identités vérifiées", text: "Chaque hôte a fait contrôler sa pièce d'identité." },
    ],
    theme: {
      dark: { primary: "#38BDF8", primaryHover: "#7DD3FC", onPrimary: "#0C2A3F", surface: "#111827", surfaceAlt: "#1F2937", card: "#243042" },
      primary: "#0284C7",
      primaryHover: "#0369A1",
      onPrimary: "#FFFFFF",
      accent: "#F59E0B",
      onAccent: "#1E293B",
      surface: "#F8F9FA",
      surfaceAlt: "#E0F2FE",
      card: "#FFFFFF",
      ink: "#1E293B",
      muted: "#526073",
      line: "#DCE3EA",
      heroOverlay:
        "linear-gradient(90deg, rgba(12,74,110,.85) 0%, rgba(12,74,110,.35) 70%, rgba(12,74,110,0) 100%)",
      fontDisplay: "'Outfit', system-ui, sans-serif",
      radiusCard: "1.5rem",
      radiusControl: "999px",
    },
  },
};

export const PLATFORM_IDS = Object.keys(PLATFORMS);

export const isPlatformId = isPlatform;

export function getPlatform(id) {
  return PLATFORMS[id];
}
