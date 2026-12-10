import { adminDb, requireAdmin } from "@/lib/firebase/admin";
import { FieldValue } from "firebase-admin/firestore";
const VALID_STATUSES = ["intends_to_compete", "waiting_list", "cancelled"] as const;
export async function GET(request: Request) {
  try {
    await requireAdmin(request);
    const db = adminDb();
    const [intents, rounds, teams] = await Promise.all([db.collection("round_intents").get(), db.collection("rounds").get(), db.collection("teams").get()]);
    const roundMap = new Map(rounds.docs.map(d => [d.id, d.data()]));
    const teamMap = new Map(teams.docs.map(d => [d.id, d.data()]));
    const rows = intents.docs.map(d => {
      const v = d.data(); const round = roundMap.get(v.round_id) || {}; const team = teamMap.get(v.team_id) || {};
      return { id: d.id, ...v, class_id: v.class_id || team.class_id || "", class_name: v.class_name || team.class_name || "", status: VALID_STATUSES.includes(v.status) ? v.status : "intends_to_compete", round_name: v.round_name || round.name || "Round", series_year: v.series_year || round.series_year || (round.event_date ? new Date(`${round.event_date}T12:00:00`).getFullYear() : null), created_at: v.created_at?.toDate?.().toISOString() || null };
    });
    rows.sort((a: any,b: any) => Number(b.series_year || 0)-Number(a.series_year || 0) || String(a.round_name).localeCompare(String(b.round_name)) || String(a.team_name).localeCompare(String(b.team_name)));
    return Response.json({ intents: rows });
  } catch (e: any) { return Response.json({ error: e?.message === "UNAUTHENTICATED" ? "Please sign in." : "Admin access required." }, { status: e?.message === "UNAUTHENTICATED" ? 401 : 403 }); }
}
export async function PATCH(request: Request) {
  try {
    await requireAdmin(request);
    const { intentId, status } = await request.json();
    if (typeof intentId !== "string" || !intentId) return Response.json({ error: "Intent ID is required." }, { status: 400 });
    if (!VALID_STATUSES.includes(status)) return Response.json({ error: "Choose a valid registration status." }, { status: 400 });
    const ref = adminDb().collection("round_intents").doc(intentId);
    const snap = await ref.get();
    if (!snap.exists) return Response.json({ error: "Team intention not found." }, { status: 404 });
    await ref.update({ status, updated_at: FieldValue.serverTimestamp() });
    return Response.json({ ok: true, message: "Registration status updated." });
  } catch (e: any) { return Response.json({ error: e?.message === "UNAUTHENTICATED" ? "Please sign in." : "Admin access required." }, { status: e?.message === "UNAUTHENTICATED" ? 401 : 403 }); }
}
