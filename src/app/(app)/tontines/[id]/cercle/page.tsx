import { actionDeplacer, actionModifier, actionRetirer, actionRole, actionSupprimer } from "@/actions/tontines";
import { FormulaireTontine } from "@/composants/form-tontine";
import { Envoyer, Fenetre, Formulaire } from "@/composants/formulaire";
import { Icone } from "@/composants/icones";
import { Pastille } from "@/composants/pastille";
import { Regles } from "@/composants/regles";
import { LIBELLE_ROLE, ROLES } from "@/domaine/permissions";
import { chargerTontine } from "@/serveur/pages";
import { aujourdhui } from "@/serveur/services/contexte";
import { exigerContexte } from "@/serveur/session";

export default async function PageCercle({ params }: PageProps<"/tontines/[id]/cercle">) {
  const v = await chargerTontine((await params).id);
  const t = v.tontine;
  const jour = aujourdhui(await exigerContexte());
  const preparation = t.statut === "constitution";
  const ordonner = preparation && t.ordre === "fixe" && v.peut("configurer");
  const numeroDe = new Map(v.tours.map((x) => [x.beneficiaireId, x.numero]));

  return (
    <div className="grid grid-cols-1 gap-8 md:grid-cols-[minmax(0,6fr)_minmax(0,5fr)]">
      <section>
        <h2 className="text-2xl">Les membres</h2>
        {ordonner && <p className="mt-1 text-terre">Cette liste est l’ordre des tours. Utilisez les flèches pour la ranger.</p>}
        <ol className="panneau mt-4 divide-y divide-trait py-1! sm:py-2!">
          {v.membres.map((m, i) => (
            <li key={m.id} className="flex items-center gap-2.5 py-3" data-testid={`membre-${m.nom}`}>
              {ordonner && <span className="w-5 text-center font-enseigne text-lg">{i + 1}</span>}
              <Pastille id={m.id} nom={m.nom} taille={40} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold">{m.nom}{m.id === v.moi.id && <span className="font-normal text-terre"> (vous)</span>}</p>
                <p className="text-sm text-terre">{LIBELLE_ROLE[m.role]}{numeroDe.has(m.id) && `, tour ${numeroDe.get(m.id)}`}</p>
              </div>
              {ordonner && (
                <Formulaire action={actionDeplacer} className="-mx-1 flex">
                  <input type="hidden" name="tontineId" value={t.id} />
                  <input type="hidden" name="membreId" value={m.id} />
                  <Envoyer variante="discret" className="px-2!" name="sens" value="monter" disabled={i === 0} aria-label={`Monter ${m.nom}`} enCoursTexte={<Icone nom="haut" />}><Icone nom="haut" /></Envoyer>
                  <Envoyer variante="discret" className="px-2!" name="sens" value="descendre" disabled={i === v.membres.length - 1} aria-label={`Descendre ${m.nom}`} enCoursTexte={<Icone nom="bas" />}><Icone nom="bas" /></Envoyer>
                </Formulaire>
              )}
              {v.peut("gerer_membres") && (
                <Fenetre titre={m.nom} declencheur="Gérer" variante="discret" className="px-1.5!" libelle={`Gérer ${m.nom}`}>
                  <Formulaire action={actionRole}>
                    <input type="hidden" name="tontineId" value={t.id} />
                    <input type="hidden" name="membreId" value={m.id} />
                    <fieldset className="mb-4 grid gap-2">
                      <legend className="mb-2 font-bold">Rôle</legend>
                      {ROLES.map((r) => (
                        <label key={r} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border-2 border-trait px-4 py-2 has-checked:border-bissap has-checked:bg-mil">
                          <input type="radio" name="role" value={r} defaultChecked={m.role === r} className="size-4 accent-bissap" />
                          <span>
                            <strong>{LIBELLE_ROLE[r]}</strong>
                            <span className="block text-sm text-terre">
                              {r === "gerant" ? "Organise le cercle et tient la caisse." : r === "tresorier" ? "Encaisse, verse et corrige le journal." : "Paie sa part et consulte tout."}
                            </span>
                          </span>
                        </label>
                      ))}
                    </fieldset>
                    <Envoyer className="w-full">Enregistrer le rôle</Envoyer>
                  </Formulaire>
                  {preparation && m.id !== v.moi.id && (
                    <Formulaire action={actionRetirer} className="mt-3">
                      <input type="hidden" name="tontineId" value={t.id} />
                      <input type="hidden" name="membreId" value={m.id} />
                      <Envoyer variante="contour" className="w-full">Retirer du cercle</Envoyer>
                    </Formulaire>
                  )}
                </Fenetre>
              )}
            </li>
          ))}
        </ol>
      </section>
      <section className="panneau self-start">
        <h2 className="text-2xl">Les règles</h2>
        {t.description && <p className="mt-2">{t.description}</p>}
        <div className="mt-3"><Regles tontine={t} /></div>
        {!preparation && <p className="mt-3 text-sm text-terre">Figées depuis le démarrage.</p>}
        {preparation && v.peut("configurer") && (
          <div className="mt-4 flex flex-wrap gap-2">
            <Fenetre titre="Modifier les règles" declencheur="Modifier" variante="contour">
              <FormulaireTontine action={actionModifier} valeurs={t} minimum={jour} texteEnvoi="Enregistrer" />
            </Fenetre>
            <Fenetre titre="Supprimer la tontine" declencheur="Supprimer" variante="discret">
              <p>« {t.nom} » et ses inscriptions seront supprimées. Aucun paiement n’a encore été enregistré.</p>
              <Formulaire action={actionSupprimer} className="mt-5">
                <input type="hidden" name="tontineId" value={t.id} />
                <Envoyer variante="danger" className="w-full">Supprimer définitivement</Envoyer>
              </Formulaire>
            </Fenetre>
          </div>
        )}
      </section>
    </div>
  );
}
