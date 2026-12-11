import { FieldValue } from "firebase-admin/firestore";
import { adminDb, requireUser } from "@/lib/firebase/admin";

// Hands a team over to another registered user.
// Allowed for the team's current manager, or for an admin/superuser.
//
// - The team's manager_id moves to the new manager.
// - The new manager becomes "team_manager" if they were a driver; admins
//   and the superuser keep their role.
// - The old manager goes back to "driver" if they were a team manager and
//   no longer manage any team.
// - Pending driver invitations move to the new manager. Conversations
//   follow the team automatically.

export async function POST(request: Request) {
  try {
    const actor = await requireUser(request);
    const db = adminDb();

    const body = await request.json().catch(() => ({}));
    const teamId = typeof body?.teamId === "string" ? body.teamId.trim() : "";
    const newManagerId = typeof body?.newManagerId === "string" ? body.newManagerId.trim() : "";
    if (!teamId || !newManagerId) {
      return Response.json({ error: "Choose a team and a new manager." }, { status: 400 });
    }

    const teamRef = db.collection("teams").doc(teamId);
    const [teamSnap, actorSnap, newManagerSnap, newManagerTeams] = await Promise.all([
      teamRef.get(),
      db.collection("profiles").doc(actor.uid).get(),
      db.collection("profiles").doc(newManagerId).get(),
      db.collection("teams").where("manager_id", "==", newManagerId).limit(1).get(),
    ]);

    if (!teamSnap.exists) return Response.json({ error: "Team not found." }, { status: 404 });
    const team = teamSnap.data()!;
    const oldManagerId = String(team.manager_id || "");
    const actorRole = actorSnap.data()?.role || "driver";
    const actorIsAdmin = actorRole === "admin" || actorRole === "superuser";

    if (oldManagerId !== actor.uid && !actorIsAdmin) {
      return Response.json({ error: "Only the team manager or an admin can transfer this team." }, { status: 403 });
    }
    if (newManagerId === oldManagerId) {
      return Response.json({ error: "That user already manages this team." }, { status: 400 });
    }
    if (!newManagerSnap.exists) {
      return Response.json({ error: "The new manager's profile could not be found." }, { status: 404 });
    }
    if (!newManagerTeams.empty) {
      return Response.json({ error: "That user already manages another team." }, { status: 409 });
    }

    const newRole = newManagerSnap.data()?.role || "driver";
    const applicationId = String(team.application_id || teamId);

    let revertOldManager = false;
    if (oldManagerId) {
      const [oldSnap, oldTeams] = await Promise.all([
        db.collection("profiles").doc(oldManagerId).get(),
        db.collection("teams").where("manager_id", "==", oldManagerId).get(),
      ]);
      const managesOthers = oldTeams.docs.some((doc) => doc.id !== teamId);
      revertOldManager = oldSnap.exists && oldSnap.data()?.role === "team_manager" && !managesOthers;
    }

    const pendingRequests = oldManagerId
      ? await db.collection("team_driver_requests")
          .where("team_id", "==", teamId)
          .where("status", "==", "pending")
          .get()
      : null;

    const batch = db.batch();
    batch.update(teamRef, {
      manager_id: newManagerId,
      manager_transferred_at: FieldValue.serverTimestamp(),
      manager_transferred_by: actor.uid,
    });
    batch.update(db.collection("profiles").doc(newManagerId), {
      ...(newRole === "driver" ? { role: "team_manager" } : {}),
      team_manager_application_id: applicationId,
      updated_at: FieldValue.serverTimestamp(),
    });
    if (revertOldManager) {
      batch.update(db.collection("profiles").doc(oldManagerId), {
        role: "driver",
        team_manager_application_id: FieldValue.delete(),
        updated_at: FieldValue.serverTimestamp(),
      });
    } else if (oldManagerId) {
      batch.update(db.collection("profiles").doc(oldManagerId), {
        team_manager_application_id: FieldValue.delete(),
        updated_at: FieldValue.serverTimestamp(),
      });
    }
    pendingRequests?.docs.forEach((doc) => batch.update(doc.ref, { manager_id: newManagerId }));
    await batch.commit();

    return Response.json({ ok: true, teamId, newManagerId });
  } catch (error: any) {
    console.error("POST /api/teams/transfer failed:", error?.message || error);
    const unauthenticated = error?.message === "UNAUTHENTICATED";
    return Response.json(
      { error: unauthenticated ? "Please sign in." : "Could not transfer the team." },
      { status: unauthenticated ? 401 : 500 },
    );
  }
}
