"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import AppIcon from "@/components/AppIcon";
import { initialsOf } from "@/lib/identity";
import { teamLivery } from "@/lib/teamColours";

type RoundStatus = "results" | "next" | "open" | "closed" | "completed";

type Summary = {
  season: string;
  rounds: { id: string; number: number; name: string; event_date: string; venue: string | null; status: RoundStatus }[];
  teams: { id: string; name: string; club: string | null; class_name: string | null; primary_colour: string | null; secondary_colour: string | null; seats_open?: number | null }[];
};

const pillLabel: Record<RoundStatus, string> = {
  results: "Results",
  next: "Next",
  open: "Open",
  closed: "Closed",
  completed: "Done",
};

function formatDate(value: string) {
  const date = new Date(`${value}T12:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
}

/** The season calendar and the teams looking for drivers, side by side. */
export default function HomeHighlights({ signedIn }: { signedIn: boolean }) {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/public/home")
      .then(async (response) => {
        if (!response.ok) throw new Error("Request failed");
        const data = (await response.json()) as Summary;
        if (active) setSummary(data);
      })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, []);

  if (failed) return null;

  const rounds = summary?.rounds.slice(0, 6) || [];
  const teams = summary?.teams.slice(0, 4) || [];

  return (
    <section className="homeHighlights" aria-label="Calendar and teams">
      <div className="card homePanel">
        <div className="homePanelHead">
          <h2>{summary?.season ? `${summary.season} calendar` : "Calendar"}</h2>
          <Link className="homeTextLink" href="/championship">Full calendar <AppIcon name="chevron-right" size={15} /></Link>
        </div>
        {!summary ? (
          <div className="homePanelList" aria-busy="true">
            {[0, 1, 2, 3].map((key) => <div className="homeRowSkeleton" key={key} />)}
          </div>
        ) : rounds.length === 0 ? (
          <p className="muted homePanelEmpty">The calendar will appear here once rounds are published.</p>
        ) : (
          <ol className="homePanelList">
            {rounds.map((round) => (
              <li className={`homeRoundRow${round.status === "next" ? " isNext" : ""}`} key={round.id}>
                <span className="homeRoundNumber">R{round.number}</span>
                <div className="homeRowCopy">
                  <strong>{round.name}</strong>
                  <span>{formatDate(round.event_date)}{round.venue ? ` · ${round.venue}` : ""}</span>
                </div>
                <span className={`champPill champPill-${round.status}`}>{pillLabel[round.status]}</span>
              </li>
            ))}
          </ol>
        )}
      </div>

      <div className="card homePanel">
        <div className="homePanelHead">
          <h2>Teams seeking drivers</h2>
          <Link className="homeTextLink" href={signedIn ? "/find-a-team" : "/login"}>Browse all <AppIcon name="chevron-right" size={15} /></Link>
        </div>
        {!summary ? (
          <div className="homePanelList" aria-busy="true">
            {[0, 1, 2].map((key) => <div className="homeRowSkeleton homeRowSkeletonTall" key={key} />)}
          </div>
        ) : teams.length === 0 ? (
          <p className="muted homePanelEmpty">No teams are advertising for drivers right now. Check back soon.</p>
        ) : (
          <ul className="homePanelList">
            {teams.map((team) => {
              const livery = teamLivery(team.primary_colour, team.secondary_colour, team.name);
              return (
                <li className="homeTeamRow" key={team.id}>
                  <span className="homeTeamBadge" style={{ ...livery.band, color: livery.text }} aria-hidden="true">
                    <span className="homeTeamBadgeStripes" style={livery.stripes} />
                    <span className="homeTeamBadgeText">{initialsOf(team.name, "T")}</span>
                  </span>
                  <div className="homeRowCopy">
                    <strong>{team.name}</strong>
                    <span>
                      {[
                        team.class_name,
                        team.club || "Independent",
                        typeof team.seats_open === "number" && team.seats_open > 0
                          ? `${team.seats_open} ${team.seats_open === 1 ? "seat" : "seats"}`
                          : null,
                      ].filter(Boolean).join(" · ")}
                    </span>
                  </div>
                  <Link className="btn secondary small" href={signedIn ? "/find-a-team" : "/login"}>Message</Link>
                </li>
              );
            })}
          </ul>
        )}
        {!signedIn && <p className="muted homePanelFoot"><Link href="/login">Log in</Link> to message team managers.</p>}
      </div>
    </section>
  );
}
