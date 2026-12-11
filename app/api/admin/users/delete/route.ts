import { adminAuth, adminDb, requireUser } from "@/lib/firebase/admin";

// Permanently deletes a user: their sign-in account, profile, driver
// details, availability, shortlist entries, line-up places, driver
// requests and pending team applications. Messages and conversations are
// kept so the other side's history stays intact.
//
// Only the superuser can do this, and not for themselves, another
// superuser, or someone who still manages a team (reassign or delete the
// team first).

const LINKED: { collection: string; field: string }[] = [
  { collection: "drivers", field: "profile_id" },
  { collection: "driver_availability", field: "driver_id" },
  { collection: "team_shortlist", field: "driver_id" },
  { collection: "team_shortlist", field: "manager_id" },
  { collection: "team_drivers", field: "driver_id" },
  { collection: "team_driver_requests", field: "driver_id" },
  { collection: "team_applications", field: "applicant_id" },
];

export async function POST(request: Request) {
  try {
    const actor = await requireUser(request);
    const db = adminDb();

    const actorSnap = await db.collection("profiles").doc(actor.uid).get();
    if (actorSnap.data()?.role !== "superuser") {
      return Response.json({ error: "Only the superuser can delete users." }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const userId = typeof body?.userId === "string" ? body.userId.trim() : "";
    if (!userId) return Response.json({ error: "No user was chosen." }, { status: 400 });
    if (userId === actor.uid) {
      return Response.json({ error: "You can't delete your own account here." }, { status: 400 });
    }

    const profileRef = db.collection("profiles").doc(userId);
    const profileSnap = await profileRef.get();
    if (profileSnap.data()?.role === "superuser") {
      return Response.json({ error: "The superuser account can't be deleted." }, { status: 400 });
    }

    const managed = await db.collection("teams").where("manager_id", "==", userId).limit(5).get();
    if (!managed.empty) {
      const names = managed.docs.map((doc) => doc.data().name || "a team").join(", ");
      return Response.json(
        { error: `This user manages ${names}. Delete the team or give it a new manager before deleting the user.` },
        { status: 409 },
      );
    }

    // Collect every linked document, then delete in batches of up to 450.
    const refs = [profileRef, db.collection("drivers").doc(userId)];
    const snaps = await Promise.all(
      LINKED.map(({ collection, field }) => db.collection(collection).where(field, "==", userId).get()),
    );
    for (const snap of snaps) snap.docs.forEach((doc) => refs.push(doc.ref));

    const unique = Array.from(new Map(refs.map((ref) => [ref.path, ref])).values());
    for (let i = 0; i < unique.length; i += 450) {
      const batch = db.batch();
      unique.slice(i, i + 450).forEach((ref) => batch.delete(ref));
      await batch.commit();
    }

    try {
      await adminAuth().deleteUser(userId);
    } catch (error: any) {
      // Already gone from sign-in: the data clean-up above still counts.
      if (error?.code !== "auth/user-not-found") throw error;
    }

    return Response.json({ ok: true, userId, removed: unique.length });
  } catch (error: any) {
    console.error("POST /api/admin/users/delete failed:", error?.message || error);
    const unauthenticated = error?.message === "UNAUTHENTICATED";
    return Response.json(
      { error: unauthenticated ? "Please sign in." : "Could not delete the user." },
      { status: unauthenticated ? 401 : 500 },
    );
  }
}
