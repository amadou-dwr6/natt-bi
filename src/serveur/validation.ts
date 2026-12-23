import { z } from "zod";
import { estDateCivile, FREQUENCES } from "../domaine/dates";
import { MODES } from "../domaine/journal";
import { formaterFCFA, lireMontant, MONTANT_MAX, MONTANT_MIN } from "../domaine/montants";
import { TYPES_PENALITE } from "../domaine/penalites";
import { ORDRES } from "../domaine/tours";
import { invalide } from "./erreurs";

const texte = (min: number, max: number, quoi: string) =>
  z
    .string({ error: `${quoi} : champ obligatoire.` })
    .trim()
    .min(min, min === 1 ? `${quoi} : champ obligatoire.` : `${quoi} : ${min} caractères au minimum.`)
    .max(max, `${quoi} : ${max} caractères au maximum.`);

const montant = z.string({ error: "Indiquez un montant." }).transform((s, ctx) => {
  const v = lireMontant(s);
  if (v === null) {
    ctx.addIssue({ code: "custom", message: "Le montant doit être un nombre entier de francs, sans décimale." });
    return z.NEVER;
  }
  return v;
});

const entier = (min: number, max: number, quoi: string) =>
  z
    .string({ error: `${quoi} : champ obligatoire.` })
    .trim()
    .regex(/^\d{1,9}$/, `${quoi} : entrez un nombre entier.`)
    .transform(Number)
    .refine((n) => n >= min && n <= max, `${quoi} : entre ${min} et ${max}.`);

export const schemaTontine = z
  .object({
    nom: texte(3, 60, "Nom"),
    description: z.string().trim().max(240, "Description : 240 caractères au maximum.").default(""),
    montant: montant.refine(
      (n) => n >= MONTANT_MIN && n <= MONTANT_MAX,
      `La cotisation doit être comprise entre ${formaterFCFA(MONTANT_MIN)} et ${formaterFCFA(MONTANT_MAX)}.`,
    ),
    frequence: z.enum(FREQUENCES, { error: "Choisissez une fréquence." }),
    nombreMembres: entier(2, 50, "Nombre de membres"),
    ordre: z.enum(ORDRES, { error: "Choisissez l’ordre des tours." }),
    premiereEcheance: z.string({ error: "Indiquez une date." }).refine(estDateCivile, "Indiquez une date valide."),
    penaliteType: z.enum(TYPES_PENALITE, { error: "Choisissez une règle de pénalité." }),
    penaliteValeur: z.string().default("0"),
    penaliteGrace: entier(0, 30, "Délai de grâce").default(0),
  })
  .transform((t, ctx) => {
    if (t.penaliteType === "aucune") return { ...t, penaliteValeur: 0, penaliteGrace: 0 };
    const v = lireMontant(t.penaliteValeur);
    const max = t.penaliteType === "pourcentage" ? 100 : t.montant;
    if (v === null || v < 1 || v > max) {
      ctx.addIssue({
        code: "custom",
        path: ["penaliteValeur"],
        message:
          t.penaliteType === "pourcentage"
            ? "La pénalité doit être un pourcentage entier entre 1 et 100."
            : "La pénalité doit être un montant entier, au plus égal à la cotisation.",
      });
      return z.NEVER;
    }
    return { ...t, penaliteValeur: v };
  });

const email = z
  .string({ error: "Indiquez votre adresse e-mail." })
  .trim()
  .toLowerCase()
  .max(254, "Adresse e-mail trop longue.")
  .pipe(z.email("Adresse e-mail invalide."));

const motDePasse = z
  .string({ error: "Indiquez un mot de passe." })
  .min(10, "Le mot de passe doit contenir au moins 10 caractères.")
  .max(200, "Mot de passe trop long.");

export const schemaInscription = z.object({ nom: texte(2, 60, "Nom"), email, motDePasse });
export const schemaConnexion = z.object({ email, motDePasse: z.string().min(1, "Indiquez votre mot de passe.").max(200) });
export const schemaMotDePasse = z.object({ actuel: z.string().min(1, "Indiquez votre mot de passe actuel.").max(200), nouveau: motDePasse });
export const schemaDemande = z.object({ email });
export const schemaNouveau = z.object({ jeton: z.string().min(1).max(100), nouveau: motDePasse });
export const schemaMode = z.enum(MODES, { error: "Choisissez un moyen de paiement simulé." });
export const schemaMotif = texte(3, 200, "Motif");

export function valider<S extends z.ZodType>(schema: S, donnees: unknown): z.output<S> {
  const r = schema.safeParse(donnees);
  if (!r.success) throw invalide(r.error.issues[0]?.message ?? "Saisie invalide.");
  return r.data;
}
