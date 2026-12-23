import { Preparation } from "@/composants/preparation";
import { chargerTontine } from "@/serveur/pages";

export default async function PageTontine({ params }: PageProps<"/tontines/[id]">) {
  const v = await chargerTontine((await params).id);
  return v.tontine.statut === "constitution" ? <Preparation vue={v} /> : null;
}
