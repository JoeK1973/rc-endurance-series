"use client";

import { useEffect, useMemo, useState } from "react";
import AdminTabs from "@/components/AdminTabs";
import AdminGuard from "@/components/AdminGuard";
import { auth, createClient } from "@/lib/firebase/client";

type Profile = { id: string; name?: string | null; email?: string | null; role?: string | null };

export default function ManageAdminsPage() {
  const [currentUserId, setCurrentUserId] = useState("");
  const [currentRole, setCurrentRole] = useState("");
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [email, setEmail] = useState("");
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [confirmDelete, setConfirmDelete] = useState("");
  const [deleting, setDeleting] = useState("");

  async function load() {
    setLoading(true);
    const s = createClient();
    const { data: { user } } = await s.auth.getUser();
    if (!user) { window.location.href = "/login"; return; }
    setCurrentUserId(user.id);
    const { data: me } = await s.from("profiles").select("role").eq("id", user.id).maybeSingle();
    setCurrentRole(me?.role || "driver");
    const { data } = await s.from("profiles").select("id,name,email,role");
    setProfiles((data || []) as Profile[]);
    setLoading(false);
  }

  useEffect(() => { void load(); }, []);

  const admins = profiles.filter((p) => p.role === "admin" || p.role === "superuser");
  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return profiles.filter((p) => {
      if (!q) return true;
      return `${p.name || ""} ${p.email || ""}`.toLowerCase().includes(q);
    });
  }, [profiles, search]);

  async function setRole(profile: Profile, role: string) {
    if (currentRole !== "superuser") return;
    if (profile.id === currentUserId && role !== "superuser") {
      setMessage("The superuser account cannot remove its own superuser permission.");
      return;
    }
    const user = auth.currentUser;
    if (!user) {
      setMessage("Please sign in again and retry.");
      return;
    }
    try {
      const token = await user.getIdToken();
      const response = await fetch("/api/admin/users/role", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ userId: profile.id, role }),
      });
      const result = await response.json();
      if (!response.ok) {
        setMessage(result.error || "Could not update administrator permissions.");
        return;
      }
      const label: Record<string, string> = { admin: "an admin", team_manager: "a team manager", driver: "a driver" };
      const newRole = String(result.role || role);
      setMessage(`${profile.name || profile.email || "User"} is now ${label[newRole] || newRole}.`);
      await load();
    } catch (error: any) {
      setMessage(error?.message || "Could not update administrator permissions.");
    }
  }

  async function deleteUser(profile: Profile) {
    if (currentRole !== "superuser" || profile.id === currentUserId) return;
    const user = auth.currentUser;
    if (!user) {
      setMessage("Please sign in again and retry.");
      return;
    }
    setDeleting(profile.id);
    try {
      const token = await user.getIdToken();
      const response = await fetch("/api/admin/users/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ userId: profile.id }),
      });
      const result = await response.json();
      if (!response.ok) {
        setMessage(result.error || "Could not delete the user.");
        return;
      }
      setMessage(`${profile.name || profile.email || "User"} has been deleted.`);
      setConfirmDelete("");
      await load();
    } catch (error: any) {
      setMessage(error?.message || "Could not delete the user.");
    } finally {
      setDeleting("");
    }
  }

  async function promoteByEmail(e: React.FormEvent) {
    e.preventDefault();
    const target = profiles.find((p) => (p.email || "").toLowerCase() === email.trim().toLowerCase());
    if (!target) { setMessage("No registered user was found with that email address."); return; }
    await setRole(target, "admin");
    setEmail("");
  }

  const canManage = currentRole === "superuser";

  return (
    <AdminGuard>
      <>
        <div className="pageHeading">
          <div className="eyebrow">ADMINISTRATION / SYSTEM</div>
          <h1>Manage Administrators</h1>
          <p className="muted">Manage administrator permissions.</p>
        </div>
        <AdminTabs />

        {!canManage && <div className="notice space">Only the superuser can create or manage administrators.</div>}

        <div className="card space">
          <h2>Administrators</h2>
          {loading ? <p className="muted">Loading...</p> : admins.map((admin) => (
            <div className="roundRow" key={admin.id}>
              <div><b>{admin.name || "Unnamed user"}</b><br /><span className="muted">{admin.email || admin.id}</span></div>
              <div className="actionRow">
                <span>{admin.role}</span>
                {canManage && admin.role === "admin" && <button className="btn danger small" onClick={() => void setRole(admin, "driver")}>Remove admin</button>}
              </div>
            </div>
          ))}
        </div>

        {canManage && <>
          <div className="card space">
            <h2>Make a user an admin</h2>
            <form className="actionRow" onSubmit={promoteByEmail}>
              <input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Existing user's email" />
              <button className="btn">Make admin</button>
            </form>
          </div>

          <div className="card">
            <h2>Registered users</h2>
            <input className="input space" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search users" />
            {filteredUsers.map((profile) => (
              <div className="roundRow" key={profile.id}>
                <div><b>{profile.name || "Unnamed user"}</b><br /><span className="muted">{profile.email || profile.id}</span></div>
                <div className="actionRow">
                  <span>{profile.role || "driver"}</span>
                  {(!profile.role || profile.role === "driver" || profile.role === "team_manager") && <button className="btn small" onClick={() => void setRole(profile, "admin")}>Make admin</button>}
                  {profile.role === "admin" && <button className="btn danger small" onClick={() => void setRole(profile, "driver")}>Remove admin</button>}
                  {profile.id !== currentUserId && profile.role !== "superuser" && (
                    confirmDelete === profile.id ? (
                      <>
                        <button className="btn danger small" disabled={deleting === profile.id} onClick={() => void deleteUser(profile)}>
                          {deleting === profile.id ? "Deleting..." : "Confirm delete"}
                        </button>
                        <button className="btn secondary small" disabled={deleting === profile.id} onClick={() => setConfirmDelete("")}>Cancel</button>
                      </>
                    ) : (
                      <button className="btn secondary small" onClick={() => { setConfirmDelete(profile.id); setMessage(`Deleting ${profile.name || profile.email || "this user"} removes their sign-in, profile, availability and line-up places for good. Messages are kept.`); }}>Delete</button>
                    )
                  )}
                </div>
              </div>
            ))}
          </div>
        </>}

        {message && <div className="notice space">{message}</div>}
      </>
    </AdminGuard>
  );
}
