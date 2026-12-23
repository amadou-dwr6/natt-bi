import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Base } from "@/serveur/base";
import {
  changerMotDePasse, cheminInterne, DUREE_SESSION, fermerSession, inscrire, lireSession, ouvrirSession, verifierIdentifiants,
} from "@/serveur/services/comptes";
import { sessions, utilisateurs } from "@/serveur/schema";
import { baseDeTest } from "./outils";

let base: Base;
let fermer: () => void;
const t0 = new Date("2027-01-01T12:00:00Z");
const plus = (ms: number) => new Date(t0.getTime() + ms);
beforeAll(async () => { ({ base, fermer } = await baseDeTest()); });
afterAll(() => fermer());

describe("comptes", () => {
  it("inscrit, normalise l'adresse et ne stocke jamais le mot de passe en clair", async () => {
    await inscrire(base, { nom: "Awa", email: " Awa@Exemple.TEST ", motDePasse: "mot de passe long" }, t0);
    const [u] = await base.select().from(utilisateurs);
    expect(u!.email).toBe("awa@exemple.test");
    expect(u!.motDePasse).not.toContain("mot de passe");
    await expect(inscrire(base, { nom: "Bis", email: "awa@exemple.test", motDePasse: "mot de passe long" }, t0))
      .rejects.toMatchObject({ code: "CONFLIT" });
  });
  it.each([{ email: "nul" }, { motDePasse: "court" }, { nom: "" }])("refuse %j", async (o) => {
    await expect(inscrire(base, { nom: "Bob", email: "b@x.test", motDePasse: "assez long !", ...o }, t0))
      .rejects.toMatchObject({ code: "INVALIDE" });
  });
  it("ne distingue pas compte inconnu et mauvais mot de passe", async () => {
    const a = verifierIdentifiants(base, { email: "awa@exemple.test", motDePasse: "faux" }, "ip", t0);
    const b = verifierIdentifiants(base, { email: "personne@exemple.test", motDePasse: "faux" }, "ip", t0);
    const m = await Promise.all([a, b].map((p) => p.catch((e: Error) => e.message)));
    expect(m[0]).toBe(m[1]);
  });
  it("bloque après huit échecs, puis se débloque", async () => {
    const bon = { email: "awa@exemple.test", motDePasse: "mot de passe long" };
    for (let i = 0; i < 8; i++) {
      await expect(verifierIdentifiants(base, { ...bon, motDePasse: "faux" }, "ip2", t0)).rejects.toMatchObject({ code: "INVALIDE" });
    }
    await expect(verifierIdentifiants(base, bon, "ip2", t0)).rejects.toMatchObject({ code: "INTERDIT" });
    expect((await verifierIdentifiants(base, bon, "ip2", plus(16 * 60_000))).nom).toBe("Awa");
  });
  it("les sessions expirent, se ferment et ne stockent qu'une empreinte", async () => {
    const [u] = await base.select().from(utilisateurs);
    const jeton = await ouvrirSession(base, u!.id, t0);
    expect((await base.select().from(sessions))[0]!.id).not.toBe(jeton);
    expect((await lireSession(base, jeton, t0))?.nom).toBe("Awa");
    expect(await lireSession(base, jeton, plus(DUREE_SESSION))).toBeNull();
    const autre = await ouvrirSession(base, u!.id, t0);
    await changerMotDePasse(
      { base, utilisateurId: u!.id, maintenant: t0, fuseau: "UTC" },
      { actuel: "mot de passe long", nouveau: "encore plus long" }, jeton,
    );
    expect(await lireSession(base, autre, t0)).toBeNull();
    await fermerSession(base, jeton);
    expect(await lireSession(base, jeton, t0)).toBeNull();
  });
  it("n'accepte que des redirections internes", () => {
    expect(cheminInterne("/invitation/abc")).toBe("/invitation/abc");
    for (const s of ["//pirate.example", "/\\pirate.example", "https://pirate.example", "javascript:x", "/a\\b", "", null]) {
      expect(cheminInterne(s)).toBe("/tableau");
    }
  });
});
