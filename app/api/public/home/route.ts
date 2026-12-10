export const dynamic = "force-dynamic";

import { adminDb } from "@/lib/firebase/admin";
import { loadRecruitingTeams } from "@/lib/server/recruitingTeams";

// Public summary for the home page: this season's rounds and the teams that
// are looking for drivers. Firestore only lets signed-in users read rounds
// and teams, so this route reads them with the Admin SDK and returns only
// the fields the home page shows (no manager ids, emails or results links).

type RoundStatus = "results" | "next" | "open" | "closed" | "completed";

function seasonOf(eventDate: string, seriesYear: unknown) {
  const year = Number(seriesYear);
  return String(year || new Date(`${eventDate}T12:00:00`).getFullYear());
}

function closingDate(eventDate: string, override: unknown) {
  if (typeof override === "string" && override) return new Date(`${override}T23:59:59`);
  const date = new Date(`${eventDate}T12:00:00`);
  date.setDate(date.getDate() - 7);
  return date;
}

export async function GET() {
  try {
    const db = adminDb();
    const roundSnap = await db.collection("rounds").get();

    const now = new Date();
    const today = now.toISOString().slice(0, 10);

    const all = roundSnap.docs
      .map((doc) => ({ id: doc.id, ...doc.data() } as Record<string, any>))
      .filter((round) => typeof round.event_date === "string" && round.event_date)
      .sort((a, b) => a.event_date.localeCompare(b.event_date));

    const next = all.find((round) => round.event_date >= today);
    const anchor = next || all[all.length - 1];
    const season = anchor ? seasonOf(anchor.event_date, anchor.series_year) : "";
    const seasonRounds = all.filter((round) => seasonOf(round.event_date, round.series_year) === season);

    const rounds = seasonRounds.map((round, index) => {
      let status: RoundStatus;
      if (typeof round.results_url === "string" && round.results_url.trim()) status = "results";
      else if (round.event_date < today) status = "completed";
      else if (next && round.id === next.id) status = "next";
      else if (round.registration_open !== false && closingDate(round.event_date, round.registration_close_override) >= now) status = "open";
      else status = "closed";
      return {
        id: round.id,
        number: index + 1,
        name: String(round.name || `Round ${index + 1}`),
        event_date: round.event_date,
        venue: typeof round.venue === "string" ? round.venue : null,
        status,
      };
    });

    const teams = await loadRecruitingTeams(db);

    return Response.json(
      { season, rounds, teams },
      { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } },
    );
  } catch (error: any) {
    console.error("GET /api/public/home failed:", error?.message || error);
    return Response.json({ error: "Could not load the home page summary." }, { status: 500 });
  }
}
