// Small helpers for drawing badges for teams and drivers: initials and a
// colour pair picked consistently from the name, so the same team always
// gets the same colours.

const palettes: [string, string][] = [
  ["#D11E26", "#5A0B10"], // racing red
  ["#2F5BFF", "#0E1F66"], // series blue
  ["#1F9D5B", "#0A3D24"], // green
  ["#E08A00", "#5C3A00"], // amber
  ["#8A5CF6", "#2E1A66"], // violet
  ["#0E9AA7", "#06393E"], // teal
];

export function initialsOf(name: string | null | undefined, fallback = "?") {
  const words = (name || "").trim().split(/\s+/).filter(Boolean);
  const letters = words.slice(0, 2).map((word) => word[0]?.toUpperCase() || "").join("");
  return letters || fallback;
}

export function paletteFor(name: string | null | undefined): [string, string] {
  const text = (name || "").toLowerCase();
  let hash = 0;
  for (let i = 0; i < text.length; i += 1) hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
  return palettes[hash % palettes.length];
}

/** Inline style for a badge or banner in the name's colours. */
export function gradientFor(name: string | null | undefined, angle = 135) {
  const [from, to] = paletteFor(name);
  return { background: `linear-gradient(${angle}deg, ${from}, ${to})` };
}
