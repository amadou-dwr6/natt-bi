import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { ouvrirBase, type Base } from "./base";
import type { Contexte } from "./services/contexte";
import { DUREE_SESSION, fermerSession, lireSession, ouvrirSession, type Utilisateur } from "./services/comptes";

export const FUSEAU = process.env.APP_FUSEAU || "Africa/Abidjan";
const COOKIE = "calebasse_session";

const global = globalThis as unknown as { baseCalebasse?: Base };
/** Une seule connexion par processus, conservée entre les rechargements à chaud. */
export function base(): Base {
  return (global.baseCalebasse ??= ouvrirBase(
    process.env.DATABASE_URL || "file:calebasse.db",
    process.env.DATABASE_AUTH_TOKEN,
  ));
}

export const utilisateurCourant = cache(async (): Promise<Utilisateur | null> => {
  const jeton = (await cookies()).get(COOKIE)?.value;
  return jeton ? lireSession(base(), jeton, new Date()) : null;
});

export const exigerContexte = cache(async (): Promise<Contexte & { utilisateur: Utilisateur }> => {
  const utilisateur = await utilisateurCourant();
  if (!utilisateur) redirect("/connexion");
  return { base: base(), utilisateurId: utilisateur.id, utilisateur, maintenant: new Date(), fuseau: FUSEAU };
});

export async function jetonCourant(): Promise<string> {
  return (await cookies()).get(COOKIE)?.value ?? "";
}

export async function connecter(utilisateurId: string): Promise<void> {
  const jeton = await ouvrirSession(base(), utilisateurId, new Date());
  (await cookies()).set(COOKIE, jeton, {
    httpOnly: true,
    sameSite: "lax",
    secure: (await origineSite()).startsWith("https:"),
    path: "/",
    maxAge: DUREE_SESSION / 1000,
  });
}

export async function deconnecter(): Promise<void> {
  const c = await cookies();
  const jeton = c.get(COOKIE)?.value;
  if (jeton) await fermerSession(base(), jeton);
  c.delete(COOKIE);
}

export async function adresseIp(): Promise<string> {
  return (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
}

/**
 * Adresse mise dans les e-mails. En production elle vient de la configuration, jamais de la requête :
 * un en-tête Host falsifié enverrait sinon le lien secret vers le site d'un pirate.
 */
export async function adresseDuSite(): Promise<string | null> {
  if (process.env.APP_ADRESSE) return process.env.APP_ADRESSE.replace(/\/+$/, "");
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return process.env.NODE_ENV === "production" ? null : origineSite();
}

export async function origineSite(): Promise<string> {
  const h = await headers();
  const hote = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (/^(localhost|127\.)/.test(hote) ? "http" : "https");
  return `${proto.split(",")[0]}://${hote}`;
}
