export const ROLES = ["gerant", "tresorier", "membre"] as const;
export type Role = (typeof ROLES)[number];

export const LIBELLE_ROLE: Record<Role, string> = {
  gerant: "Gérant",
  tresorier: "Trésorier",
  membre: "Membre",
};

export type Action =
  | "consulter"
  | "payer_sa_part"
  | "encaisser_pour_autrui"
  | "verser_cagnotte"
  | "annuler_ecriture"
  | "relancer"
  | "inviter"
  | "gerer_membres"
  | "configurer"
  | "demarrer";

/** Unique table de vérité des droits. Le serveur la consulte à chaque écriture. */
const DROITS: Record<Role, ReadonlySet<Action>> = {
  gerant: new Set<Action>([
    "consulter",
    "payer_sa_part",
    "encaisser_pour_autrui",
    "verser_cagnotte",
    "annuler_ecriture",
    "relancer",
    "inviter",
    "gerer_membres",
    "configurer",
    "demarrer",
  ]),
  tresorier: new Set<Action>([
    "consulter",
    "payer_sa_part",
    "encaisser_pour_autrui",
    "verser_cagnotte",
    "annuler_ecriture",
    "relancer",
  ]),
  membre: new Set<Action>(["consulter", "payer_sa_part"]),
};

export function peut(role: Role, action: Action): boolean {
  return DROITS[role].has(action);
}
