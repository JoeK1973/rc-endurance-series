export const dynamic = "force-dynamic";

import { adminDb } from "@/lib/firebase/admin";

// Public list of championship rounds for the Calendar and Results pages.
// Firestore only lets signed-in users read rounds, so this route reads them
// with the Admin SDK and returns only the public round details.

export async function GET() {
  try {
    const snapshot = await adminDb().collection("rounds").get();
    const rounds = snapshot.docs
      .map((doc) => {
        const data = doc.data();
        return {
          id: doc.id,
          name: String(data.name || ""),
          event_date: typeof data.event_date === "string" ? data.event_date : "",
          venue: typeof data.venue === "string" && data.venue ? data.venue : null,
          series_year: Number(data.series_year) || undefined,
          results_url: typeof data.results_url === "string" && data.results_url.trim() ? data.results_url.trim() : null,
          registration_open: data.registration_open !== false,
          registration_close_override:
            typeof data.registration_close_override === "string" && data.registration_close_override
              ? data.registration_close_override
              : null,
          entry_limit: Number(data.entry_limit) || undefined,
        };
      })
      .filter((round) => round.name && round.event_date)
      .sort((a, b) => a.event_date.localeCompare(b.event_date));

    return Response.json(
      { rounds },
      { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } },
    );
  } catch (error: any) {
    console.error("GET /api/public/rounds failed:", error?.message || error);
    return Response.json({ error: "Could not load championship rounds." }, { status: 500 });
  }
}
