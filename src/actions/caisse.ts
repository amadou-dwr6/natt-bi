"use server";
import { revalidatePath } from "next/cache";
import { formaterFCFA } from "@/domaine/montants";
import { annulerEcriture, payerCotisation, relancer, tirerBeneficiaire, verserCagnotte } from "@/serveur/services/caisse";
import { exigerContexte } from "@/serveur/session";
import { champ, executer, type Resultat } from "./resultat";

const rafraichir = () => revalidatePath("/", "layout");

export async function actionPayer(f: FormData): Promise<Resultat> {
  const c = await exigerContexte();
  return executer(async () => {
    const { total } = await payerCotisation(c, {
      tontineId: champ(f, "tontineId"),
      tourId: champ(f, "tourId"),
      membreId: champ(f, "membreId"),
      mode: champ(f, "mode"),
      totalAttendu: Number(champ(f, "totalAttendu")),
    });
    rafraichir();
    return `${formaterFCFA(total)} enregistrés (simulation).`;
  });
}

export async function actionTirer(f: FormData): Promise<Resultat> {
  const c = await exigerContexte();
  return executer(async () => {
    const { beneficiaire } = await tirerBeneficiaire(c, { tontineId: champ(f, "tontineId"), tourId: champ(f, "tourId") });
    rafraichir();
    return `Le sort a choisi ${beneficiaire} !`;
  });
}

export async function actionVerser(f: FormData): Promise<Resultat> {
  const c = await exigerContexte();
  return executer(async () => {
    const { montant, beneficiaire } = await verserCagnotte(c, {
      tontineId: champ(f, "tontineId"), tourId: champ(f, "tourId"), mode: champ(f, "mode"),
    });
    rafraichir();
    return `${formaterFCFA(montant)} versés à ${beneficiaire} (simulation).`;
  });
}

export async function actionAnnuler(f: FormData): Promise<Resultat> {
  const c = await exigerContexte();
  return executer(async () => {
    await annulerEcriture(c, {
      tontineId: champ(f, "tontineId"), ecritureId: champ(f, "ecritureId"), motif: champ(f, "motif"),
    });
    rafraichir();
    return "Écriture inverse ajoutée au journal.";
  });
}

export async function actionRelancer(f: FormData): Promise<Resultat> {
  const c = await exigerContexte();
  return executer(async () => {
    await relancer(c, { tontineId: champ(f, "tontineId"), tourId: champ(f, "tourId"), membreId: champ(f, "membreId") });
    rafraichir();
    return "Rappel envoyé dans l’application.";
  });
}
