import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { and, eq, lt, ne } from "drizzle-orm";
import { ecrire, erreurContient, type Base } from "../base";
import { ErreurMetier, invalide } from "../erreurs";
import { sessions, tentatives, utilisateurs } from "../schema";
import { schemaConnexion, schemaInscription, schemaMotDePasse, valider } from "../validation";
import type { Contexte } from "./contexte";

export const DUREE_SESSION = 30 * 86_400_000;
const ESSAIS_MAX = 8;
const FENETRE = 15 * 60_000;
const COUT = { N: 32_768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

export type Utilisateur = { id: string; nom: string; email: string };

function deriver(motDePasse: string, sel: Buffer): Promise<Buffer> {
  return new Promise((ok, ko) =>
    scrypt(motDePasse.normalize("NFKC"), sel, 32, COUT, (e, cle) => (e ? ko(e) : ok(cle))),
  );
}

export async function hacherMotDePasse(motDePasse: string): Promise<string> {
  const sel = randomBytes(16);
  return `${sel.toString("base64url")}.${(await deriver(motDePasse, sel)).toString("base64url")}`;
}

export async function motDePasseCorrect(motDePasse: string, stocke: string): Promise<boolean> {
  const [sel, attendu] = stocke.split(".");
  if (!sel || !attendu) return false;
  const a = Buffer.from(attendu, "base64url");
  const b = await deriver(motDePasse, Buffer.from(sel, "base64url"));
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Même temps de calcul quand le compte n'existe pas : la réponse ne le trahit pas. */
const LEURRE = `${Buffer.alloc(16).toString("base64url")}.${Buffer.alloc(32).toString("base64url")}`;

const hacherJeton = (jeton: string) => createHash("sha256").update(jeton).digest("hex");

export async function inscrire(base: Base, donnees: unknown, maintenant: Date): Promise<Utilisateur> {
  const d = valider(schemaInscription, donnees);
  const u = { id: randomUUID(), nom: d.nom, email: d.email };
  const motDePasse = await hacherMotDePasse(d.motDePasse);
  try {
    await base.insert(utilisateurs).values({ ...u, motDePasse, creeLe: maintenant.getTime() });
  } catch (e) {
    if (erreurContient(e, "UNIQUE")) throw new ErreurMetier("CONFLIT", "Un compte existe déjà avec cette adresse. Connectez-vous.");
    throw e;
  }
  return u;
}

export async function verifierIdentifiants(
  base: Base, donnees: unknown, origine: string, maintenant: Date,
): Promise<Utilisateur> {
  const d = valider(schemaConnexion, donnees);
  const cle = hacherJeton(`${d.email}|${origine}`);
  const t = maintenant.getTime();

  // L'essai est compté avant la vérification : des requêtes parallèles ne passent pas entre les mailles.
  const bloque = await ecrire(base, async (tx) => {
    await tx.delete(tentatives).where(lt(tentatives.debut, t - FENETRE));
    const [e] = await tx.select().from(tentatives).where(eq(tentatives.cle, cle));
    if (e && e.nombre >= ESSAIS_MAX) return true;
    if (e) await tx.update(tentatives).set({ nombre: e.nombre + 1 }).where(eq(tentatives.cle, cle));
    else await tx.insert(tentatives).values({ cle, nombre: 1, debut: t });
    return false;
  });
  if (bloque) throw new ErreurMetier("INTERDIT", "Trop d’essais. Patientez un quart d’heure avant de recommencer.");

  const [u] = await base.select().from(utilisateurs).where(eq(utilisateurs.email, d.email));
  const ok = await motDePasseCorrect(d.motDePasse, u?.motDePasse ?? LEURRE);
  if (!u || !ok) throw invalide("Adresse e-mail ou mot de passe incorrect.");
  await base.delete(tentatives).where(eq(tentatives.cle, cle));
  return { id: u.id, nom: u.nom, email: u.email };
}

export async function ouvrirSession(base: Base, utilisateurId: string, maintenant: Date): Promise<string> {
  const jeton = randomBytes(32).toString("base64url");
  await base.delete(sessions).where(lt(sessions.expireLe, maintenant.getTime()));
  await base.insert(sessions).values({
    id: hacherJeton(jeton), utilisateurId, expireLe: maintenant.getTime() + DUREE_SESSION,
  });
  return jeton;
}

export async function lireSession(base: Base, jeton: string, maintenant: Date): Promise<Utilisateur | null> {
  const [s] = await base
    .select({ id: utilisateurs.id, nom: utilisateurs.nom, email: utilisateurs.email, expireLe: sessions.expireLe })
    .from(sessions)
    .innerJoin(utilisateurs, eq(utilisateurs.id, sessions.utilisateurId))
    .where(eq(sessions.id, hacherJeton(jeton)));
  if (!s || s.expireLe <= maintenant.getTime()) return null;
  return { id: s.id, nom: s.nom, email: s.email };
}

export async function fermerSession(base: Base, jeton: string): Promise<void> {
  await base.delete(sessions).where(eq(sessions.id, hacherJeton(jeton)));
}

/** Change le mot de passe et ferme toutes les autres sessions. */
export async function changerMotDePasse(c: Contexte, donnees: unknown, jetonActuel: string): Promise<void> {
  const d = valider(schemaMotDePasse, donnees);
  const [u] = await c.base.select().from(utilisateurs).where(eq(utilisateurs.id, c.utilisateurId));
  if (!u || !(await motDePasseCorrect(d.actuel, u.motDePasse))) throw invalide("Le mot de passe actuel est incorrect.");
  const motDePasse = await hacherMotDePasse(d.nouveau);
  await ecrire(c.base, async (tx) => {
    await tx.update(utilisateurs).set({ motDePasse }).where(eq(utilisateurs.id, u.id));
    await tx.delete(sessions).where(and(eq(sessions.utilisateurId, u.id), ne(sessions.id, hacherJeton(jetonActuel))));
  });
}

/** N'accepte qu'un chemin interne : « /invitation/x » oui, « //pirate.example » non. */
export function cheminInterne(suite: unknown, defaut = "/tableau"): string {
  if (typeof suite !== "string" || !/^\/(?![/\\])[^\\\s]*$/.test(suite)) return defaut;
  return suite;
}
