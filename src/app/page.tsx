import Link from "next/link";
import { Calebasse } from "@/composants/calebasse";
import { Marque } from "@/composants/elements";
import { bouton } from "@/composants/styles";
import { utilisateurCourant } from "@/serveur/session";

const EXEMPLE = [
  { rang: 41, quoi: "Cotisation de Moussa", montant: "+10 000", barre: true },
  { rang: 42, quoi: "Annulation du n° 41 : saisi pour la mauvaise personne", montant: "−10 000", barre: false },
  { rang: 43, quoi: "Cotisation de Mariam", montant: "+10 000", barre: false },
];

export default async function Accueil() {
  const utilisateur = await utilisateurCourant();
  return (
    <>
      <div className="sur-fonce bg-bissap text-lait">
        <header className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
          <Marque />
          <Link href={utilisateur ? "/tableau" : "/connexion"} className="min-h-11 content-center font-bold underline-offset-4 hover:underline">
            {utilisateur ? "Mes cercles" : "Connexion"}
          </Link>
        </header>
        <div className="mx-auto grid max-w-5xl items-center gap-8 px-5 pb-14 pt-6 md:grid-cols-2 md:pb-20 md:pt-12">
          <div>
            <h1 className="text-5xl sm:text-6xl">La calebasse tourne. Chacun la reçoit.</h1>
            <p className="mt-5 max-w-md text-lg text-lait/90">
              Le carnet de votre tontine, ouvert à tout le cercle : qui a cotisé, qui reçoit, et quand vient votre tour.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href={utilisateur ? "/tontines/nouvelle" : "/inscription"} className={bouton.mangue}>Créer une tontine</Link>
              {!utilisateur && <Link href="/connexion" className={bouton.contourClair}>J’ai déjà un compte</Link>}
            </div>
          </div>
          <Calebasse
            className="mx-auto w-full max-w-sm"
            description="Exemple : une tontine de huit membres au quatrième tour, 50 000 F réunis sur 80 000."
            collecte={50_000}
            cagnotte={80_000}
            segments={Array.from({ length: 8 }, (_, i) => ({
              numero: i + 1, etat: i < 3 ? "verse" : i === 3 ? "courant" : "a_venir", moi: i === 5,
            }))}
          />
        </div>
      </div>
      <div className="lisere" />

      <main className="mx-auto max-w-5xl px-5 py-14 md:py-20">
        <section>
          <h2 className="text-3xl sm:text-4xl">Du premier appel au dernier tour</h2>
          <ol className="mt-8 grid gap-8 md:grid-cols-3">
            {[
              ["Réunissez le cercle", "Fixez la cotisation, le rythme et le nombre de places, puis envoyez un lien. Chacun lit les règles avant d’entrer."],
              ["Fixez les tours", "Choisissez l’ordre ensemble ou laissez le sort décider. Le tirage a lieu une seule fois, et chacun peut le revérifier."],
              ["Faites tourner", "Quand toutes les parts sont là, la cagnotte part au bénéficiaire. Une fois, jamais deux."],
            ].map(([titre, texte], i) => (
              <li key={titre} className="border-t-4 border-bissap pt-4">
                <h3 className="text-xl"><span className="text-bissap">{i + 1}.</span> {titre}</h3>
                <p className="mt-2 text-terre">{texte}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="mt-16 grid items-center gap-8 md:mt-24 md:grid-cols-2">
          <div>
            <h2 className="text-3xl sm:text-4xl">Un carnet qu’on ne rature pas</h2>
            <p className="mt-4 text-terre">
              Une erreur ne s’efface pas, elle se corrige au grand jour par une écriture inverse. Chaque ligne porte
              l’empreinte de la précédente : une retouche après coup casse la chaîne, et le journal le signale.
            </p>
          </div>
          <ul className="panneau divide-y divide-trait">
            {EXEMPLE.map((e) => (
              <li key={e.rang} className="flex items-baseline gap-3 py-3">
                <span className="text-sm text-terre">n° {e.rang}</span>
                <span className={`flex-1 ${e.barre ? "text-terre line-through" : ""}`}>{e.quoi}</span>
                <span className={`whitespace-nowrap font-bold ${e.barre ? "text-terre line-through" : ""}`}>{e.montant}</span>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <footer className="bg-encre px-5 py-10 text-mangue-pale">
        <div className="mx-auto max-w-5xl">
          <p className="max-w-xl">
            Calebasse est un projet de démonstration. Les paiements sont entièrement simulés : l’application ne se
            connecte à aucune banque ni à aucun service de mobile money, et ne garde aucun fonds.
          </p>
        </div>
      </footer>
    </>
  );
}
