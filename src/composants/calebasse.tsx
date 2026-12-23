import { useId } from "react";
import { formaterNombre } from "@/domaine/montants";

export type Segment = { numero: number; etat: "verse" | "courant" | "a_venir"; moi?: boolean };

const C = 160;
const point = (r: number, a: number): [number, number] => {
  const rad = ((a - 90) * Math.PI) / 180;
  return [Number((C + r * Math.cos(rad)).toFixed(2)), Number((C + r * Math.sin(rad)).toFixed(2))];
};

function arc(r1: number, r2: number, a1: number, a2: number): string {
  const grand = a2 - a1 > 180 ? 1 : 0;
  return `M${point(r2, a1).join(" ")}A${r2} ${r2} 0 ${grand} 1 ${point(r2, a2).join(" ")}L${point(r1, a2).join(" ")}A${r1} ${r1} 0 ${grand} 0 ${point(r1, a1).join(" ")}Z`;
}

/**
 * La calebasse vue de dessus. Le bord compte un segment par tour, gravé quand la cagnotte
 * est versée ; l'intérieur se remplit au fil des cotisations du tour en cours.
 */
export function Calebasse({
  segments, collecte, cagnotte, className, mini = false, description,
}: {
  segments: Segment[];
  collecte: number;
  cagnotte: number;
  className?: string;
  mini?: boolean;
  description: string;
}) {
  const id = useId();
  const pas = 360 / Math.max(segments.length, 1);
  const part = cagnotte > 0 ? Math.min(collecte / cagnotte, 1) : 0;
  const niveau = C + 94 - 188 * part;
  const vague = part > 0 && part < 1 ? 10 : 0;
  const liquide = `M60 ${niveau}q25 ${-vague} 50 0t50 0t50 0t50 0V270H60Z`;
  const motifs = ["a", "b", "c"].map((m) => `${id}-${m}`);

  const texte = (couleur: string, couleurDouce: string) => (
    <g textAnchor="middle" fill={couleur}>
      <text x={C} y={C + 6} fontFamily="var(--font-enseigne)" fontSize={collecte >= 1_000_000 ? 32 : 40}>
        {formaterNombre(collecte)}
      </text>
      <text x={C} y={C + 32} fontSize="14" fontWeight="600" fill={couleurDouce}>
        sur {formaterNombre(cagnotte)} F
      </text>
    </g>
  );

  return (
    <svg viewBox="0 0 320 320" role="img" aria-label={description} className={className}>
      <defs>
        <pattern id={motifs[0]} width="14" height="14" patternUnits="userSpaceOnUse">
          <rect width="14" height="14" fill="#4a2015" />
          <path d="M0 14 7 3l7 11z" fill="#e9bd7f" />
        </pattern>
        <pattern id={motifs[1]} width="12" height="12" patternUnits="userSpaceOnUse">
          <rect width="12" height="12" fill="#4a2015" />
          <circle cx="6" cy="6" r="2.8" fill="#e9bd7f" />
        </pattern>
        <pattern id={motifs[2]} width="12" height="12" patternUnits="userSpaceOnUse">
          <rect width="12" height="12" fill="#4a2015" />
          <path d="M-1 9 6 2l7 7" stroke="#e9bd7f" strokeWidth="2.6" fill="none" />
        </pattern>
        <clipPath id={`${id}-bol`}><circle cx={C} cy={C} r="94" /></clipPath>
        <clipPath id={`${id}-plein`}><path d={liquide} /></clipPath>
      </defs>
      <circle cx={C} cy={C} r="158" fill="#4a2015" />
      <circle cx={C} cy={C} r="154" fill="#cf8d45" />
      {segments.map((s, i) => {
        const ecart = segments.length > 1 ? 0.8 : 0.01;
        const a1 = i * pas + ecart;
        const a2 = (i + 1) * pas - ecart;
        const [x, y] = point(125, (i + 0.5) * pas);
        const fond =
          s.etat === "verse" ? `url(#${motifs[i % 3]})` : s.etat === "courant" ? "#f5ab1e" : "#e9bd7f";
        return (
          <g key={s.numero}>
            <path d={arc(102, 148, a1, a2)} fill={fond} />
            {!mini && segments.length <= 24 && (
              <>
                {s.etat === "verse" && <circle cx={x} cy={y} r="13" fill="#4a2015" />}
                <text
                  x={x} y={y + 6} textAnchor="middle" fontSize={s.etat === "courant" ? 22 : 16}
                  fontFamily="var(--font-enseigne)" fill={s.etat === "verse" ? "#fffaf0" : "#4a2015"}
                >
                  {s.numero}
                </text>
              </>
            )}
            {s.moi && <path d={arc(149, 158, a1, a2)} fill="#fffaf0" />}
          </g>
        );
      })}
      <circle cx={C} cy={C} r="99" fill="#4a2015" />
      <circle cx={C} cy={C} r="94" fill="#36100f" />
      <g clipPath={`url(#${id}-bol)`}>
        <path d={liquide} fill="#f5ab1e" />
        {!mini && (
          <>
            {texte("#fffaf0", "#e9bd7f")}
            {/* Même texte en sombre, visible seulement sur la partie remplie. */}
            <g clipPath={`url(#${id}-plein)`} aria-hidden>
              <rect x="60" y={niveau - 12} width="200" height="220" fill="#f5ab1e" />
              {texte("#36100f", "#4a2015")}
            </g>
          </>
        )}
      </g>
    </svg>
  );
}
