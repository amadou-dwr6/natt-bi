import { expect, test, type Browser, type Page } from "@playwright/test";

const erreurs: string[] = [];
async function personne(browser: Browser): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  page.on("pageerror", (e) => erreurs.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && !m.text().includes("404")) erreurs.push(m.text());
  });
  return page;
}
async function inscrire(page: Page, nom: string) {
  await page.getByLabel("Votre nom").fill(nom);
  await page.getByLabel("Adresse e-mail").fill(`${nom.toLowerCase()}-${Date.now()}@exemple.test`);
  await page.getByLabel("Mot de passe").fill("un mot de passe long");
  await page.getByRole("button", { name: "Créer mon compte" }).click();
}
const fenetre = (page: Page) => page.locator("dialog[open]");

test("de l'invitation au versement, sans double paiement", async ({ browser }) => {
  const awa = await personne(browser);
  await awa.goto("/inscription");
  await inscrire(awa, "Awa");
  await expect(awa.getByRole("heading", { name: "Bonjour Awa" })).toBeVisible();

  // Création : une décimale est refusée, la saisie est conservée.
  await awa.getByRole("link", { name: "Créer" }).click();
  await awa.getByLabel("Nom de la tontine").fill("Cercle d’essai");
  await awa.getByLabel("Montant par tour").fill("10,5");
  await awa.getByLabel("Nombre de membres").fill("2");
  await awa.getByRole("button", { name: "Créer la tontine" }).click();
  await expect(awa.getByRole("alert").filter({ hasText: "sans décimale" })).toBeVisible();
  await expect(awa.getByLabel("Nom de la tontine")).toHaveValue("Cercle d’essai");
  await awa.getByLabel("Montant par tour").fill("10 000");
  await awa.getByRole("button", { name: "Créer la tontine" }).click();
  await awa.waitForURL(/\/tontines\/[0-9a-f-]{36}$/);
  const url = awa.url();
  await expect(awa.getByRole("button", { name: "Tirer au sort et démarrer" })).toBeDisabled();

  // Invitation : l'inscription ramène bien au lien.
  await awa.getByRole("button", { name: "Créer un lien d’invitation" }).click();
  const lien = await awa.getByTestId("lien-invitation").innerText();
  const binta = await personne(browser);
  await binta.goto(lien);
  await binta.getByRole("link", { name: "Créer un compte pour rejoindre" }).click();
  await inscrire(binta, "Binta");
  await binta.getByRole("button", { name: "Rejoindre en tant que Binta" }).click();
  await expect(binta.getByText("Le gérant démarrera la tontine")).toBeVisible();

  // Une personne extérieure ne voit rien.
  const autre = await personne(browser);
  await autre.goto("/inscription");
  await inscrire(autre, "Curieux");
  await autre.waitForURL("**/tableau");
  await autre.goto(url);
  await expect(autre.getByRole("heading", { name: "Cette page n’existe pas" })).toBeVisible();
  expect((await autre.request.get(`${url}/export`)).status()).toBe(404);

  await awa.reload();
  await awa.getByRole("button", { name: "Tirer au sort et démarrer" }).click();
  await expect(awa.getByRole("heading", { name: "Tour 1 sur 2" })).toBeVisible();

  // Binta, simple membre : aucun bouton de caisse.
  await binta.reload();
  await expect(binta.getByRole("heading", { name: "Tour 1 sur 2" })).toBeVisible();
  await expect(binta.getByRole("button", { name: /Encaisser|Verser|Relancer/ })).toHaveCount(0);

  // Deux onglets ouverts sur le même paiement : un seul passe.
  const onglet = await binta.context().newPage();
  await onglet.goto(url);
  for (const p of [binta, onglet]) await p.getByRole("button", { name: /Payer ma part/ }).click();
  await fenetre(binta).getByRole("button", { name: "Simuler le paiement" }).click();
  await expect(binta.getByText("10 000 F CFA enregistrés (simulation).")).toBeVisible();
  await fenetre(onglet).getByRole("button", { name: "Simuler le paiement" }).click();
  await expect(onglet.getByText("Cette cotisation est déjà payée.")).toBeVisible();

  await awa.reload();
  await awa.getByRole("button", { name: /Payer ma part/ }).click();
  await fenetre(awa).getByRole("button", { name: "Simuler le paiement" }).click();

  // Même chose pour la cagnotte.
  const verser = awa.getByRole("button", { name: /^Verser à/ });
  await expect(verser).toBeVisible();
  const awa2 = await awa.context().newPage();
  await awa2.goto(url);
  await awa2.getByRole("button", { name: /^Verser à/ }).click();
  await verser.click();
  await fenetre(awa).getByRole("button", { name: "Verser la cagnotte simulée" }).click();
  await expect(awa.getByRole("heading", { name: "Tour 2 sur 2" })).toBeVisible();
  await fenetre(awa2).getByRole("button", { name: "Verser la cagnotte simulée" }).click();
  await expect(awa2.getByText("La cagnotte de ce tour est déjà versée.")).toBeVisible();

  // Écriture inverse : l'original reste, la cagnotte est de nouveau à verser.
  await awa.getByRole("link", { name: "Journal" }).click();
  await awa.getByRole("button", { name: "Annuler l’écriture n° 4" }).click();
  await fenetre(awa).getByLabel("Motif").fill("Mauvaise date");
  await fenetre(awa).getByRole("button", { name: "Ajouter l’écriture inverse" }).click();
  await expect(awa.getByText("Annulation du n° 4")).toBeVisible();
  await expect(awa.getByText("Chaîne intacte : 5 écritures")).toBeVisible();

  const pdf = await awa.request.get(`${url}/export`);
  expect(pdf.headers()["content-type"]).toBe("application/pdf");
  expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");
  expect(erreurs).toEqual([]);
});

test("sans connexion, les pages privées renvoient à la connexion", async ({ page }) => {
  for (const chemin of ["/tableau", "/calendrier", "/rappels", "/compte", "/tontines/nouvelle", "/tontines/x/export"]) {
    await page.goto(chemin);
    await expect(page).toHaveURL(/\/connexion/);
  }
});

test("aucune page ne déborde sur un petit téléphone", async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width: 320, height: 640 } })).newPage();
  await page.goto("/connexion");
  await page.getByRole("button", { name: "Awa Ndiaye, gérante" }).click();
  await page.waitForURL("**/tableau");
  const cercles = await page.locator('main a[href^="/tontines/"]').evaluateAll((l) =>
    [...new Set(l.map((a) => new URL((a as HTMLAnchorElement).href).pathname))].filter((p) => p.length > 30),
  );
  expect(cercles).toHaveLength(4);
  const chemins = ["/", "/tableau", "/calendrier", "/rappels", "/compte", "/tontines/nouvelle",
    ...cercles.flatMap((c) => [c, `${c}/cercle`]), `${cercles[0]}/tours`, `${cercles[0]}/journal`];
  for (const c of chemins) {
    await page.goto(c);
    const debord = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(debord, c).toBeLessThanOrEqual(0);
  }
});

test("tirage à chaque tour, dans l'interface", async ({ browser }) => {
  const awa = await personne(browser);
  await awa.goto("/inscription");
  await inscrire(awa, "Nafi");
  await awa.waitForURL("**/tableau");
  await awa.goto("/tontines/nouvelle");
  await awa.getByLabel("Nom de la tontine").fill("Cercle du suspense");
  await awa.getByLabel("Nombre de membres").fill("2");
  await awa.getByRole("radio", { name: /Tiré au sort à chaque tour/ }).check();
  await awa.getByRole("button", { name: "Créer la tontine" }).click();
  await awa.getByRole("button", { name: "Créer un lien d’invitation" }).click();
  const lien = await awa.getByTestId("lien-invitation").innerText();
  const binta = await personne(browser);
  await binta.goto(lien);
  await binta.getByRole("link", { name: "Créer un compte pour rejoindre" }).click();
  await inscrire(binta, "Oumou");
  await binta.getByRole("button", { name: "Rejoindre en tant que Oumou" }).click();
  await expect(binta.getByText("Le gérant démarrera la tontine")).toBeVisible();
  await awa.reload();
  await awa.getByRole("button", { name: "Démarrer la tontine" }).click();
  await expect(awa.getByText("Le sort décidera")).toBeVisible();
  const url = awa.url();
  for (const chemin of [`${url}/tours`, "/tableau", "/calendrier", "/rappels"]) {
    await awa.goto(chemin);
    await expect(awa.locator("h1")).toBeVisible();
  }
  await awa.goto(url);
  await awa.getByRole("button", { name: /Payer ma part/ }).click();
  await fenetre(awa).getByRole("button", { name: "Simuler le paiement" }).click();
  await awa.getByRole("button", { name: "Encaisser la part de Oumou" }).click();
  await fenetre(awa).getByRole("button", { name: "Enregistrer le paiement simulé" }).click();
  await awa.getByRole("button", { name: "Tirer au sort le bénéficiaire" }).click();
  await fenetre(awa).getByRole("button", { name: "Lancer le tirage" }).click();
  await expect(awa.getByText(/Le sort a choisi (Nafi|Oumou) !/)).toBeVisible();
  await expect(awa.getByRole("button", { name: "Tirer au sort le bénéficiaire" })).toHaveCount(0);
  await awa.getByRole("button", { name: /^Verser à/ }).click();
  await fenetre(awa).getByRole("button", { name: "Verser la cagnotte simulée" }).click();
  await expect(awa.getByRole("heading", { name: "Tour 2 sur 2" })).toBeVisible();
  expect((await awa.request.get(`${url}/export`)).status()).toBe(200);
  expect(erreurs).toEqual([]);
});
