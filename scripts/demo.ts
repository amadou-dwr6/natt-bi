import { jeton, url } from "./env";
import { ouvrirBase } from "../src/serveur/base";
import { COMPTES_DEMO, MOT_DE_PASSE_DEMO } from "../src/serveur/demo";
import { semer } from "../src/serveur/semer";

try {
  await semer(ouvrirBase(url, jeton), new Date(), process.env.APP_FUSEAU || "Africa/Abidjan");
  console.log(`Données de démonstration créées sur ${url}`);
  for (const c of COMPTES_DEMO) console.log(`  ${c.email} (${c.titre})`);
  console.log(`  mot de passe : ${MOT_DE_PASSE_DEMO}`);
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
}
