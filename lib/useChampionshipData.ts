"use client";

import { useEffect, useState } from "react";

export type PublicRound = {
  id: string;
  name: string;
  event_date: string;
  venue: string | null;
  series_year?: number;
  results_url?: string | null;
  registration_open?: boolean;
  registration_close_override?: string | null;
  entry_limit?: number;
  race_hours?: number | null;
};

export type ChampionshipData = { rounds: PublicRound[]; classes: string[] };

// One shared request per page load, so the header and the page body don't
// fetch the same data twice.
let pending: Promise<ChampionshipData> | null = null;

function fetchChampionship() {
  if (!pending) {
    pending = fetch("/api/public/rounds")
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Could not load championship rounds.");
        return { rounds: result.rounds || [], classes: result.classes || [] } as ChampionshipData;
      })
      .catch((error) => {
        pending = null; // allow a retry on the next page
        throw error;
      });
  }
  return pending;
}

export function seasonOf(round: PublicRound) {
  return String(round.series_year || new Date(`${round.event_date}T12:00:00`).getFullYear());
}

/** The season to show by default: the next round's season, else the latest. */
export function currentSeason(rounds: PublicRound[]) {
  const today = new Date().toISOString().slice(0, 10);
  const anchor = rounds.find((round) => round.event_date >= today) || rounds[rounds.length - 1];
  return anchor ? seasonOf(anchor) : "";
}

export function useChampionshipData() {
  const [data, setData] = useState<ChampionshipData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetchChampionship()
      .then((result) => { if (active) setData(result); })
      .catch((err) => { if (active) setError(err instanceof Error ? err.message : "Could not load championship rounds."); });
    return () => { active = false; };
  }, []);

  return { data, error, loading: !data && !error };
}

/** "6 hour races", "3 to 12 hour races", or "" when no lengths are set. */
export function raceLengthSummary(rounds: PublicRound[]) {
  const hours = rounds.map((round) => Number(round.race_hours)).filter((value) => value > 0);
  if (!hours.length) return "";
  const min = Math.min(...hours);
  const max = Math.max(...hours);
  return min === max ? `${min} hour races` : `${min} to ${max} hour races`;
}
