import { jeton, url } from "./env";
import { ouvrirBase } from "../src/serveur/base";
import { migrer } from "../src/serveur/migrer";

await migrer(ouvrirBase(url, jeton));
console.log(`Migrations appliquées sur ${url}`);
