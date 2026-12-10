"use client";

import { useId } from "react";

type CarSilhouetteProps = {
  /** The team's racing class name, e.g. "GT12", "GT3", "LMP", "Hypercar". */
  className?: string | null;
  /** Width in pixels; height follows the drawing. */
  width?: number;
  title?: string;
};

/** Prototype classes get the Hypercar/LMP shape; everything else gets the GT3 shape. */
export function isPrototypeClass(className?: string | null) {
  return /lmp|hypercar|prototype|lmh|lmdh|dpi/i.test(className || "");
}

const RED = "#D11E26";
const WHITE = "#F4F6FA";
const BLUE = "#2F5BFF";
const GLASS = "#0B1019";
const TYRE = "#06080D";
const RIM = "#C9D2DF";

// Both cars face left. viewBox 0 0 240 90, wheel centres at y = 70.

// GT3: 911-style coupe. Low nose, bonnet rising to a raked windscreen,
// rounded roof, fastback tail and a rear wing on short stands.
const GT_BODY =
  "M12 70 C7 69 4 66 4 62 C4 58 8 55 14 53 C22 50 32 47 44 46 C56 45 66 45 76 42 C86 38 94 30 104 24 C114 18 124 16 134 16 C148 16 160 21 172 29 C180 34 190 37 200 39 C214 41 226 45 230 52 C232 56 232 62 231 66 C231 68 230 70 228 70 L208 70 A21 21 0 0 0 166 70 L74 70 A21 21 0 0 0 32 70 Z";
const GT_FRONT_GLASS = "M100 38 C106 31 112 25 120 22 C123 21 126 20.5 129 20.5 L130 38 Z";
const GT_REAR_GLASS = "M136 20.5 C148 21 158 25 166 31 C164 34 160 37 156 38 L136 38 Z";
const GT_DOOR = "M96 41 C95 50 96 58 100 63 L152 63 C154 55 155 47 154 40";
const GT_WHEELS = [53, 187];

// Hypercar / LMP, drawn nose-right then mirrored: long and low, forward
// cockpit canopy, front wheel humps, shark fin and a full-width tail wing.
const LMP_BODY =
  "M8 70 C6 65 6 60 8 56 L18 54 C40 53 60 52 80 50 C96 48 104 44 112 36 C118 30 126 28 136 28 C146 28 152 31 158 36 C164 40 170 42 178 41 C186 39 194 38 202 40 C212 43 222 49 230 56 C234 60 236 65 236 70 L208 70 A21 21 0 0 0 166 70 L80 70 A21 21 0 0 0 38 70 Z";
const LMP_GLASS = "M121 33 C127 30.5 135 30.5 143 31.5 L153 39.5 L116 40.5 C117.5 37 119 35 121 33 Z";
const LMP_FIN = "M120 31 C98 33 56 38 16 41 L16 57 L60 56 L100 51 L119 42 Z";
const LMP_WHEELS = [59, 187];

function Wheel({ cx }: { cx: number }) {
  const spokes = [0, 1, 2, 3, 4].map((i) => {
    const angle = ((i * 72 - 90) * Math.PI) / 180;
    return { x: cx + 11.5 * Math.cos(angle), y: 70 + 11.5 * Math.sin(angle) };
  });
  return (
    <g>
      <circle cx={cx} cy="70" r="18" fill={TYRE} />
      <circle cx={cx} cy="70" r="12" fill={RIM} />
      {spokes.map((end, i) => (
        <line key={i} x1={cx} y1="70" x2={end.x} y2={end.y} stroke={TYRE} strokeWidth="2.6" strokeLinecap="round" />
      ))}
      <circle cx={cx} cy="70" r="3" fill={TYRE} />
    </g>
  );
}

/** A generic GT3 car or Le Mans Hypercar silhouette in the series' red, white and blue. */
export default function CarSilhouette({ className, width = 120, title }: CarSilhouetteProps) {
  const clipId = `car-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const prototype = isPrototypeClass(className);
  const label = title || (prototype ? "Le Mans Hypercar silhouette" : "GT3 car silhouette");
  const body = prototype ? LMP_BODY : GT_BODY;

  return (
    <svg viewBox="0 0 240 90" width={width} height={(width * 90) / 240} role="img" aria-label={label}>
      <defs>
        <clipPath id={clipId}>
          <path d={body} />
        </clipPath>
      </defs>

      <g transform={prototype ? "translate(240 0) scale(-1 1)" : undefined}>
        {prototype ? (
          <>
            <path d={LMP_FIN} fill={RED} />
            <rect x="2" y="37" width="32" height="5" rx="1.5" fill={WHITE} />
            <rect x="2" y="33" width="3.5" height="20" rx="1" fill={WHITE} />
          </>
        ) : (
          <>
            <path d="M200 30 L236 26 L237 31 L201 34 Z" fill={WHITE} />
            <path d="M210 33 C211 37 211 40 209 43" stroke={WHITE} strokeWidth="3" fill="none" strokeLinecap="round" />
            <path d="M226 31 C227 35 227 39 225 45" stroke={WHITE} strokeWidth="3" fill="none" strokeLinecap="round" />
          </>
        )}

        <path d={body} fill={RED} />
        <g clipPath={`url(#${clipId})`}>
          <rect x="0" y="54" width="240" height="5" fill={WHITE} />
          <rect x="0" y="59" width="240" height="5" fill={BLUE} />
        </g>

        {prototype ? (
          <path d={LMP_GLASS} fill={GLASS} />
        ) : (
          <>
            <path d={GT_FRONT_GLASS} fill={GLASS} />
            <path d={GT_REAR_GLASS} fill={GLASS} />
            <path d={GT_DOOR} fill="none" stroke="#7A0E14" strokeWidth="1.4" />
          </>
        )}

        {(prototype ? LMP_WHEELS : GT_WHEELS).map((cx) => <Wheel key={cx} cx={cx} />)}
      </g>
    </svg>
  );
}
