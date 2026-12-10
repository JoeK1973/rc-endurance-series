"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import ChampionshipHeader from "@/components/ChampionshipHeader";
import AppIcon from "@/components/AppIcon";
import { auth, createClient } from "@/lib/firebase/client";

type Round = {
  id: string;
  name: string;
  event_date: string;
  venue: string | null;
  results_url?: string | null;
  series_year?: number;
};

export default function ResultsPage() {
  const [rounds, setRounds] = useState<Round[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [year, setYear] = useState("all");

  useEffect(() => {
    let active = true;

    async function loadResults() {
      try {
        // Firestore rules require an authenticated user to read round documents.
        // Wait for Firebase to restore the persisted session before querying.
        await auth.authStateReady();

        if (!auth.currentUser) {
          if (active) setError("Please sign in to view championship results.");
          return;
        }

        const { data, error: queryError } = await createClient()
          .from("rounds")
          .select("*")
          .order("event_date", { ascending: true });

        if (queryError) throw queryError;

        const published = ((data || []) as Round[]).filter(
          (round) => typeof round.results_url === "string" && round.results_url.trim() !== ""
        );

        if (active) setRounds(published);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Could not load championship results.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadResults();
    return () => {
      active = false;
    };
  }, []);

  const years = Array.from(new Set(rounds.map(r => String(r.series_year || new Date(`${r.event_date}T12:00:00`).getFullYear())))).sort((a,b) => Number(b)-Number(a));
  // Newest results first.
  const visibleRounds = rounds
    .filter(r => year === "all" || String(r.series_year || new Date(`${r.event_date}T12:00:00`).getFullYear()) === year)
    .slice()
    .reverse();
  const [latest, ...earlier] = visibleRounds;
  const formatDate = (value: string) => {
    const date = new Date(`${value}T12:00:00`);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  };
  const signedOut = error === "Please sign in to view championship results.";

  return (
    <>
      <ChampionshipHeader
        title="Championship Results"
        description="Published results from completed championship rounds."
        watermark={year === "all" ? undefined : year}
      />

      {loading ? (
        <div className="champGrid" aria-busy="true">
          {[0, 1].map((key) => <div className="card champSkeleton" key={key} />)}
        </div>
      ) : signedOut ? (
        <div className="card champEmpty">
          <span className="champEmptyIcon"><AppIcon name="trophy" size={26} /></span>
          <div><h2>Sign in to see results</h2><p className="muted">Results are available to registered drivers and teams.</p></div>
          <div className="champEmptyActions"><Link className="btn" href="/login">Log in</Link><Link className="btn secondary" href="/register">Register</Link></div>
        </div>
      ) : error ? (
        <p className="notice">{error}</p>
      ) : rounds.length === 0 ? (
        <div className="card champEmpty">
          <span className="champEmptyIcon"><AppIcon name="trophy" size={26} /></span>
          <div><h2>No results yet</h2><p className="muted">Results appear here as soon as each round is published.</p></div>
        </div>
      ) : (
        <>
          {years.length > 1 && (
            <div className="champToolbar">
              <label className="champSeason">Season<select className="input" value={year} onChange={e => setYear(e.target.value)}><option value="all">All years</option>{years.map(y => <option key={y} value={y}>{y}</option>)}</select></label>
            </div>
          )}
          {!latest ? (
            <p className="muted">No results for this season yet.</p>
          ) : (
            <div className="champResults">
              <article className="card champLatest">
                <span className="champLatestIcon"><AppIcon name="trophy" size={30} /></span>
                <div className="champLatestCopy">
                  <div className="champKickerAmber">Latest result</div>
                  <h2>{latest.name}</h2>
                  <p className="muted">{formatDate(latest.event_date)}{latest.venue ? ` · ${latest.venue}` : ""}</p>
                </div>
                <a className="btn homeBtnBlue" href={latest.results_url!} target="_blank" rel="noopener noreferrer">
                  Full classification <AppIcon name="chevron-right" size={16} />
                </a>
              </article>
              {earlier.length > 0 && (
                <div className="champResultList">
                  {earlier.map((round) => (
                    <div className="card champResultRow" key={round.id}>
                      <span className="champResultIcon"><AppIcon name="flag" size={19} /></span>
                      <div className="champResultCopy">
                        <strong>{round.name}</strong>
                        <span className="muted">{formatDate(round.event_date)}{round.venue ? ` · ${round.venue}` : ""}</span>
                      </div>
                      <a className="btn secondary small" href={round.results_url!} target="_blank" rel="noopener noreferrer">View results</a>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </>
  );
}
