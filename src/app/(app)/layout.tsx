import { Marque } from "@/composants/elements";
import { Navigation } from "@/composants/liens";
import { exigerContexte } from "@/serveur/session";

export default async function MiseEnPageApp({ children }: { children: React.ReactNode }) {
  await exigerContexte();
  return (
    <div className="pb-24 md:pb-12">
      <div className="sur-fonce bg-bissap text-lait">
        <header className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3 sm:px-6">
          <Marque href="/tableau" />
          <Navigation nonLus={0} />
        </header>
      </div>
      {children}
    </div>
  );
}
