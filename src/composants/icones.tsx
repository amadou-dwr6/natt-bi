const TRACES = {
  cercles: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 5a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 3v5M12 16v5M3 12h5M16 12h5",
  calendrier: "M5 6h14v14H5zM5 10h14M9 3v4M15 3v4",
  rappels: "M6 17V11a6 6 0 1 1 12 0v6l2 2H4zM10 21h4",
  compte: "M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM4 21c1-5 4-6 8-6s7 1 8 6",
  coche: "M5 13l4.5 4.5L19 7",
  attente: "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16ZM12 8v4l3 2",
  retard: "M12 4 3 20h18zM12 10v5M12 17.5v.5",
  avenir: "M6 12h.01M12 12h.01M18 12h.01",
  plus: "M12 5v14M5 12h14",
  retour: "M14 6l-6 6 6 6",
  suite: "M10 6l6 6-6 6",
  haut: "M6 14l6-6 6 6",
  bas: "M6 10l6 6 6-6",
  fichier: "M12 4v11M7 11l5 5 5-5M5 20h14",
} as const;

export type NomIcone = keyof typeof TRACES;

export function Icone({ nom, className = "size-5" }: { nom: NomIcone; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24" aria-hidden className={`shrink-0 ${className}`} fill="none" stroke="currentColor"
      strokeWidth={nom === "avenir" ? 3 : 2} strokeLinecap="round" strokeLinejoin="round"
    >
      <path d={TRACES[nom]} />
    </svg>
  );
}
