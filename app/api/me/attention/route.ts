import type { DocumentData } from "firebase-admin/firestore";
import { adminDb, requireUser } from "@/lib/firebase/admin";

export const dynamic = "force-dynamic";

// What's waiting for the signed-in user, for the red dots in the header and
// the admin area:
// - unread_messages: messages to them (as a driver or as a team manager)
//   that they haven't opened yet.
// - admin (admins and the superuser only): pending team applications, and
//   bodyshell chats where a team has sent something no admin has read.

type Db = ReturnType<typeof adminDb>;

function chunks<T>(items: T[], size = 30): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

async function unreadMessages(db: Db, conversationIds: string[], isUnread: (message: DocumentData) => boolean) {
  const perConversation: Record<string, number> = {};
  for (const ids of chunks(conversationIds)) {
    const snap = await db.collection("messages").where("conversation_id", "in", ids).select("conversation_id", "sender_id", "read_at").get();
    for (const doc of snap.docs) {
      const message = doc.data();
      if (!isUnread(message)) continue;
      const id = String(message.conversation_id);
      perConversation[id] = (perConversation[id] || 0) + 1;
    }
  }
  return perConversation;
}

export async function GET(request: Request) {
  try {
    const user = await requireUser(request);
    const db = adminDb();

    const [profileSnap, teamsSnap, driverConversations] = await Promise.all([
      db.collection("profiles").doc(user.uid).get(),
      db.collection("teams").where("manager_id", "==", user.uid).select().get(),
      db.collection("conversations").where("driver_id", "==", user.uid).select().get(),
    ]);
    const role = profileSnap.data()?.role;
    const isAdmin = role === "admin" || role === "superuser";

    // Conversations they take part in: as the driver, or as manager of the team.
    const conversationIds = new Set<string>(driverConversations.docs.map((doc) => doc.id));
    const teamIds = teamsSnap.docs.map((doc) => doc.id);
    for (const ids of chunks(teamIds)) {
      const snap = await db.collection("conversations").where("team_id", "in", ids).select().get();
      snap.docs.forEach((doc) => conversationIds.add(doc.id));
    }
    const mine = await unreadMessages(db, [...conversationIds], (message) => message.sender_id !== user.uid && !message.read_at);
    const unread = Object.values(mine).reduce((sum, count) => sum + count, 0);

    let admin: null | { team_applications: number; bodyshells: number; bodyshell_team_ids: string[]; total: number } = null;
    if (isAdmin) {
      const [applicationsSnap, bodyshellSnap] = await Promise.all([
        db.collection("team_applications").where("status", "==", "pending").select().get(),
        db.collection("conversations").where("conversation_type", "==", "bodyshell").select("team_id", "driver_id", "manager_id").get(),
      ]);
      // A bodyshell chat needs attention when its team has sent a message
      // that hasn't been read (admins read it in Bodyshell approvals).
      const teamSenders: Record<string, string> = {};
      const teamOf: Record<string, string> = {};
      bodyshellSnap.docs.forEach((doc) => {
        const data = doc.data();
        teamSenders[doc.id] = String(data.manager_id || data.driver_id || "");
        teamOf[doc.id] = String(data.team_id || doc.id.replace(/^bodyshell_/, ""));
      });
      const waiting = await unreadMessages(
        db,
        Object.keys(teamSenders),
        (message) => !message.read_at && message.sender_id === teamSenders[String(message.conversation_id)],
      );
      const bodyshellTeamIds = Object.keys(waiting).map((id) => teamOf[id]);
      admin = {
        team_applications: applicationsSnap.size,
        bodyshells: bodyshellTeamIds.length,
        bodyshell_team_ids: bodyshellTeamIds,
        total: applicationsSnap.size + bodyshellTeamIds.length,
      };
    }

    return Response.json({ unread_messages: unread, admin }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "UNAUTHENTICATED" || message.includes("auth")) {
      return Response.json({ error: "Please sign in." }, { status: 401 });
    }
    console.error("attention", error);
    return Response.json({ error: "Could not load notifications." }, { status: 500 });
  }
}
