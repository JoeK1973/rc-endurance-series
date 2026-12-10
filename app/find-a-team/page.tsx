"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/firebase/client";
import AppIcon from "@/components/AppIcon";
import { initialsOf } from "@/lib/identity";
import { teamLivery } from "@/lib/teamColours";

type Team = {
  id: string;
  name: string;
  club?: string | null;
  manager_id: string;
  primary_colour?: string | null;
  secondary_colour?: string | null;
  class_name?: string | null;
  description?: string | null;
  team_size?: number | null;
  needs?: { id: string; label: string; name: string }[];
  seats_open?: number | null;
};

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
      const [{ data, error }, details] = await Promise.all([
        client.from("teams").select("id,name,club,manager_id,looking_for_drivers,primary_colour,secondary_colour,class_name"),
        // Rounds needed and open seats are worked out on the server.
        fetch("/api/public/teams")
          .then((response) => (response.ok ? response.json() : { teams: [] }))
          .catch(() => ({ teams: [] })),
      ]);
      if (error) setError(error.message);
      else {
        const extra = new Map<string, Partial<Team>>(((details.teams || []) as Team[]).map((team) => [team.id, team]));
        setTeams(
          ((data || []) as any[])
            .filter((t) => t.looking_for_drivers === true && t.manager_id !== user.id)
            .map((t) => ({ ...t, ...extra.get(t.id), manager_id: t.manager_id }))
        );
      }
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
            const size = team.team_size || 0;
            const open = typeof team.seats_open === "number" ? Math.max(0, team.seats_open) : null;
            return (
            <article className="card teamCard" key={team.id}>
              <div className="teamCardBand" style={{ ...livery.band, color: livery.text }}>
                <div className="teamBannerStripes" aria-hidden="true" style={livery.stripes} />
                <span className="teamBannerBadge" aria-hidden="true">{initialsOf(team.name, "T")}</span>
                {team.class_name && <span className="teamCardClass">{team.class_name}</span>}
              </div>
              <div className="teamCardBody">
                <h2>{team.name}</h2>
                <p className="teamCardClub"><AppIcon name="pin" size={15} />{team.club || "Independent"}</p>
                {team.description && <p className="teamCardText">{team.description}</p>}
                {team.needs && team.needs.length > 0 && (
                  <div className="teamCardNeeds">
                    <span className="teamCardNeedsLabel">Needs</span>
                    {team.needs.slice(0, 6).map((round) => (
                      <span className="teamCardRound" key={round.id} title={round.name}>{round.label}</span>
                    ))}
                  </div>
                )}
                <div className="teamCardFoot">
                  {open !== null && size > 0 && (
                    <span className="teamSeats">
                      <span className="teamSeatBars" aria-hidden="true">
                        {Array.from({ length: size }, (_, index) => (
                          <span className={index >= size - open ? "open" : ""} key={index} />
                        ))}
                      </span>
                      {open} of {size} {size === 1 ? "seat" : "seats"} open
                    </span>
                  )}
                  <button className="btn homeBtnBlue" disabled={contacting === team.id} onClick={() => void contactTeam(team)}>
                    <AppIcon name="message" size={16} />
                    {contacting === team.id ? "Opening..." : "Message"}
                  </button>
                </div>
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
