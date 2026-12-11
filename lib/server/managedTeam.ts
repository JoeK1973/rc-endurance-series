import type { DocumentSnapshot, Firestore } from "firebase-admin/firestore";

/** The most teams one user may manage at once. */
export const MAX_TEAMS_PER_MANAGER = 2;

/**
 * The team a request is about, checked against the signed-in user.
 * With a teamId, returns that team only if the user manages it.
 * Without one (older pages), returns the first team they manage.
 */
export async function managedTeam(
  db: Firestore,
  uid: string,
  teamId?: unknown,
): Promise<DocumentSnapshot | null> {
  if (typeof teamId === "string" && teamId.trim()) {
    const snap = await db.collection("teams").doc(teamId.trim()).get();
    return snap.exists && snap.data()?.manager_id === uid ? snap : null;
  }
  const teams = await db.collection("teams").where("manager_id", "==", uid).limit(1).get();
  return teams.empty ? null : teams.docs[0];
}

/** How many teams the user manages. */
export async function managedTeamCount(db: Firestore, uid: string) {
  const teams = await db.collection("teams").where("manager_id", "==", uid).limit(MAX_TEAMS_PER_MANAGER + 1).get();
  return teams.size;
}
