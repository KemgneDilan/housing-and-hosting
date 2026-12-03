// Règles propres à chaque service, partagées par le site et l'API.
export const RULES = {
  // Hôtel : on réserve, on paie, l'hôtel accepte, puis clôture le séjour.
  hotelhub: { firstStatus: "UNPAID", publicPrices: true, paid: true, wallet: false, answerHours: 0 },
  // KamerStay : on paie (total ou acompte) et c'est confirmé. Les prix ne sont pas affichés en vitrine.
  "house-renting": { firstStatus: "UNPAID", publicPrices: false, paid: true, wallet: true, answerHours: 0 },
  // Loomdaah : échange gratuit, l'hôte a 24 h pour répondre.
  "room-renting": { firstStatus: "PENDING", publicPrices: false, paid: false, wallet: false, answerHours: 24 },
};
export const isPlatform = (p) => typeof p === "string" && Object.hasOwn(RULES, p);

/** Statuts qui bloquent le logement. */
export const BLOCKING = ["PENDING", "UNPAID", "PAID", "CONFIRMED"];
export const FINAL = ["COMPLETED", "CANCELLED", "REFUSED", "EXPIRED"];

export const INTERESTS = ["cuisine local", "randonnée", "lecture", "musique", "art", "cinéma", "voyages", "langues", "sport", "photographie", "nature", "culture", "artisanat", "traditions", "danse", "agriculture bio"];
export const HOUSE_TYPES = ["Villa", "Maison", "Appartement", "Duplex", "Bungalow", "Studio", "Suite", "Chambre double", "Dortoir", "Case traditionnelle"];
export const ROOM_TYPES = ["Maison d'Hôtes", "Chambre d'Hôte", "Gîte d'Hôtes", "Chalet d'Hôtes"];
export const HOTEL_TYPES = ["Simple", "Double", "Familiale", "Suite", "Junior Suite", "Suite Présidentielle", "Chambre Standard", "Chambre Supérieure", "Chambre Deluxe"];
export const TYPES = { hotelhub: HOTEL_TYPES, "house-renting": HOUSE_TYPES, "room-renting": ROOM_TYPES };
export const AMENITIES = ["Wifi", "Climatisation", "TV", "Minibar", "Piscine", "Parking", "Restaurant", "Gym", "Spa", "Bar", "Jardin", "Terrasse", "Cuisine équipée", "Eau chaude", "Groupe électrogène", "Forage", "Gardiennage 24h/24", "Petit-déjeuner", "Repas partagés"];
export const FEATURES = ["Vue mer", "Vue montagne", "Calme", "Centre-ville", "Bord de plage", "Accessible PMR", "Animaux acceptés", "Non-fumeur", "Idéal familles", "Idéal télétravail"];
export const PAY_METHODS = {
  hotelhub: ["ORANGE", "MTN", "CARD"],
  "house-renting": ["ORANGE", "MTN", "CARD", "CASH", "WALLET"],
};
