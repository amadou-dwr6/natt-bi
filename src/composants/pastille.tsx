/** Avatar en motif de pagne, toujours le même pour une même personne. */
const TEINTES = [
  ["#861a3e", "#f5ab1e"], ["#1c6246", "#e9bd7f"], ["#2f3a7a", "#f5ab1e"],
  ["#b22d17", "#fde2a4"], ["#4a2015", "#cf8d45"], ["#0f5f73", "#fde2a4"],
] as const;

function hachage(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function initiales(nom: string): string {
  const mots = nom.trim().split(/\s+/);
  const premiere = (m: string | undefined) => [...(m ?? "")][0] ?? "";
  return (premiere(mots[0]) + (mots.length > 1 ? premiere(mots.at(-1)) : "")).toUpperCase();
}

export function Pastille({ id, nom, taille = 44 }: { id: string; nom: string; taille?: number }) {
  const h = hachage(id);
  const [fond, motif] = TEINTES[h % TEINTES.length]!;
  const forme = (h >>> 8) % 4;
  return (
    <svg viewBox="0 0 44 44" width={taille} height={taille} aria-hidden className="shrink-0 rounded-full">
      <rect width="44" height="44" fill={fond} />
      {Array.from({ length: 12 }, (_, i) => (
        <g key={i} transform={`rotate(${i * 30} 22 22)`} fill={motif}>
          {forme === 0 && <path d="M18 0h8l-4 7z" />}
          {forme === 1 && <circle cx="22" cy="3.4" r="2.4" />}
          {forme === 2 && <path d="M20.5 0h3v7h-3z" />}
          {forme === 3 && <path d="M22 0l3 3.5L22 7l-3-3.5z" />}
        </g>
      ))}
      <circle cx="22" cy="22" r="14" fill={fond} />
      <text x="22" y="27" textAnchor="middle" fontSize="13" fontWeight="700" fill="#fffaf0">{initiales(nom)}</text>
    </svg>
  );
}
