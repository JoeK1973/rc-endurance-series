"use client";

import { useId } from "react";

type CarSilhouetteProps = {
  /** The team's racing class name, e.g. "GT12", "LMP", "Hypercar". */
  className?: string | null;
  /** Width in pixels; height follows the drawing. */
  width?: number;
  title?: string;
};

/** Prototype-style classes get the LMP shape; everything else gets the GT shape. */
export function isPrototypeClass(className?: string | null) {
  return /lmp|hypercar|prototype|lmh|lmdh|dpi/i.test(className || "");
}

const RED = "#D11E26";
const WHITE = "#F4F6FA";
const BLUE = "#2F5BFF";
const GLASS = "#0B1019";
const TYRE = "#06080D";
const RIM = "#5A667A";

// Side-on body outlines (viewBox 0 0 200 64).
const GT_BODY =
  "M8 50 L8 41 L22 36 L52 34 L76 30 L98 21 L126 20 L150 30 L178 34 L193 40 L196 47 L196 51 L178 51 A16 16 0 0 0 146 51 L58 51 A16 16 0 0 0 26 51 Z";
const GT_GLASS = "M102 23 L124 22.5 L141 30 L94 31 Z";

const LMP_BODY =
  "M6 50 L6 40 L18 37 L60 35 L84 30 L100 19 L122 19 L136 30 L150 31 L160 34 L176 36 L190 41 L197 47 L197 51 L180 51 A16 16 0 0 0 148 51 L56 51 A16 16 0 0 0 24 51 Z";
const LMP_GLASS = "M104 22 L120 22 L130 30 L96 31 Z";
const LMP_FIN = "M20 36 L26 24 L100 19 L92 31 Z";

/** A generic GT3 coupe or LMP prototype silhouette in the series' red, white and blue. */
export default function CarSilhouette({ className, width = 110, title }: CarSilhouetteProps) {
  const clipId = useId().replace(/:/g, "");
  const prototype = isPrototypeClass(className);
  const body = prototype ? LMP_BODY : GT_BODY;
  const label = title || (prototype ? "LMP prototype silhouette" : "GT car silhouette");

  return (
    <svg viewBox="0 0 200 64" width={width} height={(width * 64) / 200} role="img" aria-label={label}>
      <defs>
        <clipPath id={clipId}>
          <path d={body} />
        </clipPath>
      </defs>

      {/* Rear wing */}
      {prototype ? (
        <>
          <rect x="2" y="14" width="30" height="5" rx="1.5" fill={WHITE} />
          <rect x="15" y="18" width="3" height="18" fill={WHITE} />
        </>
      ) : (
        <>
          <rect x="4" y="22" width="28" height="4.5" rx="1.5" fill={WHITE} />
          <rect x="16" y="26" width="3" height="11" fill={WHITE} />
        </>
      )}

      {/* Shark fin (LMP only), behind the body */}
      {prototype && <path d={LMP_FIN} fill={RED} />}

      {/* Body in red with white and blue stripes along the sill */}
      <path d={body} fill={RED} />
      <g clipPath={`url(#${clipId})`}>
        <rect x="0" y="41" width="200" height="4" fill={WHITE} />
        <rect x="0" y="45" width="200" height="4" fill={BLUE} />
      </g>

      {/* Glass */}
      <path d={prototype ? LMP_GLASS : GT_GLASS} fill={GLASS} />

      {/* Wheels */}
      <circle cx={prototype ? 40 : 42} cy="51" r="12" fill={TYRE} stroke={RIM} strokeWidth="3" />
      <circle cx={prototype ? 164 : 162} cy="51" r="12" fill={TYRE} stroke={RIM} strokeWidth="3" />
      <circle cx={prototype ? 40 : 42} cy="51" r="4" fill={RIM} />
      <circle cx={prototype ? 164 : 162} cy="51" r="4" fill={RIM} />
    </svg>
  );
}
