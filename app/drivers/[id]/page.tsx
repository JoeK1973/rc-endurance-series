"use client";

import { FormEvent, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { createClient } from "@/lib/firebase/client";
import { gradientFor, initialsOf } from "@/lib/identity";
import AppIcon from "@/components/AppIcon";

type Driver = {
  profile_id: string;
  classes: string[] | string | null;
  experience: string | null;
  endurance_experience: string | null;
  bio: string | null;
};

type Profile = {
  id: string;
  name: string | null;
  club: string | null;
};

type Round = {
  id: string;
  name: string;
  event_date?: string | null;
  series_year?: number;
};

export default function DriverProfilePage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const [driver, setDriver] = useState<Driver | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [rounds, setRounds] = useState<Round[]>([]);

  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  const [roundId, setRoundId] = useState("");
  const [message, setMessage] = useState(
    "We are interested in having you drive for our team."
  );
  const [sending, setSending] = useState(false);
  const [contactMessage, setContactMessage] = useState("");
  const [availability, setAvailability] = useState<Record<string, string>>({});
  const [viewerId, setViewerId] = useState<string | null>(null);
  const [canShortlist, setCanShortlist] = useState(false);
  const [shortlisted, setShortlisted] = useState(false);
  const [shortlistBusy, setShortlistBusy] = useState(false);

  useEffect(() => {
    async function loadDriver() {
      if (!id) return;

      setLoading(true);
      setErrorMessage("");

      const supabase = createClient();

      const [
        { data: driverData, error: driverError },
        { data: profileData, error: profileError },
        { data: roundsData, error: roundsError },
      ] = await Promise.all([
        supabase
          .from("drivers")
          .select(`
            profile_id,
            classes,
            experience,
            endurance_experience,
            bio
          `)
          .eq("profile_id", id)
          .single(),

        supabase
          .from("profiles")
          .select(`
            id,
            name,
            club
          `)
          .eq("id", id)
          .single(),

        supabase
          .from("rounds")
          .select("id,name,event_date,series_year")
          .order("event_date"),
      ]);

      // Availability, and whether the viewer manages a team (for the
      // shortlist button). These are extras, so failures are ignored.
      const [{ data: availabilityData }, { data: { user } }] = await Promise.all([
        supabase.from("driver_availability").select("round_id,status").eq("driver_id", id),
        supabase.auth.getUser(),
      ]);
      const availabilityMap: Record<string, string> = {};
      ((availabilityData || []) as { round_id: string; status: string }[]).forEach((row) => {
        availabilityMap[row.round_id] = row.status;
      });
      setAvailability(availabilityMap);
      if (user) {
        setViewerId(user.id);
        const [{ data: viewerTeam }, { data: shortlistRow }] = await Promise.all([
          supabase.from("teams").select("id").eq("manager_id", user.id),
          supabase.from("team_shortlist").select("driver_id").eq("manager_id", user.id).eq("driver_id", id).maybeSingle(),
        ]);
        setCanShortlist(Array.isArray(viewerTeam) && viewerTeam.length > 0 && user.id !== id);
        setShortlisted(!!shortlistRow);
      }

      if (driverError) {
        setErrorMessage(driverError.message);
        setLoading(false);
        return;
      }

      if (profileError) {
        setErrorMessage(profileError.message);
        setLoading(false);
        return;
      }

      if (roundsError) {
        setErrorMessage(roundsError.message);
        setLoading(false);
        return;
      }

      setDriver(driverData as Driver);
      setProfile(profileData as Profile);

      const loadedRounds = (roundsData || []) as Round[];
      setRounds(loadedRounds);

      if (loadedRounds.length > 0) {
        const todayKey = new Date().toISOString().slice(0, 10);
        const next = loadedRounds.find((round) => (round.event_date || "") >= todayKey);
        setRoundId((next || loadedRounds[0]).id);
      }

      setLoading(false);
    }

    loadDriver();
  }, [id]);

  async function contactDriver(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setContactMessage("");
    setSending(true);

    const supabase = createClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      router.push("/login");
      return;
    }

    if (!roundId) {
      setContactMessage("Please select a championship round.");
      setSending(false);
      return;
    }

    if (!message.trim()) {
      setContactMessage("Please enter a message.");
      setSending(false);
      return;
    }

    const { data: teams, error: teamError } = await supabase
      .from("teams")
      .select("id,name")
      .eq("manager_id", user.id)
      .limit(1);

    if (teamError) {
      setContactMessage(teamError.message);
      setSending(false);
      return;
    }

    const team = teams?.[0];

    if (!team) {
      setContactMessage(
        "You need to create a team before contacting a driver."
      );
      setSending(false);
      return;
    }

    const {
      data: existingConversation,
      error: conversationSearchError,
    } = await supabase
      .from("conversations")
      .select("id")
      .eq("team_id", team.id)
      .eq("driver_id", id)
      .eq("round_id", roundId)
      .maybeSingle();

    if (conversationSearchError) {
      setContactMessage(conversationSearchError.message);
      setSending(false);
      return;
    }

    let conversationId = existingConversation?.id;

    if (!conversationId) {
      const {
        data: newConversation,
        error: conversationError,
      } = await supabase
        .from("conversations")
        .insert({
          team_id: team.id,
          driver_id: id,
          round_id: roundId,
        })
        .select("id")
        .single();

      if (conversationError) {
        setContactMessage(conversationError.message);
        setSending(false);
        return;
      }

      conversationId = newConversation.id;
    }

    const { error: messageError } = await supabase
      .from("messages")
      .insert({
        conversation_id: conversationId,
        sender_id: user.id,
        body: message.trim(),
      });

    if (messageError) {
      setContactMessage(messageError.message);
      setSending(false);
      return;
    }

    router.push(`/messages/${conversationId}`);
  }

  async function toggleShortlist() {
    if (!viewerId) return;
    setShortlistBusy(true);
    const supabase = createClient();
    const { error } = shortlisted
      ? await supabase.from("team_shortlist").delete().eq("manager_id", viewerId).eq("driver_id", id)
      : await supabase.from("team_shortlist").upsert({ manager_id: viewerId, driver_id: id }, { onConflict: "manager_id,driver_id" });
    setShortlistBusy(false);
    if (error) {
      setContactMessage(error.message);
      return;
    }
    setShortlisted(!shortlisted);
  }

  if (loading) {
    return (
      <>
        <div className="driverLoading" aria-busy="true" aria-label="Loading driver profile">
          <div className="card champSkeleton champSkeletonShort" />
          <div className="card champSkeleton" />
        </div>
      </>
    );
  }

  if (errorMessage || !driver || !profile) {
    return (
      <>
        <h1>Driver Profile</h1>

        <div className="card">
          <h2>Driver not found</h2>

          {errorMessage && (
            <p className="muted">{errorMessage}</p>
          )}
        </div>
      </>
    );
  }

  const classList = Array.isArray(driver.classes)
    ? driver.classes
    : (driver.classes || "").split(",").map((item) => item.trim()).filter(Boolean);

  // Upcoming rounds in the current season, numbered as on the calendar.
  const todayKey = new Date().toISOString().slice(0, 10);
  const seasonKey = (round: Round) => String(round.series_year || (round.event_date || "").slice(0, 4));
  const nextRound = rounds.find((round) => (round.event_date || "") >= todayKey);
  const season = nextRound ? seasonKey(nextRound) : rounds.length ? seasonKey(rounds[rounds.length - 1]) : "";
  const seasonRounds = rounds.filter((round) => seasonKey(round) === season);
  const roundLabel = (round: Round) => `R${seasonRounds.findIndex((item) => item.id === round.id) + 1}`;
  const upcomingInSeason = seasonRounds.filter((round) => (round.event_date || "") >= todayKey);
  const dayMonth = (value?: string | null) => {
    const date = new Date(`${value}T12:00:00`);
    return value && !Number.isNaN(date.getTime()) ? date.toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "";
  };
  const statusInfo: Record<string, [string, string]> = {
    available_to_drive: ["Drive", "drive"],
    reserve: ["Reserve", "reserve"],
    have_team: ["In a team", "team"],
    unavailable: ["Out", "out"],
  };
  const openToOffers = upcomingInSeason.some((round) => ["available_to_drive", "reserve"].includes(availability[round.id]));

  return (
    <>
      <section className="profileBanner">
        <button type="button" className="profileBack" onClick={() => router.back()}>← Back</button>
        <span className="profileAvatar" style={gradientFor(profile.name)} aria-hidden="true">
          {initialsOf(profile.name, "D")}
        </span>
        <div className="profileBannerCopy">
          <div className={`profileStatus${openToOffers ? " open" : ""}`}>
            {openToOffers ? "● Available · open to offers" : "Driver profile"}
          </div>
          <h1>{profile.name || "Driver"}</h1>
          <div className="profileMeta">
            <span className="profileClub"><AppIcon name="pin" size={15} />{profile.club || "Independent driver"}</span>
            {classList.map((item) => <span className="profileClass" key={item}>{item}</span>)}
          </div>
        </div>
        {canShortlist && (
          <button type="button" className={`profileShortlist${shortlisted ? " on" : ""}`} disabled={shortlistBusy} onClick={() => void toggleShortlist()} aria-pressed={shortlisted}>
            <AppIcon name="trophy" size={16} />
            {shortlisted ? "Shortlisted" : "Add to shortlist"}
          </button>
        )}
      </section>

      <div className="profileLayout">
        <div className="profileMain">
          {upcomingInSeason.length > 0 && (
            <section className="card profileAvailability">
              <h2>Availability · {season}</h2>
              <div className="profileAvailGrid">
                {upcomingInSeason.map((round) => {
                  const [label, tone] = statusInfo[availability[round.id]] || ["Not set", "none"];
                  return (
                    <div className={`profileAvailCell ${tone}`} key={round.id} title={round.name}>
                      <strong>{roundLabel(round)}</strong>
                      <span>{dayMonth(round.event_date)}</span>
                      <em>{label}</em>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          <section className="card profileDetails">
            {(driver.experience || driver.endurance_experience) && (
              <div className="profileExperience">
                {driver.experience && (
                  <div>
                    <h3><span className="profileIcon blue"><AppIcon name="clock" size={16} /></span>Racing experience</h3>
                    <p>{driver.experience}</p>
                  </div>
                )}
                {driver.endurance_experience && (
                  <div>
                    <h3><span className="profileIcon red"><AppIcon name="flag" size={16} /></span>Endurance experience</h3>
                    <p>{driver.endurance_experience}</p>
                  </div>
                )}
              </div>
            )}

            {driver.bio && (
              <div className="profileAbout">
                <h3>About</h3>
                <p>{driver.bio}</p>
              </div>
            )}

            {!driver.experience && !driver.endurance_experience && !driver.bio && (
              <p className="muted">This driver hasn&apos;t added any details yet.</p>
            )}
          </section>
        </div>

      <form onSubmit={contactDriver} className="card profileContact">
        <h2>Start a conversation</h2>

        <p className="muted">
          Start a conversation with this driver about joining
          your team for a championship round.
        </p>

        <label>Championship round</label>

        <select
          className="input"
          value={roundId}
          onChange={(e) => setRoundId(e.target.value)}
          required
        >
          {rounds.length === 0 && (
            <option value="">
              No rounds available
            </option>
          )}

          {(upcomingInSeason.length ? upcomingInSeason : rounds).map((round) => (
            <option key={round.id} value={round.id}>
              {seasonRounds.includes(round) ? `${roundLabel(round)} · ` : ""}{round.name}{round.event_date ? ` · ${dayMonth(round.event_date)}` : ""}
            </option>
          ))}
        </select>

        <label className="space">Message</label>

        <textarea
          className="input"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          rows={5}
          required
        />

        <button
          className="btn homeBtnBlue profileSend"
          type="submit"
          disabled={sending || rounds.length === 0}
        >
          {sending
            ? "Sending..."
            : <><AppIcon name="message" size={16} /> Send message</>}
        </button>

        {contactMessage && (
          <p className="muted">{contactMessage}</p>
        )}
      </form>
      </div>
    </>
  );
}
