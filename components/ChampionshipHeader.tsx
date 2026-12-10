"use client";

import ChampionshipTabs from "@/components/ChampionshipTabs";
import AppIcon from "@/components/AppIcon";
import { currentSeason, raceLengthSummary, seasonOf, useChampionshipData } from "@/lib/useChampionshipData";

/**
 * Shared header for the Calendar, Results and Regulations pages: the season,
 * how many rounds it has, how long the races are, the classes and the tabs.
 * Pass `season` to show figures for a season other than the current one.
 */
export default function ChampionshipHeader({ season: seasonProp }: { season?: string }) {
  const { data } = useChampionshipData();
  const rounds = data?.rounds || [];
  const season = seasonProp || currentSeason(rounds);
  const seasonRounds = rounds.filter((round) => seasonOf(round) === season);
  const lengths = raceLengthSummary(seasonRounds);
  const classes = data?.classes || [];

  return (
    <header className="champHeader">
      <div className="champHeaderGlow" aria-hidden="true" />
      {season && <div className="champWatermark" aria-hidden="true">{season}</div>}
      <div className="eyebrow">SERIES DETAILS{season ? ` / ${season} SEASON` : ""}</div>
      <h1>The Championship</h1>
      <ul className="champStats" aria-label="Season summary">
        {data && seasonRounds.length > 0 && (
          <li>
            <AppIcon name="flag" size={18} className="champStatRed" />
            <span><strong>{seasonRounds.length}</strong> {seasonRounds.length === 1 ? "round" : "rounds"}</span>
          </li>
        )}
        {lengths && (
          <li>
            <AppIcon name="clock" size={18} className="champStatBlue" />
            <span>{lengths}</span>
          </li>
        )}
        {classes.length > 0 && (
          <li>
            <AppIcon name="layers" size={18} className="champStatAmber" />
            <span>{classes.join(" · ")} {classes.length === 1 ? "class" : "classes"}</span>
          </li>
        )}
      </ul>
      <ChampionshipTabs />
    </header>
  );
}
