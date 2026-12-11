import { FieldValue } from "firebase-admin/firestore";
import { adminDb, requireUser } from "@/lib/firebase/admin";
import { managedTeam } from "@/lib/server/managedTeam";

export async function GET(request: Request) {
  try {
    const user = await requireUser(request);
    const db = adminDb();
    const team = await managedTeam(db, user.uid, new URL(request.url).searchParams.get("teamId"));
    if (!team) return Response.json({ intents: [] });
    const snap = await db.collection("round_intents").where("team_id", "==", team.id).get();
    return Response.json({ intents: snap.docs.map(d => ({ id: d.id, ...d.data() })) });
  } catch (e: any) { return Response.json({ error: e?.message === "UNAUTHENTICATED" ? "Please sign in." : "Could not load intent records." }, { status: e?.message === "UNAUTHENTICATED" ? 401 : 500 }); }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser(request);
    const { roundId, teamId } = await request.json();
    if (typeof roundId !== "string" || !roundId) return Response.json({ error: "Choose a round." }, { status: 400 });
    const db = adminDb();
    const teamDoc = await managedTeam(db, user.uid, teamId);
    if (!teamDoc) return Response.json({ error: "No team is linked to your account." }, { status: 403 });
    const team = teamDoc.data()!;
    const roundDoc = await db.collection("rounds").doc(roundId).get();
    if (!roundDoc.exists) return Response.json({ error: "That round could not be found." }, { status: 404 });
    const round = roundDoc.data()!;
    const profileDoc = await db.collection("profiles").doc(user.uid).get();
    const profile = profileDoc.data() || {};
    const existing = await db.collection("round_intents").where("team_id", "==", teamDoc.id).where("round_id", "==", roundId).limit(1).get();
    const payload = { team_id: teamDoc.id, team_name: team.name || "Unnamed team", manager_id: user.uid, manager_name: profile.full_name || profile.name || user.email, manager_email: user.email || profile.email || "", round_id: roundId, round_name: round.name || "Round", series_year: Number(round.series_year) || new Date(`${round.event_date}T12:00:00`).getFullYear(), updated_at: FieldValue.serverTimestamp() };
    if (existing.empty) await db.collection("round_intents").add({ ...payload, status: "intends_to_compete", created_at: FieldValue.serverTimestamp() });
    else {
      const currentStatus = existing.docs[0].data().status;
      await existing.docs[0].ref.set({ ...payload, ...(currentStatus === "cancelled" ? { status: "intends_to_compete" } : {}) }, { merge: true });
    }
    return Response.json({ ok: true, message: `Your intent to enter ${round.name} has been recorded.` });
  } catch (e: any) { return Response.json({ error: e?.message === "UNAUTHENTICATED" ? "Please sign in." : e?.message || "Could not record your intent." }, { status: e?.message === "UNAUTHENTICATED" ? 401 : 500 }); }
}

export async function PATCH(request: Request) {
  try {
    const user = await requireUser(request);
    const { intentId, action } = await request.json();
    if (action !== "cancel" || typeof intentId !== "string" || !intentId) return Response.json({ error: "Invalid intent cancellation request." }, { status: 400 });
    const db = adminDb();
    const ref = db.collection("round_intents").doc(intentId);
    const snap = await ref.get();
    // The intent must belong to a team this user manages.
    const owner = snap.exists ? await managedTeam(db, user.uid, String(snap.data()?.team_id || "")) : null;
    if (!snap.exists || !owner) return Response.json({ error: "Intent not found for your team." }, { status: 404 });
    await ref.update({ status: "cancelled", updated_at: FieldValue.serverTimestamp(), cancelled_at: FieldValue.serverTimestamp() });
    return Response.json({ ok: true, message: "Your team's intent has been cancelled." });
  } catch (e: any) { return Response.json({ error: e?.message === "UNAUTHENTICATED" ? "Please sign in." : e?.message || "Could not cancel your intent." }, { status: e?.message === "UNAUTHENTICATED" ? 401 : 500 }); }
}
