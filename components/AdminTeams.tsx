"use client";

import { useEffect, useState } from "react";
import { auth, createClient } from "@/lib/firebase/client";
import { teamLivery } from "@/lib/teamColours";

type Team = { id: string; name: string; manager_id: string; club?: string | null; created_at?: string; primary_colour?: string | null; secondary_colour?: string | null };
type Profile = { id: string; name?: string | null; email?: string | null; role?: string };

export default function AdminTeams() {
  const [teams, setTeams] = useState<Team[]>([]);
  const [profiles, setProfiles] = useState<Record<string, Profile>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  // Transfer management: which team's panel is open, the search text and
  // the chosen new manager.
  const [transferTeamId, setTransferTeamId] = useState<string | null>(null);
  const [transferSearch, setTransferSearch] = useState("");
  const [transferTo, setTransferTo] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    // This component can mount before Firebase has restored the persisted
    // session. Wait for Auth initialisation before issuing Firestore reads;
    // otherwise the compatibility client returns "Not authenticated" and
    // the page incorrectly displays an empty team list.
    await auth.authStateReady();
    if (!auth.currentUser) {
      setError("Please sign in again to view approved teams.");
      setLoading(false);
      return;
    }
    const client = createClient();
    const [{ data: teamRows, error: teamError }, { data: profileRows, error: profileError }] = await Promise.all([
      client.from("teams").select("*").order("name"),
      client.from("profiles").select("id,name,email,role"),
    ]);
    if (teamError || profileError) {
      setError(teamError?.message || profileError?.message || "Could not load approved teams.");
      setLoading(false);
      return;
    }
    const map: Record<string, Profile> = {};
    (profileRows || []).forEach((profile: Profile) => { map[profile.id] = profile; });
    setTeams((teamRows || []) as Team[]);
    setProfiles(map);
    setLoading(false);
  }

  useEffect(() => { void load(); }, []);

  function closeTransfer() {
    setTransferTeamId(null);
    setTransferSearch("");
    setTransferTo("");
  }

  async function transfer(team: Team) {
    if (!transferTo) return;
    const person = profiles[transferTo];
    setBusyId(team.id);
    setError("");
    setNotice("");
    try {
      await auth.authStateReady();
      const user = auth.currentUser;
      if (!user) throw new Error("Please sign in again and retry.");
      const token = await user.getIdToken();
      const response = await fetch("/api/teams/transfer", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ teamId: team.id, newManagerId: transferTo }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not transfer the team.");
      setNotice(`${team.name} is now managed by ${person?.name || person?.email || "the new manager"}.`);
      closeTransfer();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not transfer the team.");
    } finally {
      setBusyId(null);
    }
  }

  async function perform(action: "rename" | "delete", team: Team, name?: string) {
    setBusyId(team.id);
    setError("");
    setNotice("");
    try {
      const client = createClient();
      // The compatibility client's getUser() returns a profile-shaped record,
      // not the Firebase User object. Get the ID token from Firebase Auth itself.
      await auth.authStateReady();
      const firebaseUser = auth.currentUser;
      if (!firebaseUser) throw new Error("Please sign in again.");
      const token = await firebaseUser.getIdToken();
      const response = await fetch("/api/admin/teams", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ action, teamId: team.id, ...(name ? { name } : {}) }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "The operation failed.");
      if (action === "rename") {
        setTeams((current) => current.map((item) => item.id === team.id ? { ...item, name: result.name } : item));
        setEditingId(null);
        setNotice(`Team renamed to ${result.name}.`);
      } else {
        setTeams((current) => current.filter((item) => item.id !== team.id));
        setNotice(`${team.name} has been deleted. The team manager's role has been reverted to Driver where applicable.`);
      }
    } catch (err: any) {
      setError(err?.message || "The operation failed.");
    } finally {
      setBusyId(null);
    }
  }

  if (loading) return <div className="card">Loading approved teams...</div>;

  return (
    <section className="card space">
      <h2>Manage Teams</h2>
      <p className="muted">Approved teams currently registered in the championship. You can rename or permanently delete a team.</p>
      {error && <div className="notice">{error}</div>}
      {notice && <div className="notice">{notice}</div>}
      {teams.length === 0 ? <p className="muted">There are no approved teams.</p> : (
        <div className="space">
          {teams.map((team) => {
            const manager = profiles[team.manager_id];
            const editing = editingId === team.id;
            const busy = busyId === team.id;
            return (
              <div key={team.id} className="card space adminTeamCard">
                <div className="adminTeamBar" aria-hidden="true" style={teamLivery(team.primary_colour, team.secondary_colour, team.name).band}>
                  <div className="teamBannerStripes" style={teamLivery(team.primary_colour, team.secondary_colour, team.name).stripes} />
                </div>
                <div className="actionRow" style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
                  <div>
                    {editing ? (
                      <div className="actionRow">
                        <input className="input" aria-label="Team name" value={editName} maxLength={80} onChange={(e) => setEditName(e.target.value)} />
                        <button className="btn" disabled={busy || !editName.trim()} onClick={() => void perform("rename", team, editName.trim())}>Save name</button>
                        <button className="btn secondary" disabled={busy} onClick={() => setEditingId(null)}>Cancel</button>
                      </div>
                    ) : <h3>{team.name}</h3>}
                    {team.club && <p className="muted">Club: {team.club}</p>}
                    <p className="muted">Team manager: {manager?.name || manager?.email || team.manager_id}{manager?.email && manager?.name ? ` · ${manager.email}` : ""}</p>
                    <p className="muted">Manager role: {manager?.role || "unknown"}</p>
                  </div>
                  {!editing && <div className="actionRow">
                    <button className="btn secondary" disabled={busy} onClick={() => { setEditingId(team.id); setEditName(team.name); }}>Edit name</button>
                    <button className="btn secondary" disabled={busy} onClick={() => { setTransferTeamId(team.id); setTransferSearch(""); setTransferTo(""); }}>Transfer management</button>
                    <button className="btn danger" disabled={busy} onClick={() => {
                      const confirmed = window.confirm(`Permanently delete ${team.name}? This will remove its team memberships, invitations, shortlist entries and conversations/messages. Historical round payment registrations will be retained. The team manager will revert to Driver if they are currently a Team Manager.`);
                      if (confirmed) void perform("delete", team);
                    }}>{busy ? "Working..." : "Delete team"}</button>
                  </div>}
                </div>

                {transferTeamId === team.id && (() => {
                  const query = transferSearch.trim().toLowerCase();
                  const candidates = (Object.values(profiles) as Profile[])
                    .filter((person) => person.id !== team.manager_id)
                    .filter((person) => !query || `${person.name || ""} ${person.email || ""}`.toLowerCase().includes(query))
                    .sort((a, b) => (a.name || a.email || "").localeCompare(b.name || b.email || ""))
                    .slice(0, 8);
                  const chosen = transferTo ? profiles[transferTo] : null;
                  return (
                    <div className="adminTransfer">
                      <h3>Transfer management of {team.name}</h3>
                      <p className="muted">Choose the new team manager. A driver becomes a team manager; admins keep their role. The current manager goes back to driver if they no longer manage a team. Pending driver invitations move across and the team&apos;s conversations go with it.</p>
                      <input
                        className="input"
                        aria-label="Search users"
                        value={transferSearch}
                        onChange={(e) => { setTransferSearch(e.target.value); setTransferTo(""); }}
                        placeholder="Search by name or email"
                      />
                      <div className="adminTransferList" role="listbox" aria-label="Users">
                        {candidates.length === 0 ? <p className="muted">No matching users.</p> : candidates.map((person) => (
                          <button
                            type="button"
                            role="option"
                            aria-selected={transferTo === person.id}
                            key={person.id}
                            className={`adminTransferOption${transferTo === person.id ? " selected" : ""}`}
                            onClick={() => setTransferTo(person.id)}
                          >
                            <b>{person.name || "Unnamed user"}</b>
                            <span className="muted">{[person.email, person.role].filter(Boolean).join(" · ")}</span>
                          </button>
                        ))}
                      </div>
                      <div className="actionRow">
                        <button className="btn danger" disabled={!chosen || busy} onClick={() => void transfer(team)}>
                          {busy ? "Transferring..." : chosen ? `Transfer to ${chosen.name || chosen.email}` : "Choose a user"}
                        </button>
                        <button className="btn secondary" disabled={busy} onClick={closeTransfer}>Cancel</button>
                      </div>
                    </div>
                  );
                })()}
              </div>
            );
          })}
        </div>
      )}
      <button className="btn secondary" onClick={() => void load()}>Refresh teams</button>
    </section>
  );
}
