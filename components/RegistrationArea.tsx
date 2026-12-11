"use client";
import { useCallback, useEffect, useState } from "react";
import { auth, createClient } from "@/lib/firebase/client";

type Round = { id: string; name: string; event_date: string; venue?: string | null; series_year?: number };
type Intent = { id: string; round_id: string; round_name: string; series_year: number; status?: "intends_to_compete" | "waiting_list" | "cancelled" };
export default function RegistrationArea({ teamId }: { teamId?: string | null } = {}) {
  // Which team this page is for (managers can run up to two).
  const teamQuery = teamId ? `?teamId=${encodeURIComponent(teamId)}` : "";
  const [rounds, setRounds] = useState<Round[]>([]);
  const [intents, setIntents] = useState<Intent[]>([]);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const token = useCallback(async () => { await auth.authStateReady(); const user = auth.currentUser; if (!user) throw new Error("Please sign in again."); return user.getIdToken(); }, []);
  const load = useCallback(async () => {
    const [roundResult, idToken] = await Promise.all([createClient().from("rounds").select("*").order("event_date"), token()]);
    if (roundResult.error) throw new Error(roundResult.error.message);
    setRounds((roundResult.data || []) as Round[]);
    const response = await fetch(`/api/round-intents${teamQuery}`, { headers: { Authorization: `Bearer ${idToken}` }, cache: "no-store" });
    const data = await response.json(); if (!response.ok) throw new Error(data.error || "Could not load your intent records."); setIntents(data.intents || []);
  }, [token, teamQuery]);
  useEffect(() => { load().catch(e => setMessage(e.message)); }, [load]);
  async function register(round: Round) {
    try { setBusy(round.id); setMessage(""); const idToken = await token(); const response = await fetch("/api/round-intents", { method: "POST", headers: { Authorization: `Bearer ${idToken}`, "Content-Type": "application/json" }, body: JSON.stringify({ roundId: round.id, teamId }) }); const data = await response.json(); if (!response.ok) throw new Error(data.error || "Could not record your intent."); setMessage(data.message || "Your intent has been recorded."); await load(); }
    catch (e: any) { setMessage(e.message || "Could not record your intent."); } finally { setBusy(""); }
  }
  async function cancel(intent: Intent) {
    if (!window.confirm("Cancel your team's intent to enter this round?")) return;
    try {
      setBusy(intent.round_id); setMessage("");
      const idToken = await token();
      const response = await fetch("/api/round-intents", { method: "PATCH", headers: { Authorization: `Bearer ${idToken}`, "Content-Type": "application/json" }, body: JSON.stringify({ intentId: intent.id, action: "cancel" }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not cancel your intent.");
      setMessage(data.message || "Your intent has been cancelled.");
      await load();
    } catch (e: any) { setMessage(e.message || "Could not cancel your intent."); }
    finally { setBusy(""); }
  }
  const byRound = new Map(intents.map(i => [i.round_id, i]));
  return <div className="space"><div className="card"><h2>Register Your Intent to Enter</h2><p className="muted">Let the organisers know which rounds your team is interested in entering. This is not a paid registration and does not reserve an entry place. The team manager's contact details will be shared with the organisers for follow-up.</p></div>{message && <div className="card" role="status">{message}</div>}{!rounds.length && <div className="card muted">No rounds have been published yet.</div>}{rounds.map(round => { const intent = byRound.get(round.id); const activeIntent = intent && intent.status !== "cancelled"; const date = new Date(`${round.event_date}T12:00:00`); return <div className="card registrationRoundCard" key={round.id}><div className="roundRow"><div><h3>{round.series_year || date.getFullYear()} — {round.name}</h3><span className="muted">{new Date(`${round.event_date}T12:00:00`).toLocaleDateString("en-GB")}{round.venue ? ` · ${round.venue}` : ""}</span></div><div className="actionRow">{activeIntent ? <button className="btn danger" disabled={!!busy} onClick={() => cancel(intent)}>{busy === round.id ? "Saving…" : "Cancel Intent"}</button> : <button className="btn" disabled={!!busy} onClick={() => register(round)}>{busy === round.id ? "Saving…" : "Register Intent"}</button>}</div></div>{activeIntent && <p className="muted">Your team's intent to enter is recorded. Please complete your entry on the BRCA website.</p>}{intent?.status === "cancelled" && <p className="muted">Your team's intent has been cancelled.</p>}</div>; })}</div>;
}
