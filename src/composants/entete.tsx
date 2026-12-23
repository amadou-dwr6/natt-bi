import type { ReactNode } from "react";

/** Haut de page bissap, terminé par le liseré gravé. */
export function Entete({ titre, children, lisere = true }: { titre: string; children?: ReactNode; lisere?: boolean }) {
  return (
    <>
      <div className="sur-fonce bg-bissap text-lait">
        <div className="mx-auto max-w-4xl px-4 pb-7 pt-4 sm:px-6">
          <h1 className="text-4xl">{titre}</h1>
          {children}
        </div>
      </div>
      {lisere && <div className="lisere" />}
    </>
  );
}

export function Contenu({ children }: { children: ReactNode }) {
  return <main className="mx-auto max-w-4xl px-4 py-7 sm:px-6">{children}</main>;
}
