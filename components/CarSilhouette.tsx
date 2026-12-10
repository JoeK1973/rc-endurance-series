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
const RIM = "#6B7891";

// Side-on outlines, nose to the right (viewBox 0 0 240 76, wheel centres y = 60).

// GT3: production-based coupe. Long bonnet, cab-rearward fastback roof,
// flared arches, front splitter and a high swan-neck rear wing.
const GT_BODY =
  "M14 60 C10 56 10 48 14 45 L30 41 C50 39 64 38 72 35 C84 28 96 21 112 19 C124 18 132 18 140 21 C146 24 152 28 158 31 C176 33 196 35 212 39 C222 42 228 48 230 56 L231 60 L204 60 A15 15 0 0 0 172 60 L78 60 A15 15 0 0 0 46 60 Z";
const GT_GLASS = "M104 23 C114 21 126 21 134 23 L147 30.5 L97 31.5 C99 27.5 101 25 104 23 Z";

// Hypercar / LMP: long, low prototype with a forward cockpit canopy,
// front wheel humps, a tall shark fin and a full-width wing at the tail.
const LMP_BODY =
  "M8 60 C6 55 6 50 8 46 L18 44 C40 43 60 42 80 40 C96 38 104 34 112 26 C118 20 126 18 136 18 C146 18 152 21 158 26 C164 30 170 32 178 31 C186 29 194 28 202 30 C212 33 222 39 230 46 C234 50 236 55 236 60 L206 60 A15 15 0 0 0 174 60 L74 60 A15 15 0 0 0 42 60 Z";
const LMP_GLASS = "M121 23 C127 20.5 135 20.5 143 21.5 L153 29.5 L116 30.5 C117.5 27 119 25 121 23 Z";
const LMP_FIN = "M120 21 C98 23 56 28 16 31 L16 47 L60 46 L100 41 L119 32 Z";

/** A generic GT3 car or Le Mans Hypercar/LMP silhouette in the series' red, white and blue. */
export default function CarSilhouette({ className, width = 120, title }: CarSilhouetteProps) {
  const clipId = `car-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const prototype = isPrototypeClass(className);
  const body = prototype ? LMP_BODY : GT_BODY;
  const rear = prototype ? 58 : 62;
  const front = prototype ? 190 : 188;
  const label = title || (prototype ? "Le Mans Hypercar silhouette" : "GT3 car silhouette");

  return (
    <svg viewBox="0 0 240 76" width={width} height={(width * 76) / 240} role="img" aria-label={label}>
      <defs>
        <clipPath id={clipId}>
          <path d={body} />
        </clipPath>
      </defs>

      {prototype ? (
        <>
          {/* Shark fin running back to the tail */}
          <path d={LMP_FIN} fill={RED} />
          {/* Full-width rear wing with end plate */}
          <rect x="2" y="27" width="32" height="5" rx="1.5" fill={WHITE} />
          <rect x="2" y="23" width="3.5" height="20" rx="1" fill={WHITE} />
        </>
      ) : (
        <>
          {/* Swan-neck rear wing, its top edge above the roof line */}
          <path d="M22 13 C30 12 33 20 30 41" fill="none" stroke={WHITE} strokeWidth="3" strokeLinecap="round" />
          <path d="M34 13 C40 13 42 22 40 39.5" fill="none" stroke={WHITE} strokeWidth="2" strokeLinecap="round" opacity="0.55" />
          <rect x="6" y="12.5" width="38" height="5" rx="1.5" fill={WHITE} />
          <rect x="6" y="9" width="3.5" height="14" rx="1" fill={WHITE} />
        </>
      )}

      {/* Body with white and blue stripes along the sill */}
      <path d={body} fill={RED} />
      <g clipPath={`url(#${clipId})`}>
        <rect x="0" y="46" width="240" height="4.5" fill={WHITE} />
        <rect x="0" y="50.5" width="240" height="4.5" fill={BLUE} />
      </g>

      {/* Side glass */}
      <path d={prototype ? LMP_GLASS : GT_GLASS} fill={GLASS} />

      {/* Front splitter */}
      <rect x={prototype ? 206 : 204} y="58.5" width={prototype ? 32 : 30} height="2.5" rx="1" fill={GLASS} />

      {/* Wheels */}
      {[rear, front].map((cx) => (
        <g key={cx}>
          <circle cx={cx} cy="60" r="13" fill={TYRE} stroke={RIM} strokeWidth="3" />
          <circle cx={cx} cy="60" r="5" fill={RIM} />
        </g>
      ))}
    </svg>
  );
}
