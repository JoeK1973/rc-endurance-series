"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/firebase/client";
import AppIcon from "@/components/AppIcon";
import HomeHighlights from "@/components/HomeHighlights";

type Role = "driver" | "team_manager" | "admin" | "superuser";

type Round = {
  id: string;
  name: string;
  event_date: string;
  venue: string | null;
};

const options = {
  driver: [
    { title: "Driver Area", description: "Manage your driver profile, availability and invitations.", href: "/driver-area", icon: "user" as const },
    { title: "Find a Team", description: "Find teams that are actively looking for drivers.", href: "/find-a-team", icon: "users" as const },
    { title: "Register a New Team", description: "Apply to create and manage an endurance racing team.", href: "/register-team", icon: "clipboard" as const },
    { title: "Inbox", description: "View and reply to your messages.", href: "/messages", icon: "inbox" as const },
  ],
  manager: [
    { title: "Driver Area", description: "Manage your driver profile and availability.", href: "/driver-area", icon: "user" as const },
    { title: "Teams Area", description: "Manage your team, drivers and round registrations.", href: "/teams", icon: "users" as const },
    { title: "Inbox", description: "View and reply to your messages.", href: "/messages", icon: "inbox" as const },
  ],
  admin: [
    { title: "Driver Area", description: "Manage your driver profile and availability.", href: "/driver-area", icon: "user" as const },
    { title: "Teams Area", description: "Manage your team, drivers and round registrations.", href: "/teams", icon: "users" as const },
    { title: "Admin Area", description: "Manage the championship and website administration.", href: "/admin", icon: "settings" as const },
    { title: "Inbox", description: "View and reply to your messages.", href: "/messages", icon: "inbox" as const },
  ],
};

// Same limit as the server (lib/server/managedTeam.ts).
const MAX_TEAMS = 2;

const steps = [
  { icon: "user" as const, tone: "blue", title: "Build your driver profile", text: "Add your classes, experience and club, then mark your availability round by round." },
  { icon: "users" as const, tone: "amber", title: "Find or form a team", text: "Browse teams looking for drivers and message managers — or register your own team." },
  { icon: "flag" as const, tone: "red", title: "Enter and race", text: "Register intent for rounds, get your bodyshell approved and chase the championship." },
];

function roundDate(value: string) {
  // Dates are stored as YYYY-MM-DD; treat them as midday local time so the
  // day never shifts across time zones.
  return new Date(`${value}T12:00:00`);
}

function formatDate(value: string) {
  const date = roundDate(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "long", year: "numeric" });
}

function useCountdown(target: string | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!target) return;
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, [target]);
  if (!target) return null;
  // Count down to the start of race day.
  const start = new Date(`${target}T00:00:00`).getTime();
  const diff = Math.max(0, start - now);
  return {
    days: Math.floor(diff / 86_400_000),
    hours: Math.floor((diff % 86_400_000) / 3_600_000),
    minutes: Math.floor((diff % 3_600_000) / 60_000),
  };
}

function NextRoundStrip({ rounds }: { rounds: Round[] }) {
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = rounds.filter((round) => round.event_date >= today);
  const next = upcoming[0] || null;
  const countdown = useCountdown(next?.event_date || null);
  if (!next || !countdown) return null;
  const roundNumber = rounds.findIndex((round) => round.id === next.id) + 1;

  return (
    <section className="homeNextRound" aria-label="Next round">
      <div className="homeChequer" aria-hidden="true" />
      <div className="homeNextRoundInfo">
        <div className="homeKicker homeKickerRed">Next round · R{roundNumber} of {rounds.length}</div>
        <div className="homeNextRoundName">{next.name}</div>
        <div className="homeNextRoundMeta">
          <span><AppIcon name="calendar" size={16} />{formatDate(next.event_date)}</span>
          {next.venue && <span><AppIcon name="flag" size={16} />{next.venue}</span>}
        </div>
      </div>
      <div className="homeCountdown" role="timer" aria-label={`${countdown.days} days, ${countdown.hours} hours and ${countdown.minutes} minutes to go`}>
        <div className="homeCountdownUnit"><strong>{countdown.days}</strong><span>Days</span></div>
        <span className="homeCountdownColon" aria-hidden="true">:</span>
        <div className="homeCountdownUnit"><strong>{String(countdown.hours).padStart(2, "0")}</strong><span>Hrs</span></div>
        <span className="homeCountdownColon" aria-hidden="true">:</span>
        <div className="homeCountdownUnit"><strong className="homeAccent">{String(countdown.minutes).padStart(2, "0")}</strong><span>Min</span></div>
      </div>
      <div className="homeNextRoundAction">
        <Link className="btn homeBtnBlue" href="/teams">Register intent</Link>
        <Link className="homeTextLink" href="/championship">Full calendar <AppIcon name="chevron-right" size={15} /></Link>
      </div>
    </section>
  );
}

export default function HomeOptions() {
  const [role, setRole] = useState<Role | null>(null);
  const [rounds, setRounds] = useState<Round[]>([]);
  const [teamCount, setTeamCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const client = createClient();
    async function load() {
      const { data: { user } } = await client.auth.getUser();
      if (!user) {
        // Visitors get the public round list, so they also see the countdown.
        let publicRounds: Round[] = [];
        try {
          const response = await fetch("/api/public/rounds");
          if (response.ok) publicRounds = ((await response.json()).rounds || []) as Round[];
        } catch { /* the countdown is optional */ }
        if (active) { setRole(null); setRounds(publicRounds); setLoading(false); }
        return;
      }
      const [{ data: profile }, { data: roundData }, { data: teamData }] = await Promise.all([
        client.from("profiles").select("role").eq("id", user.id).maybeSingle(),
        // Round documents are only readable by signed-in users.
        client.from("rounds").select("*").order("event_date", { ascending: true }),
        // Teams they manage, so managers below the limit can register another.
        client.from("teams").select("id").eq("manager_id", user.id),
      ]);
      if (active) {
        setRole((profile?.role || "driver") as Role);
        setRounds((roundData || []) as Round[]);
        setTeamCount((teamData || []).length);
        setLoading(false);
      }
    }
    void load();
    const { data: { subscription } } = client.auth.onAuthStateChange(() => { void load(); });
    return () => { active = false; subscription.unsubscribe(); };
  }, []);

  const signedIn = !loading && role !== null;
  const baseItems = !role ? [] : (role === "admin" || role === "superuser") ? options.admin : role === "team_manager" ? options.manager : options.driver;
  // Managers and admins can run up to two teams: offer the application while
  // they're below that (drivers already have "Register a New Team").
  const canRegisterAnother = baseItems !== options.driver && teamCount < MAX_TEAMS;
  const registerItem = {
    title: teamCount > 0 ? "Register Another Team" : "Register a New Team",
    description: teamCount > 0 ? "Apply to run a second team in the championship." : "Apply to create and manage an endurance racing team.",
    href: "/register-team",
    icon: "clipboard" as const,
  };
  const items = canRegisterAnother
    ? [...baseItems.slice(0, -1), registerItem, baseItems[baseItems.length - 1]]
    : baseItems;

  return (
    <div className="homePage">
      {/* HERO: renders straight away for everyone, so the page never sits on a loading message */}
      <section className={`homeHero${signedIn ? " homeHeroCompact" : ""}`}>
        <div className="homeHeroGlow" aria-hidden="true" />
        <div className="homeHeroCopy">
          <div className="homeKicker"><span className="homeKickerStripe" aria-hidden="true" />BRCA radio-controlled endurance racing</div>
          <h1 className="homeTitle">
            Built for<br /><span className="homeTitleOutline">the long</span> <span className="homeAccent">run.</span>
          </h1>
          <p className="homeLead">The championship hub for drivers and teams. Calendar, entries, line-ups, bodyshells, results and regulations — all in one pit lane.</p>
          {!signedIn && !loading && (
            <div className="homeActions">
              <Link className="btn homeBtnLarge" href="/register">Register as a driver <AppIcon name="chevron-right" size={18} /></Link>
              <Link className="btn secondary homeBtnLarge" href="/championship"><AppIcon name="trophy" size={18} className="homeIconAmber" />Explore the championship</Link>
            </div>
          )}
        </div>
        <div className="homeHeroArt" aria-hidden="true">
          <svg viewBox="0 0 560 420" className="homeTrack">
            <path className="homeTrackBase" d="M70 300 C 40 220, 90 120, 190 110 L 370 90 C 470 80, 520 140, 500 210 C 485 260, 430 260, 400 300 C 370 345, 300 360, 230 350 L 130 340 C 95 336, 80 322, 70 300 Z" />
            <path className="homeTrackDash" d="M70 300 C 40 220, 90 120, 190 110 L 370 90 C 470 80, 520 140, 500 210 C 485 260, 430 260, 400 300 C 370 345, 300 360, 230 350 L 130 340 C 95 336, 80 322, 70 300 Z" />
            <path className="homeTrackLap" d="M190 110 L 370 90 C 470 80, 520 140, 500 210" />
            <circle cx="500" cy="210" r="7" className="homeTrackCar" />
          </svg>
          <div className="homeLogoPanel">
            <img src="/logo-dark.png" alt="" />
          </div>
        </div>
      </section>

      {signedIn && (
        <section className="homeSection">
          <div className="homeSectionHead">
            <div><div className="homeKicker">Your areas</div><h2>Quick access</h2></div>
            <Link className="homeTextLink" href="/championship">Championship <AppIcon name="chevron-right" size={15} /></Link>
          </div>
          <div className="homeAreaGrid">
            {items.map((item) => (
              <Link className="card homeAreaCard" href={item.href} key={item.href}>
                <span className="homeIconTile"><AppIcon name={item.icon} size={23} /></span>
                <span className="homeAreaCopy">
                  <strong>{item.title}</strong>
                  <span>{item.description}</span>
                </span>
                <AppIcon name="chevron-right" size={18} className="homeAreaChevron" />
              </Link>
            ))}
          </div>
        </section>
      )}

      {!loading && <NextRoundStrip rounds={rounds} />}

      {signedIn && <HomeHighlights signedIn />}


      {!signedIn && !loading && (
        <>
          <section className="homeSection">
            <div className="homeSectionHead">
              <div><div className="homeKicker">How it works</div><h2 className="homeSectionTitle">From paddock to podium<br />in three stints</h2></div>
              <p className="homeSectionLead">Whether you race solo or run a full team, everything you need for an endurance weekend lives here.</p>
            </div>
            <div className="homeSteps">
              {steps.map((step, index) => (
                <div className="card homeStep" key={step.title}>
                  <span className="homeStepNumber" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                  <span className={`homeIconTile homeTone-${step.tone}`}><AppIcon name={step.icon} size={25} /></span>
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                </div>
              ))}
            </div>
          </section>

          <HomeHighlights signedIn={false} />

          <section className="homeCta">
            <div className="homeCtaStripes" aria-hidden="true" />
            <div className="homeCtaCopy">
              <h2>Ready to take a stint?</h2>
              <p>Create your account to set availability, join a team and register for rounds.</p>
            </div>
            <div className="homeActions homeCtaActions">
              <Link className="btn homeBtnLight" href="/register">Create account</Link>
              <Link className="btn secondary" href="/login">Log in</Link>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
