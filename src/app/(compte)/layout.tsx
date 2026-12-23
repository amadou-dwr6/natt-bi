import { Marque } from "@/composants/elements";

export default function MiseEnPageCompte({ children }: { children: React.ReactNode }) {
  return (
    <div className="sur-fonce min-h-[calc(100dvh-28px)] bg-bissap px-4 pb-12 pt-5">
      <div className="mx-auto max-w-md">
        <div className="mb-6 text-lait"><Marque /></div>
        <main className="overflow-hidden rounded-3xl bg-lait">
          <div className="lisere" />
          <div className="p-5 sm:p-8">{children}</div>
        </main>
      </div>
    </div>
  );
}
