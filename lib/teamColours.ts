import type { CSSProperties } from "react";
import { paletteFor } from "@/lib/identity";

/** The 16 colours a team can choose as its primary and secondary colour. */
export const TEAM_COLOURS: { name: string; hex: string }[] = [
  { name: "Racing red", hex: "#D11E26" },
  { name: "Maroon", hex: "#7A0E14" },
  { name: "Orange", hex: "#F06A0F" },
  { name: "Amber", hex: "#FFB020" },
  { name: "Yellow", hex: "#FFE14D" },
  { name: "Lime", hex: "#8BD13A" },
  { name: "Racing green", hex: "#0F6B3A" },
  { name: "Teal", hex: "#0E9AA7" },
  { name: "Sky blue", hex: "#38A8F0" },
  { name: "Series blue", hex: "#2F5BFF" },
  { name: "Navy", hex: "#14245C" },
  { name: "Purple", hex: "#7A3CE0" },
  { name: "Pink", hex: "#E8458B" },
  { name: "White", hex: "#F4F6FA" },
  { name: "Silver", hex: "#9AA4B2" },
  { name: "Black", hex: "#12151C" },
];

const valid = new Set(TEAM_COLOURS.map((colour) => colour.hex.toUpperCase()));

/** Returns the colour if it is one of the palette colours, otherwise "". */
export function cleanTeamColour(value: unknown) {
  const text = typeof value === "string" ? value.trim().toUpperCase() : "";
  return valid.has(text) ? text : "";
}

export function teamColourName(hex: string) {
  return TEAM_COLOURS.find((colour) => colour.hex.toUpperCase() === hex.toUpperCase())?.name || "";
}

function channels(hex: string) {
  const value = hex.replace("#", "");
  return [0, 2, 4].map((i) => parseInt(value.slice(i, i + 2), 16));
}

/** Mixes a colour towards black (amount 0–1). */
function darken(hex: string, amount: number) {
  const [r, g, b] = channels(hex).map((c) => Math.round(c * (1 - amount)));
  return `#${[r, g, b].map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

function isLight(hex: string) {
  const [r, g, b] = channels(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.4;
}

export type TeamLivery = {
  primary: string;
  secondary: string;
  /** Background for a team band or banner. */
  band: CSSProperties;
  /** Background for the diagonal stripes on the band. */
  stripes: CSSProperties;
  /** Text colours that stay readable on the band. */
  text: string;
  subtext: string;
};

/**
 * Works out how a team's band looks: primary colour as the base, secondary
 * colour as the diagonal stripes. Teams that haven't chosen colours get a
 * colour picked from their name.
 */
export function teamLivery(primaryValue: unknown, secondaryValue: unknown, teamName?: string | null): TeamLivery {
  const primary = cleanTeamColour(primaryValue) || paletteFor(teamName)[0].toUpperCase();
  const secondary = cleanTeamColour(secondaryValue) || primary;
  const light = isLight(primary);
  const stripe = secondary === primary
    ? (light ? "rgba(6, 8, 13, 0.18)" : "rgba(255, 255, 255, 0.2)")
    : secondary;

  return {
    primary,
    secondary,
    band: { background: `linear-gradient(120deg, ${primary} 0%, ${primary} 35%, ${darken(primary, light ? 0.18 : 0.45)} 100%)` },
    stripes: { background: `linear-gradient(90deg, ${stripe} 0 22%, transparent 22% 36%, ${stripe} 36% 52%, transparent 52%)` },
    text: light ? "#0B1019" : "#FFFFFF",
    subtext: light ? "rgba(11, 16, 25, 0.72)" : "rgba(255, 255, 255, 0.8)",
  };
}
