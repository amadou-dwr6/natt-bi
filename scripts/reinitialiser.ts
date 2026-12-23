/** Efface la base LOCALE et la recrée avec les données de démonstration. */
import { rmSync } from "node:fs";
import { url } from "./env";
import { ouvrirBase } from "../src/serveur/base";
import { migrer } from "../src/serveur/migrer";
import { semer } from "../src/serveur/semer";

if (!url.startsWith("file:")) {
  console.error(`Refusé : ${url} n’est pas une base locale.`);
  process.exit(1);
}
const fichier = url.slice("file:".length);
for (const suffixe of ["", "-wal", "-shm", "-journal"]) rmSync(fichier + suffixe, { force: true });
const base = ouvrirBase(url);
await migrer(base);
await semer(base, new Date(), process.env.APP_FUSEAU || "Africa/Abidjan");
console.log(`Base ${fichier} recréée avec les données de démonstration.`);
