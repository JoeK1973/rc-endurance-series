import type { Firestore } from "firebase-admin/firestore";

// Works out, on the server, what the "teams seeking drivers" cards show:
// which upcoming rounds a team still needs drivers for and how many seats
// are open. Uses round intents and team line-ups, which browsers can't read.

export type RecruitingTeam = {
  id: string;
  name: string;
  club: string | null;
  class_name: string | null;
  description: string | null;
  primary_colour: string | null;
  secondary_colour: string | null;
  /** Drivers per team, if the team has set it. */
  team_size: number | null;
  /** Upcoming rounds still needing drivers, e.g. [{ label: "R2", name: "Round 2 - Stafford" }]. */
  needs: { id: string; label: string; name: string }[];
  /** Open seats for the first round in `needs` (null when team_size isn't set). */
  seats_open: number | null;
};

function seasonOf(eventDate: string, seriesYear: unknown) {
  return String(Number(seriesYear) || new Date(`${eventDate}T12:00:00`).getFullYear());
}

export async function loadRecruitingTeams(db: Firestore): Promise<RecruitingTeam[]> {
  const [teamSnap, roundSnap] = await Promise.all([
    db.collection("teams").where("looking_for_drivers", "==", true).get(),
    db.collection("rounds").get(),
  ]);
  if (teamSnap.empty) return [];

  const today = new Date().toISOString().slice(0, 10);
  const rounds = roundSnap.docs
    .map((doc) => ({ id: doc.id, ...doc.data() } as Record<string, any>))
    .filter((round) => typeof round.event_date === "string" && round.event_date)
    .sort((a, b) => a.event_date.localeCompare(b.event_date));

  // Number rounds within their season, so "R2" matches the calendar.
  const numbered = new Map<string, number>();
  const perSeason = new Map<string, number>();
  for (const round of rounds) {
    const season = seasonOf(round.event_date, round.series_year);
    const next = (perSeason.get(season) || 0) + 1;
    perSeason.set(season, next);
    numbered.set(round.id, next);
  }
  const upcoming = rounds.filter((round) => round.event_date >= today);

  const teamIds = teamSnap.docs.map((doc) => doc.id);
  const chunks: string[][] = [];
  for (let i = 0; i < teamIds.length; i += 30) chunks.push(teamIds.slice(i, i + 30));

  const [driverSnaps, intentSnaps] = await Promise.all([
    Promise.all(chunks.map((ids) => db.collection("team_drivers").where("team_id", "in", ids).get())),
    Promise.all(chunks.map((ids) => db.collection("round_intents").where("team_id", "in", ids).get())),
  ]);

  const confirmed = new Map<string, number>(); // `${team}:${round}` -> drivers
  for (const snap of driverSnaps) {
    for (const doc of snap.docs) {
      const data = doc.data();
      const key = `${data.team_id}:${data.round_id}`;
      confirmed.set(key, (confirmed.get(key) || 0) + 1);
    }
  }

  const intents = new Map<string, Set<string>>(); // team -> rounds entered
  for (const snap of intentSnaps) {
    for (const doc of snap.docs) {
      const data = doc.data();
      if (data.status === "cancelled") continue;
      if (!intents.has(data.team_id)) intents.set(data.team_id, new Set());
      intents.get(data.team_id)!.add(String(data.round_id));
    }
  }

  return teamSnap.docs
    .map((doc) => {
      const data = doc.data();
      const size = Number(data.team_size);
      const teamSize = Number.isInteger(size) && size > 0 ? size : null;
      const entered = intents.get(doc.id);
      const candidates = entered && entered.size ? upcoming.filter((round) => entered.has(round.id)) : upcoming;
      const needs = candidates
        .filter((round) => teamSize === null || (confirmed.get(`${doc.id}:${round.id}`) || 0) < teamSize)
        .map((round) => ({ id: round.id, label: `R${numbered.get(round.id) || "?"}`, name: String(round.name || "") }));
      const first = needs[0];
      return {
        id: doc.id,
        name: String(data.name || ""),
        club: typeof data.club === "string" && data.club ? data.club : null,
        class_name: typeof data.class_name === "string" && data.class_name ? data.class_name : null,
        description: typeof data.description === "string" && data.description.trim() ? data.description.trim() : null,
        primary_colour: typeof data.primary_colour === "string" ? data.primary_colour : null,
        secondary_colour: typeof data.secondary_colour === "string" ? data.secondary_colour : null,
        team_size: teamSize,
        needs,
        seats_open: teamSize !== null && first ? teamSize - (confirmed.get(`${doc.id}:${first.id}`) || 0) : null,
      };
    })
    .filter((team) => team.name)
    .sort((a, b) => a.name.localeCompare(b.name));
}
