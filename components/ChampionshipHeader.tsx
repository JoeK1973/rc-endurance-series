import ChampionshipTabs from "@/components/ChampionshipTabs";

type ChampionshipHeaderProps = {
  title: string;
  description: string;
  /** Large outlined text behind the heading, e.g. the season year. */
  watermark?: string;
};

/** Shared page header for the Calendar, Results and Regulations pages. */
export default function ChampionshipHeader({ title, description, watermark }: ChampionshipHeaderProps) {
  return (
    <header className="champHeader">
      <div className="champHeaderGlow" aria-hidden="true" />
      {watermark && <div className="champWatermark" aria-hidden="true">{watermark}</div>}
      <div className="eyebrow">RC ENDURANCE SERIES / CHAMPIONSHIP</div>
      <h1>{title}</h1>
      <p className="muted champHeaderLead">{description}</p>
      <ChampionshipTabs />
    </header>
  );
}
