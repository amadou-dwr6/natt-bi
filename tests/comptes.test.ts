import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Base } from "@/serveur/base";
import {
  accepterDemande, changerMotDePasse, cheminInterne, creerReinitialisation, DUREE_REINITIALISATION, DUREE_SESSION, fermerSession,
  inscrire, lireSession, ouvrirSession, reinitialisationValable, reinitialiserMotDePasse, verifierIdentifiants,
} from "@/serveur/services/comptes";
import { reinitialisations, sessions, utilisateurs } from "@/serveur/schema";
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
  describe("mot de passe oublié", () => {
    const email = "oubli@exemple.test";
    const nouveau = "un nouveau secret";
    beforeAll(async () => { await inscrire(base, { nom: "Oubli", email, motDePasse: "ancien secret" }, t0); });
    const jetonPour = async (t = t0) => (await creerReinitialisation(base, email, t))!.jeton;

    it("change le mot de passe une seule fois et ferme toutes les sessions", async () => {
      const jeton = await jetonPour();
      const id = (await verifierIdentifiants(base, { email, motDePasse: "ancien secret" }, "ip", t0)).id;
      const session = await ouvrirSession(base, id, t0);
      const r = await Promise.allSettled([1, 2, 3].map(() => reinitialiserMotDePasse(base, { jeton, nouveau }, t0)));
      expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
      expect(await lireSession(base, session, t0)).toBeNull();
      await expect(verifierIdentifiants(base, { email, motDePasse: "ancien secret" }, "ip", t0)).rejects.toThrow();
      expect((await verifierIdentifiants(base, { email, motDePasse: nouveau }, "ip", t0)).id).toBe(id);
    });
    it("le lien expire, et un nouveau lien remplace l'ancien", async () => {
      const vieux = await jetonPour();
      const jeton = await jetonPour();
      expect(await reinitialisationValable(base, vieux, t0)).toBe(false);
      expect(await reinitialisationValable(base, jeton, plus(DUREE_REINITIALISATION - 1))).toBe(true);
      await expect(reinitialiserMotDePasse(base, { jeton, nouveau }, plus(DUREE_REINITIALISATION))).rejects.toMatchObject({ code: "INTROUVABLE" });
      await expect(reinitialiserMotDePasse(base, { jeton, nouveau: "court" }, t0)).rejects.toMatchObject({ code: "INVALIDE" });
      expect(await reinitialisationValable(base, jeton, t0)).toBe(true); // une saisie refusée ne brûle pas le lien
      expect((await base.select().from(reinitialisations)).some((x) => x.id === jeton)).toBe(false);
    });
    it("un changement de mot de passe annule le lien en attente", async () => {
      const jeton = await jetonPour();
      const { id } = await verifierIdentifiants(base, { email, motDePasse: nouveau }, "ip", t0);
      await changerMotDePasse({ base, utilisateurId: id, maintenant: t0, fuseau: "UTC" }, { actuel: nouveau, nouveau: "troisième secret" }, "x");
      expect(await reinitialisationValable(base, jeton, t0)).toBe(false);
    });
    it("limite les e-mails et traite un compte inconnu de la même façon", async () => {
      expect(await creerReinitialisation(base, "personne@exemple.test", t0)).toBeNull();
      for (const adresse of [email, "personne@exemple.test"]) {
        for (let i = 0; i < 3; i++) expect(await accepterDemande(base, { email: adresse }, `ip-${adresse}`, t0)).toBe(adresse);
        await expect(accepterDemande(base, { email: adresse }, "autre-ip", t0)).rejects.toMatchObject({ code: "INTERDIT" });
      }
    });
  });
  it("n'accepte que des redirections internes", () => {
    expect(cheminInterne("/invitation/abc")).toBe("/invitation/abc");
    for (const s of ["//pirate.example", "/\\pirate.example", "https://pirate.example", "javascript:x", "/a\\b", "", null]) {
      expect(cheminInterne(s)).toBe("/tableau");
    }
  });
});
