import { ErreurMetier } from "@/serveur/erreurs";
import { genererReleve } from "@/serveur/pdf";
import { consulterTontine } from "@/serveur/services/etat";
import { nomsActeurs } from "@/serveur/services/journal";
import { exigerContexte } from "@/serveur/session";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const c = await exigerContexte();
  const { id } = await params;
  try {
    const etat = await consulterTontine(c, id);
    if (etat.tontine.statut === "constitution") return new Response("La tontine n’a pas démarré.", { status: 409 });
    const pdf = await genererReleve({ etat, acteurs: await nomsActeurs(c.base, id), maintenant: c.maintenant, fuseau: c.fuseau });
    const nom = etat.tontine.nom.normalize("NFD").replace(/\p{M}/gu, "").replace(/[^a-z0-9]+/gi, "-").toLowerCase().replace(/^-|-$/g, "") || "tontine";
    return new Response(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="releve-${nom}.pdf"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (e) {
    if (e instanceof ErreurMetier) return new Response(e.message, { status: 404 });
    throw e;
  }
}
