export const dynamic = "force-dynamic";

import { adminDb } from "@/lib/firebase/admin";
import { loadRecruitingTeams } from "@/lib/server/recruitingTeams";

// Public list of teams looking for drivers, with the rounds they still need
// drivers for and how many seats are open. No manager details are returned.
export async function GET() {
  try {
    const teams = await loadRecruitingTeams(adminDb());
    return Response.json(
      { teams },
      { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } },
    );
  } catch (error: any) {
    console.error("GET /api/public/teams failed:", error?.message || error);
    return Response.json({ error: "Could not load teams." }, { status: 500 });
  }
}
