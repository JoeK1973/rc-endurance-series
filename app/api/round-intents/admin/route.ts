import { adminDb, requireAdmin } from "@/lib/firebase/admin";
export async function GET(request: Request) {
  try {
    await requireAdmin(request);
    const db = adminDb();
    const [intents, rounds] = await Promise.all([db.collection("round_intents").get(), db.collection("rounds").get()]);
    const roundMap = new Map(rounds.docs.map(d => [d.id, d.data()]));
    const rows = intents.docs.map(d => { const v = d.data(); const round = roundMap.get(v.round_id) || {}; return { id: d.id, ...v, round_name: v.round_name || round.name || "Round", series_year: v.series_year || round.series_year || (round.event_date ? new Date(`${round.event_date}T12:00:00`).getFullYear() : null), created_at: v.created_at?.toDate?.().toISOString() || null }; });
    rows.sort((a: any,b: any) => Number(b.series_year || 0)-Number(a.series_year || 0) || String(a.round_name).localeCompare(String(b.round_name)) || String(a.team_name).localeCompare(String(b.team_name)));
    return Response.json({ intents: rows });
  } catch (e: any) { return Response.json({ error: e?.message === "UNAUTHENTICATED" ? "Please sign in." : "Admin access required." }, { status: e?.message === "UNAUTHENTICATED" ? 401 : 403 }); }
}
