"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/firebase/client";
import AppIcon from "@/components/AppIcon";

type Round = { id: string; name: string; event_date: string; venue: string | null; series_year?: number; registration_open?: boolean; registration_close_override?: string | null; entry_limit?: number; race_hours?: number | null };
export default function AdminRounds() {
  const [rounds, setRounds] = useState<Round[]>([]);
  const [name, setName] = useState("");
  const [date, setDate] = useState("");
  const [venue, setVenue] = useState("");
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [filterYear, setFilterYear] = useState(String(new Date().getFullYear()));
  const [closeOverride, setCloseOverride] = useState("");
  const [entryLimit, setEntryLimit] = useState("10");
  const [raceHours, setRaceHours] = useState("");
  const [registrationOpen, setRegistrationOpen] = useState(true);
  const [editing, setEditing] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const load = async () => { const { data, error } = await createClient().from("rounds").select("*").order("event_date"); if (error) setMessage(error.message); const loaded = (data || []) as Round[]; setRounds(loaded); if (loaded.length) setFilterYear(current => loaded.some(r => String(r.series_year || new Date(`${r.event_date}T12:00:00`).getFullYear()) === current) ? current : String(Math.max(...loaded.map(r => Number(r.series_year) || new Date(`${r.event_date}T12:00:00`).getFullYear())))); };
  useEffect(() => { load(); }, []);
  function clear() { setName(""); setDate(""); setVenue(""); setYear(String(new Date().getFullYear())); setCloseOverride(""); setEntryLimit("10"); setRaceHours(""); setRegistrationOpen(true); setEditing(null); }
  async function save(e: React.FormEvent) {
    e.preventDefault(); setMessage("");
    const values = { name, event_date: date, venue: venue || null, series_year: Number(year), entry_limit: Number(entryLimit), registration_open: registrationOpen, registration_close_override: closeOverride || null, race_hours: raceHours ? Number(raceHours) : null };
    const s = createClient(); const q = editing ? s.from("rounds").update(values).eq("id", editing) : s.from("rounds").insert(values);
    const { error } = await q; if (error) { setMessage(error.message); return; }
    setMessage(editing ? "Round updated." : "Round added."); clear(); load();
  }
  async function remove(id: string) { if (!confirm("Delete this round? Existing registrations may refer to it. Delete only if no entries exist.")) return; const { error } = await createClient().from("rounds").delete().eq("id", id); if (!error && editing === id) clear(); setMessage(error ? error.message : "Round deleted."); load(); }
  function edit(r: Round) { setEditing(r.id); setName(r.name); setDate(r.event_date); setVenue(r.venue || ""); setYear(String(r.series_year || new Date(`${r.event_date}T12:00:00`).getFullYear())); setCloseOverride(r.registration_close_override || ""); setEntryLimit(String(r.entry_limit || 10)); setRaceHours(r.race_hours ? String(r.race_hours) : ""); setRegistrationOpen(r.registration_open !== false); }
  const seasonOf = (r: Round) => String(r.series_year || new Date(`${r.event_date}T12:00:00`).getFullYear());
  const seasons = Array.from(new Set(rounds.map(seasonOf))).sort((a, b) => Number(b) - Number(a));
  const visible = rounds.filter((r) => seasonOf(r) === filterYear);
  const today = new Date().toISOString().slice(0, 10);
  const statusOf = (r: Round): [string, string] => {
    if (r.event_date < today) return ["Completed", "done"];
    const event = new Date(`${r.event_date}T12:00:00`);
    const close = r.registration_close_override ? new Date(`${r.registration_close_override}T23:59:59`) : new Date(event.getTime() - 7 * 86400000);
    if (r.registration_open === false || close < new Date()) return ["Entries closed", "closed"];
    return ["Entries open", "open"];
  };
  const editingRound = rounds.find((r) => r.id === editing) || null;

  return <div className="arPage">
    <div className="arToolbar">
      {seasons.length > 0 && <label className="arSeason">Season<select className="input" value={filterYear} onChange={e => setFilterYear(e.target.value)}>{seasons.map(y => <option key={y} value={y}>{y}</option>)}</select></label>}
      <button type="button" className="btn" onClick={() => { clear(); setMessage(""); }}><AppIcon name="calendar" size={16} />Add round</button>
    </div>
    <div className="arLayout">
      <div className="arList">
        {!visible.length ? <div className="card"><p className="muted">No rounds have been added for this season yet.</p></div> : visible.map((r, index) => {
          const event = new Date(`${r.event_date}T12:00:00`);
          const [label, tone] = statusOf(r);
          return <button type="button" className={`card arRound${editing === r.id ? " active" : ""}`} key={r.id} onClick={() => edit(r)}>
            <span className="champDate arDate" aria-hidden="true"><span>{event.toLocaleDateString("en-GB", { month: "short" }).toUpperCase()}</span><strong>{event.getDate()}</strong></span>
            <span className="arRoundCopy">
              <span className="arRoundNo">Round {index + 1}</span>
              <b>{r.name}</b>
              <span className="muted">{[r.venue, r.race_hours ? `${r.race_hours} hour race` : null].filter(Boolean).join(" · ") || "Venue to be confirmed"}</span>
            </span>
            <span className="arRoundSide">
              <span className={`arPill ${tone}`}>{label}</span>
              <span className="arLimit">limit {r.entry_limit || 10}</span>
            </span>
          </button>;
        })}
      </div>

      <form className="card arEditor" onSubmit={save}>
        <div className="arEditorHead">
          <h2>{editingRound ? `Edit ${editingRound.name}` : "Add a round"}</h2>
          {editingRound && <button type="button" className="arDelete" aria-label="Delete round" onClick={() => remove(editingRound.id)}><AppIcon name="trash" size={16} /></button>}
        </div>
        <label>Round name<input className="input" required value={name} onChange={e => setName(e.target.value)} placeholder="Round 1" /></label>
        <div className="arTwo"><label>Event date<input className="input" required type="date" value={date} onChange={e => setDate(e.target.value)} /></label><label>Series year<input className="input" type="number" required min="2000" max="2100" value={year} onChange={e => setYear(e.target.value)} /></label></div>
        <label>Venue<input className="input" value={venue} onChange={e => setVenue(e.target.value)} placeholder="Club or venue" /></label>
        <div className="arTwo"><label>Race length (hours)<input className="input" type="number" min="0.5" max="48" step="0.5" value={raceHours} onChange={e => setRaceHours(e.target.value)} placeholder="e.g. 6" /></label><label>Maximum entries<input className="input" type="number" min="1" max="1000" required value={entryLimit} onChange={e => setEntryLimit(e.target.value)} /></label></div>
        <label>Closing date <span className="muted">(optional, default 7 days before)</span><input className="input" type="date" value={closeOverride} onChange={e => setCloseOverride(e.target.value)} /></label>
        <label className="checkboxRow"><input type="checkbox" checked={registrationOpen} onChange={e => setRegistrationOpen(e.target.checked)} /> Registration open (untick to close manually)</label>
        <button className="btn arSave" type="submit">{editing ? "Save changes" : "Add round"}</button>
        {editing && <button type="button" className="btn secondary arCancel" onClick={clear}>Cancel</button>}
        {message && <p className="notice arMessage" role="status">{message}</p>}
        <p className="muted arHint">Results links are published from the Results page.</p>
      </form>
    </div>
  </div>;
}
