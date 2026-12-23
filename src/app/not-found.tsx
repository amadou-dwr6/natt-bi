import Link from "next/link";
import { bouton } from "@/composants/styles";

export default function Introuvable() {
  return (
    <main className="mx-auto max-w-md px-5 py-20 text-center">
      <h1 className="text-4xl">Cette page n’existe pas</h1>
      <p className="mt-4">Ou bien elle appartient à un cercle dont vous n’êtes pas membre.</p>
      <Link href="/tableau" className={`${bouton.principal} mt-7`}>Voir mes cercles</Link>
    </main>
  );
}
