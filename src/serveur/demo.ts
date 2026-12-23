/** Comptes publics de démonstration, créés par `npm run db:seed`. */
export const DEMO_ACTIVE = process.env.DEMO === "1";
export const MOT_DE_PASSE_DEMO = "calebasse-demo";
export const COMPTES_DEMO = [
  { nom: "Awa Ndiaye", email: "awa@demo.calebasse", titre: "gérante" },
  { nom: "Moussa Traoré", email: "moussa@demo.calebasse", titre: "trésorier" },
  { nom: "Mariam Kouassi", email: "mariam@demo.calebasse", titre: "membre" },
] as const;
