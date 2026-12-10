"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import ChampionshipHeader from "@/components/ChampionshipHeader";
import AppIcon from "@/components/AppIcon";
import { auth, createClient } from "@/lib/firebase/client";

type Round = {
  id: string;
  name: string;
  event_date: string;
  venue: string | null;
  series_year?: number;
  results_url?: string | null;
  registration_open?: boolean;
  registration_close_override?: string | null;
  entry_limit?: number;
};

type Status = "results" | "next" | "open" | "closed" | "completed";

const statusLabel: Record<Status, string> = {
  results: "Results",
  next: "Next round",
  open: "Entries open",
  closed: "Entries closed",
  completed: "Completed",
};

function eventDate(round: Round) {
  return new Date(`${round.event_date}T12:00:00`);
}

function seasonOf(round: Round) {
  return String(round.series_year || eventDate(round).getFullYear());
}

/** Entries close seven days before the event unless an admin set an override. */
function closingDate(round: Round) {
  if (round.registration_close_override) return new Date(`${round.registration_close_override}T23:59:59`);
  const date = eventDate(round);
  date.setDate(date.getDate() - 7);
  return date;
}

export default function ChampionshipPage() {
  const [rounds, setRounds] = useState<Round[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [signedOut, setSignedOut] = useState(false);
  const [season, setSeason] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        // Round documents can only be read by signed-in users, so wait for
        // Firebase to restore the session before querying.
        await auth.authStateReady();
        if (!auth.currentUser) {
          if (active) setSignedOut(true);
          return;
        }
        const { data, error: queryError } = await createClient()
          .from("rounds")
          .select("*")
          .order("event_date", { ascending: true });
        if (queryError) throw queryError;
        const loaded = (data || []) as Round[];
        if (active) {
          setRounds(loaded);
          const today = new Date().toISOString().slice(0, 10);
          const upcoming = loaded.find((round) => round.event_date >= today);
          const latest = loaded[loaded.length - 1];
          const start = upcoming || latest;
          setSeason(start ? seasonOf(start) : "");
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Could not load championship rounds.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, []);

  const seasons = useMemo(
    () => Array.from(new Set(rounds.map(seasonOf))).sort((a, b) => Number(b) - Number(a)),
    [rounds],
  );

  const visible = useMemo(() => {
    const now = new Date();
    const today = now.toISOString().slice(0, 10);
    const nextId = rounds.find((round) => round.event_date >= today)?.id;
    return rounds
      .filter((round) => !season || seasonOf(round) === season)
      .map((round, index) => {
        const date = eventDate(round);
        let status: Status;
        if (round.results_url && round.results_url.trim()) status = "results";
        else if (round.event_date < today) status = "completed";
        else if (round.id === nextId) status = "next";
        else if (round.registration_open !== false && closingDate(round) >= now) status = "open";
        else status = "closed";
        return {
          round,
          number: index + 1,
          status,
          month: date.toLocaleDateString("en-GB", { month: "short" }).toUpperCase(),
          day: date.getDate(),
          longDate: date.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" }),
          closes: closingDate(round).toLocaleDateString("en-GB", { day: "numeric", month: "short" }),
        };
      });
  }, [rounds, season]);

  return (
    <>
      <ChampionshipHeader
        title="Championship Calendar"
        description="Every round of the season: dates, venues and entry status."
        watermark={season || undefined}
      />

      {loading ? (
        <div className="champGrid" aria-busy="true">
          {[0, 1, 2].map((key) => <div className="card champSkeleton" key={key} />)}
        </div>
      ) : signedOut ? (
        <div className="card champEmpty">
          <span className="champEmptyIcon"><AppIcon name="calendar" size={26} /></span>
          <div>
            <h2>Sign in to see the calendar</h2>
            <p className="muted">Round dates and venues are available to registered drivers and teams.</p>
          </div>
          <div className="champEmptyActions">
            <Link className="btn" href="/login">Log in</Link>
            <Link className="btn secondary" href="/register">Register</Link>
          </div>
        </div>
      ) : error ? (
        <div className="notice">Could not load championship rounds. {error}</div>
      ) : !rounds.length ? (
        <div className="card champEmpty">
          <span className="champEmptyIcon"><AppIcon name="calendar" size={26} /></span>
          <div><h2>No rounds yet</h2><p className="muted">The calendar will appear here once rounds are published.</p></div>
        </div>
      ) : (
        <>
          {seasons.length > 1 && (
            <div className="champToolbar">
              <label className="champSeason">
                Season
                <select className="input" value={season} onChange={(event) => setSeason(event.target.value)}>
                  {seasons.map((year) => <option key={year} value={year}>{year}</option>)}
                </select>
              </label>
            </div>
          )}
          <div className="champGrid">
            {visible.map(({ round, number, status, month, day, longDate, closes }) => (
              <article className={`card champRound champRound-${status}`} key={round.id}>
                <div className="champRoundTop">
                  <div className="champDate" aria-hidden="true">
                    <span>{month}</span>
                    <strong>{day}</strong>
                  </div>
                  <span className={`champPill champPill-${status}`}>{statusLabel[status]}</span>
                </div>
                <div>
                  <div className="champRoundNumber">Round {number}</div>
                  <h2 className="champRoundName">{round.name}</h2>
                </div>
                <div className="champRoundMeta">
                  <span><AppIcon name="calendar" size={16} />{longDate}</span>
                  {round.venue && <span><AppIcon name="flag" size={16} />{round.venue}</span>}
                </div>
                <div className="champRoundFoot">
                  <span className="muted">
                    {status === "open" || status === "next"
                      ? `Entries close ${closes}${round.entry_limit ? ` · ${round.entry_limit} teams max` : ""}`
                      : status === "results" ? "Results published" : status === "completed" ? "Results to follow" : "Entries closed"}
                  </span>
                  {status === "results" ? (
                    <a className="btn small champBtnGreen" href={round.results_url!} target="_blank" rel="noopener noreferrer">Results</a>
                  ) : status === "open" || status === "next" ? (
                    <Link className={`btn small${status === "next" ? "" : " secondary"}`} href="/teams">Register intent</Link>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </>
  );
}
