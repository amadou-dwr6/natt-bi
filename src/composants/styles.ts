const base =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-5 py-2.5 text-center font-bold leading-tight transition-colors disabled:cursor-not-allowed disabled:opacity-60";

export const bouton = {
  principal: `${base} bg-bissap text-lait hover:bg-bissap-fonce`,
  mangue: `${base} bg-mangue text-encre hover:bg-mangue-pale`,
  contour: `${base} border-2 border-encre/70 text-encre hover:bg-encre hover:text-lait`,
  contourClair: `${base} border-2 border-lait/70 text-lait hover:bg-lait hover:text-encre`,
  danger: `${base} bg-piment text-lait hover:bg-encre`,
  discret:
    "inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-bissap underline-offset-4 hover:underline disabled:opacity-50",
} as const;
export type VarianteBouton = keyof typeof bouton;
