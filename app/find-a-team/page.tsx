"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/firebase/client";
import AppIcon from "@/components/AppIcon";
import { initialsOf } from "@/lib/identity";
import { teamLivery } from "@/lib/teamColours";

type Team = { id: string; name: string; club?: string | null; manager_id: string; primary_colour?: string | null; secondary_colour?: string | null };

export default function FindATeamPage() {
  const [teams, setTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [contacting, setContacting] = useState<string | null>(null);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    async function load() {
      const client = createClient();
      const { data: { user } } = await client.auth.getUser();
      if (!user) { window.location.href = "/login"; return; }
      const { data, error } = await client.from("teams").select("id,name,club,manager_id,looking_for_drivers,primary_colour,secondary_colour");
      if (error) setError(error.message);
      else setTeams(((data || []) as any[]).filter(t => t.looking_for_drivers === true && t.manager_id !== user.id));
      setLoading(false);
    }
    void load();
  }, []);

  async function contactTeam(team: Team) {
    setContacting(team.id); setNotice(""); setError("");
    const client = createClient();
    const { data: { user } } = await client.auth.getUser();
    if (!user) { window.location.href = "/login"; return; }
    const { data: existing, error: existingError } = await client
      .from("conversations")
      .select("id,round_id")
      .eq("team_id", team.id)
      .eq("driver_id", user.id)
      .limit(1)
      .maybeSingle();
    if (existingError) {
      setError(existingError.message);
      setContacting(null);
      return;
    }

    let conversationId = existing?.id;
    if (existing?.id) {
      // A driver contacting a team is opening a continuing team/championship
      // conversation, not a discussion tied to one particular race. If a
      // conversation already exists from an earlier round-specific contact,
      // retain its message history but remove that round association.
      if (existing.round_id) {
        const { error: updateError } = await client
          .from("conversations")
          .update({ round_id: null })
          .eq("id", existing.id);
        if (updateError) {
          setError(updateError.message);
          setContacting(null);
          return;
        }
      }
    } else {
      const { data, error } = await client
        .from("conversations")
        .insert({
          team_id: team.id,
          driver_id: user.id,
          manager_id: team.manager_id,
          round_id: null,
        })
        .select("id")
        .single();
      if (error || !data) {
        setError(error?.message || "Could not start a conversation.");
        setContacting(null);
        return;
      }
      conversationId = data.id;
    }
    window.location.href = `/messages/${conversationId}`;
  }

  return (
    <>
      <div className="pageHeading">
        <div className="eyebrow">DRIVER MARKET</div>
        <h1>Find your <span className="homeAccent">team</span></h1>
        <p className="muted">These teams have said they are looking for drivers. Contact a team to introduce yourself.</p>
      </div>
      {loading ? (
        <div className="champGrid" aria-busy="true">
          {[0, 1, 2].map((key) => <div className="card champSkeleton" key={key} />)}
        </div>
      ) : error ? (
        <div className="notice">{error}</div>
      ) : teams.length ? (
        <div className="champGrid">
          {teams.map((team) => {
            const livery = teamLivery(team.primary_colour, team.secondary_colour, team.name);
            return (
            <article className="card teamCard" key={team.id}>
              <div className="teamCardBand" style={{ ...livery.band, color: livery.text }}>
                <div className="teamBannerStripes" aria-hidden="true" style={livery.stripes} />
                <span className="teamBannerBadge" aria-hidden="true">{initialsOf(team.name, "T")}</span>
              </div>
              <div className="teamCardBody">
                <h2>{team.name}</h2>
                <p className="muted">{team.club || "Independent team"}</p>
                <button className="btn homeBtnBlue" disabled={contacting === team.id} onClick={() => void contactTeam(team)}>
                  {contacting === team.id ? "Opening..." : "Message team"}
                </button>
              </div>
            </article>
            );
          })}
        </div>
      ) : (
        <div className="card champEmpty">
          <span className="champEmptyIcon"><AppIcon name="users" size={26} /></span>
          <div><h2>No teams recruiting right now</h2><p className="muted">No teams are advertising for drivers at the moment. Please check again later.</p></div>
        </div>
      )}
      {notice && <p className="notice space">{notice}</p>}
    </>
  );
}
