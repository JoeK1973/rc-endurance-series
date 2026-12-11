import { adminDb, requireUser } from "@/lib/firebase/admin";
import { managedTeam } from "@/lib/server/managedTeam";

export async function GET(request: Request) {
  try {
    const user = await requireUser(request);
    const db = adminDb();
    const team = await managedTeam(db, user.uid, new URL(request.url).searchParams.get("teamId"));
    if (!team) return Response.json({ registrations: [] });
    const teamId = team.id;
    const snap = await db.collection("round_registrations").where("team_id", "==", teamId).get();
    const registrations = snap.docs.map((d) => ({ id: d.id, ...d.data(), payment_reservation_expires_at: d.data().payment_reservation_expires_at?.toDate?.().toISOString() || null, offer_expires_at: d.data().offer_expires_at?.toDate?.().toISOString() || null, created_at: d.data().created_at?.toDate?.().toISOString() || null, paid_at: d.data().paid_at?.toDate?.().toISOString() || null }));
    return Response.json({ registrations });
  } catch (error: any) {
    return Response.json({ error: error?.message === "UNAUTHENTICATED" ? "Please sign in." : "Could not load registrations." }, { status: error?.message === "UNAUTHENTICATED" ? 401 : 500 });
  }
}
