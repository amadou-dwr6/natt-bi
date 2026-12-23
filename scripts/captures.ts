/** Captures du README. L'app doit tourner avec les données de démo : npm run captures [adresse] */
import { existsSync, mkdirSync } from "node:fs";
import { chromium, type Browser, type Page } from "@playwright/test";

const adresse = process.argv[2] ?? "http://localhost:3000";
const dossier = "docs/captures";
mkdirSync(dossier, { recursive: true });
const executablePath = existsSync("/opt/pw-browsers/chromium") ? "/opt/pw-browsers/chromium" : undefined;

async function ouvrir(nav: Browser, prenom: string | null, largeur = 390, hauteur = 844): Promise<Page> {
  const contexte = await nav.newContext({
    viewport: { width: largeur, height: hauteur }, deviceScaleFactor: 2, locale: "fr-FR", reducedMotion: "reduce",
  });
  const page = await contexte.newPage();
  await page.goto(prenom ? `${adresse}/connexion` : adresse);
  if (prenom) {
    await page.getByRole("button", { name: new RegExp(`^${prenom}`) }).click();
    await page.waitForURL("**/tableau");
  }
  return page;
}
const prendre = (page: Page, nom: string) => page.screenshot({ path: `${dossier}/${nom}.png` });
const cercle = async (page: Page, nom: string) => {
  await page.goto(`${adresse}/tableau`);
  await page.locator("section a", { has: page.getByRole("heading", { name: nom }) }).click();
  await page.getByRole("heading", { level: 1, name: nom }).waitFor();
};

const nav = await chromium.launch({ executablePath });
await Promise.all([
  ouvrir(nav, null).then((p) => prendre(p, "accueil")),
  (async () => {
    const p = await ouvrir(nav, "Awa");
    await prendre(p, "tableau");
    await cercle(p, "Toit de la case");
    await prendre(p, "invitation");
  })(),
  (async () => {
    const p = await ouvrir(nav, "Moussa");
    await cercle(p, "Les commerçants de Dantokpa");
    await prendre(p, "cagnotte");
    await p.getByRole("link", { name: "Tours", exact: true }).click();
    await p.getByRole("heading", { name: "À qui le tour" }).waitFor();
    await prendre(p, "tours");
    await p.getByRole("link", { name: "Journal" }).click();
    const inverse = p.getByText("Motif :").first();
    await inverse.waitFor();
    await inverse.evaluate((e) => e.scrollIntoView({ block: "center" }));
    await prendre(p, "journal");
  })(),
  (async () => {
    const p = await ouvrir(nav, "Mariam");
    await p.goto(`${adresse}/calendrier`);
    await prendre(p, "calendrier");
    await cercle(p, "Djanggi du bureau");
    await p.getByRole("button", { name: /Payer ma part/ }).click();
    await prendre(p, "paiement");
  })(),
  (async () => {
    const p = await ouvrir(nav, "Awa", 1280, 900);
    await cercle(p, "Les commerçants de Dantokpa");
    await prendre(p, "bureau");
  })(),
]);
await nav.close();
console.log(`Captures enregistrées dans ${dossier}`);
