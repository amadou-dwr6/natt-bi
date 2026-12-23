"use server";
import { revalidatePath } from "next/cache";
import { marquerLus } from "@/serveur/services/rappels";
import { exigerContexte } from "@/serveur/session";
import { executer, type Resultat } from "./resultat";

export async function actionToutLire(): Promise<Resultat> {
  const c = await exigerContexte();
  return executer(async () => {
    await marquerLus(c);
    revalidatePath("/", "layout");
    return "Rappels marqués comme lus.";
  });
}
