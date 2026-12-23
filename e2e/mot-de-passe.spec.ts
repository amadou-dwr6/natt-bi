import { createServer, type Server } from "node:net";
import { expect, test } from "@playwright/test";

/** Faux serveur SMTP : accepte tout et garde les messages. */
const messages: string[] = [];
let serveur: Server;
test.beforeAll(async () => {
  serveur = createServer((s) => {
    let donnees = false;
    let tampon = "";
    s.write("220 test\r\n");
    s.on("data", (d) => {
      tampon += d.toString();
      if (donnees) {
        if (!tampon.includes("\r\n.\r\n")) return;
        messages.push(tampon.replace(/=\r\n/g, "").replace(/=3D/g, "="));
        [donnees, tampon] = [false, ""];
        s.write("250 ok\r\n");
        return;
      }
      for (let i; (i = tampon.indexOf("\r\n")) >= 0; ) {
        const ligne = tampon.slice(0, i);
        tampon = tampon.slice(i + 2);
        donnees = ligne === "DATA";
        s.write(donnees ? "354 allez-y\r\n" : ligne === "QUIT" ? "221 fin\r\n" : "250 ok\r\n");
      }
    });
  });
  await new Promise<void>((ok) => serveur.listen(3225, "127.0.0.1", ok));
});
test.afterAll(() => { serveur.close(); });

test("mot de passe oublié, du lien reçu à la reconnexion", async ({ browser }) => {
  const email = `oubli-${Date.now()}@exemple.test`;
  const ancien = await (await browser.newContext()).newPage();
  await ancien.goto("/inscription");
  await ancien.getByLabel("Votre nom").fill("Sira");
  await ancien.getByLabel("Adresse e-mail").fill(email);
  await ancien.getByLabel("Mot de passe").fill("premier secret");
  await ancien.getByRole("button", { name: "Créer mon compte" }).click();
  await ancien.waitForURL("**/tableau");

  const page = await (await browser.newContext()).newPage();
  const demander = async (adresse: string) => {
    await page.goto("/connexion");
    await page.getByRole("link", { name: "Mot de passe oublié ?" }).click();
    await expect(page.getByRole("heading", { name: "Mot de passe oublié" })).toBeVisible();
    await page.getByLabel("Adresse e-mail").fill(adresse);
    await page.getByRole("button", { name: "Recevoir un lien" }).click();
    await expect(page.getByText("Demande enregistrée. Consultez vos e-mails.")).toBeVisible();
  };
  await demander("inconnu@exemple.test"); // même réponse, aucun message
  await demander(email);
  await expect.poll(() => messages.length).toBe(1);
  expect(messages[0]).toContain(`To: ${email}`);
  const lien = /http:\/\/localhost:3200\/reinitialisation\/[\w-]+/.exec(messages[0]!)![0];

  await page.goto(lien);
  await page.getByLabel("Nouveau mot de passe").fill("deuxième secret");
  await page.getByRole("button", { name: "Enregistrer et me connecter" }).click();
  await expect(page.getByRole("heading", { name: "Bonjour Sira" })).toBeVisible();

  await ancien.goto("/tableau");
  await expect(ancien).toHaveURL(/\/connexion/);
  await page.goto(lien);
  await expect(page.getByRole("heading", { name: "Lien expiré" })).toBeVisible();
});
