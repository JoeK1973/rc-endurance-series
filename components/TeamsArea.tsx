"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createClient, auth } from "@/lib/firebase/client";
import BodyshellArea from "@/components/BodyshellArea";
import RegistrationArea from "@/components/RegistrationArea";
import AppIcon from "@/components/AppIcon";
import { TEAM_COLOURS, cleanTeamColour, teamColourName, teamLivery } from "@/lib/teamColours";

type Tab = "dashboard" | "find" | "team" | "shortlist" | "bodyshell" | "registration";

type RacingClass = { id: string; name: string; active?: boolean };

type Round = {
  id: string;
  name: string;
  event_date: string;
  venue: string | null;
};

type Profile = {
  id: string;
  name: string | null;
  club: string | null;
};

type Driver = {
  profile_id: string;
  classes: string[] | null;
  experience: string | null;
  bio: string | null;
};

type Availability = {
  driver_id: string;
  round_id: string;
  status: string;
};

type TeamDriver = {
  driver_id: string;
  round_id: string;
};

type TeamDriverRequest = {
  id: string;
  team_id: string;
  driver_id: string;
  round_id: string;
  message: string | null;
  status: "pending" | "accepted" | "declined";
};

export default function TeamsArea({
  initialTab = "dashboard",
}: {
  initialTab?: Tab;
}) {
  const [tab, setTab] = useState<Tab>(initialTab);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const [userId, setUserId] = useState("");
  const [teamId, setTeamId] = useState<string | null>(null);
  const [teamName, setTeamName] = useState("");
  const [teamClub, setTeamClub] = useState("");
  const [teamClassId, setTeamClassId] = useState("");
  const [classes, setClasses] = useState<RacingClass[]>([]);
  const [lookingForDrivers, setLookingForDrivers] = useState(false);
  const [primaryColour, setPrimaryColour] = useState("");
  const [secondaryColour, setSecondaryColour] = useState("");
  const [teamDescription, setTeamDescription] = useState("");
  const [teamSize, setTeamSize] = useState("");

  const [rounds, setRounds] = useState<Round[]>([]);
  const [roundId, setRoundId] = useState("");

  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [profiles, setProfiles] = useState<Record<string, Profile>>({});
  const [availability, setAvailability] = useState<Availability[]>([]);
  const [teamDrivers, setTeamDrivers] = useState<TeamDriver[]>([]);
  const [teamRequests, setTeamRequests] = useState<TeamDriverRequest[]>([]);

  const [shortlist, setShortlist] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  // If any part of loading fails, show the error instead of leaving the
  // page stuck on its loading placeholders.
  async function load() {
    try {
      await loadData();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Could not load the team area. Please refresh the page.");
      setLoading(false);
    }
  }

  async function loadData() {
    setLoading(true);

    const supabase = createClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      window.location.href = "/login";
      return;
    }

    setUserId(user.id);

    const [
      { data: teamData },
      { data: roundsData },
      { data: driversData },
      { data: profilesData },
      { data: availabilityData },
      { data: teamDriversData },
    ] = await Promise.all([
      supabase
        .from("teams")
        .select("id,name,club,class_id,class_name,looking_for_drivers,primary_colour,secondary_colour,description,team_size")
        .eq("manager_id", user.id)
        .maybeSingle(),

      supabase
        .from("rounds")
        .select("*")
        .order("event_date"),

      supabase
        .from("drivers")
        .select("profile_id,classes,experience,bio"),

      supabase
        .from("profiles")
        .select("id,name,club"),

      supabase
        .from("driver_availability")
        .select("driver_id,round_id,status"),

      supabase
        .from("team_drivers")
        .select("driver_id,round_id"),

    ]);

    const loadedRounds = (roundsData || []) as Round[];

    const profileMap: Record<string, Profile> = {};

    ((profilesData || []) as Profile[]).forEach((profile) => {
      profileMap[profile.id] = profile;
    });

    setProfiles(profileMap);
    setRounds(loadedRounds);
    setRoundId((current) => current || loadedRounds[0]?.id || "");

    setDrivers((driversData || []) as Driver[]);
    setAvailability((availabilityData || []) as Availability[]);
    setTeamDrivers((teamDriversData || []) as TeamDriver[]);
    // Racing classes come from a server route. If it fails, carry on loading
    // the rest of the team area and just mention the problem.
    let loadedClasses: RacingClass[] = [];
    try {
      await auth.authStateReady();
      const firebaseUser = auth.currentUser;
      if (!firebaseUser) throw new Error("Please sign in again to load your team classes.");
      const classToken = await firebaseUser.getIdToken();
      const classResponse = await fetch("/api/team-classes", {
        headers: { Authorization: `Bearer ${classToken}` },
        cache: "no-store",
      });
      const classResult = await classResponse.json().catch(() => ({}));
      if (!classResponse.ok) throw new Error(classResult.error || "Could not load racing classes.");
      loadedClasses = (classResult.classes || []) as RacingClass[];
    } catch (classError) {
      setMessage(
        `${classError instanceof Error ? classError.message : "Could not load racing classes."} Team class options may be missing until this is fixed.`
      );
    }
    setClasses(loadedClasses);

    if (teamData) {
      setTeamId(teamData.id);
      setTeamName(teamData.name || "");
      setTeamClub(teamData.club || "");
      setTeamClassId(teamData.class_id || "");
      setLookingForDrivers(teamData.looking_for_drivers === true);
      setPrimaryColour(cleanTeamColour(teamData.primary_colour));
      setSecondaryColour(cleanTeamColour(teamData.secondary_colour));
      setTeamDescription(typeof teamData.description === "string" ? teamData.description : "");
      setTeamSize(Number(teamData.team_size) > 0 ? String(teamData.team_size) : "");

      const { data: requestsData } = await supabase
        .from("team_driver_requests")
        .select("id,team_id,driver_id,round_id,message,status,manager_id")
        .eq("manager_id", user.id);

      setTeamRequests(
        (requestsData || []) as TeamDriverRequest[]
      );
    } else {
      setTeamId(null);
      setTeamClassId((current) => current || loadedClasses[0]?.id || "");
      setTeamRequests([]);
    }

    const { data: shortlistData } = await supabase
      .from("team_shortlist")
      .select("driver_id")
      .eq("manager_id", user.id);

if (shortlistData) {
  setShortlist(
    shortlistData.map((item: { driver_id: string }) => item.driver_id)
  );
}

    setLoading(false);
  }

  useEffect(() => {
    load();
    const params = new URLSearchParams(window.location.search);
    if (params.has("registration")) setTab("registration");
  }, []);

  const driverCards = useMemo(() => {
    return drivers
      .map((driver) => {
        const profile = profiles[driver.profile_id];

        const availabilityEntry = availability.find(
          (item) =>
            item.driver_id === driver.profile_id &&
            item.round_id === roundId
        );

        return {
          ...driver,
          profile,
          status: availabilityEntry?.status || "",
        };
      })
      .filter((driver) => {
        const search = query.toLowerCase().trim();

        const matches =
          search === "" ||
          (driver.profile?.name || "")
            .toLowerCase()
            .includes(search) ||
          (driver.profile?.club || "")
            .toLowerCase()
            .includes(search);

        const isAvailable = [
          "available_to_drive",
          "reserve",
        ].includes(driver.status);

        return (
          isAvailable &&
          matches &&
          (!statusFilter ||
            driver.status === statusFilter)
        );
      });
  }, [
    drivers,
    profiles,
    availability,
    roundId,
    query,
    statusFilter,
  ]);

  const selectedTeamDrivers = useMemo(() => {
    return teamDrivers
      .filter((driver) => driver.round_id === roundId)
      .map((driver) => driver.driver_id);
  }, [teamDrivers, roundId]);

  const pendingRequests = useMemo(() => {
    return teamRequests.filter(
      (request) =>
        request.round_id === roundId &&
        request.status === "pending"
    );
  }, [teamRequests, roundId]);

  function getPendingRequest(driverId: string) {
    return pendingRequests.find(
      (request) => request.driver_id === driverId
    );
  }

  async function saveTeam(e: React.FormEvent) {
    e.preventDefault();

    if (!userId) return;
    if (!teamClassId) { setMessage("Please choose a team class."); return; }

    setSaving(true);
    setMessage("");

    const supabase = createClient();

    let error: any = null;
    let id = teamId;

    if (teamId) {
      const result = await supabase
        .from("teams")
        .update({
          name: teamName,
          club: teamClub || null,
          class_id: teamClassId,
          class_name: classes.find((item) => item.id === teamClassId)?.name || "",
          looking_for_drivers: lookingForDrivers,
        })
        .eq("id", teamId);

      error = result.error;
    } else {
      const result = await supabase
        .from("teams")
        .insert({
          name: teamName,
          club: teamClub || null,
          class_id: teamClassId,
          class_name: classes.find((item) => item.id === teamClassId)?.name || "",
          looking_for_drivers: lookingForDrivers,
          manager_id: userId,
        })
        .select("id")
        .single();

      error = result.error;
      id = result.data?.id || null;
    }

    if (!error && id) {
      setTeamId(id);

      // Colours are saved separately, so team details still save even if
      // the colour update is refused.
      const colourUpdate: Record<string, string | number> = {};
      if (primaryColour) colourUpdate.primary_colour = primaryColour;
      if (secondaryColour) colourUpdate.secondary_colour = secondaryColour;
      colourUpdate.description = teamDescription.trim().slice(0, 300);
      const size = parseInt(teamSize, 10);
      if (size >= 1 && size <= 12) colourUpdate.team_size = size;
      let colourError: any = null;
      if (Object.keys(colourUpdate).length) {
        const colourResult = await supabase.from("teams").update(colourUpdate).eq("id", id);
        colourError = colourResult.error;
      }

      setMessage(
        colourError
          ? `Team details saved, but the colours, description and team size could not be saved (${colourError.message || "permission denied"}).`
          : "Team saved successfully."
      );
    } else {
      setMessage(
        error?.message || "Could not save team."
      );
    }

    setSaving(false);
  }

  async function inviteDriver(driverId: string) {
    if (!teamId || !roundId) return;

    setSaving(true);
    setMessage("");

    const supabase = createClient();

    const { data, error } = await supabase
      .from("team_driver_requests")
      .upsert(
        {
          team_id: teamId,
          driver_id: driverId,
          round_id: roundId,
          message:
            "We would like to invite you to join our team for this championship round.",
          status: "pending",
        },
        {
          onConflict: "team_id,driver_id,round_id",
        }
      )
      .select("id,team_id,driver_id,round_id,message,status")
      .single();

    if (error) {
      setMessage(error.message);
    } else if (data) {
      setTeamRequests((current) => [
        ...current.filter(
          (request) =>
            !(
              request.driver_id === driverId &&
              request.round_id === roundId
            )
        ),
        data as TeamDriverRequest,
      ]);

      setMessage(
        "Team invitation sent. The driver must accept before being added to your team."
      );
    }

    setSaving(false);
  }

  async function cancelInvitation(requestId: string) {
    setSaving(true);
    setMessage("");

    const supabase = createClient();

    const { error } = await supabase
      .from("team_driver_requests")
      .delete()
      .eq("id", requestId);

    if (error) {
      setMessage(error.message);
    } else {
      setTeamRequests((current) =>
        current.filter(
          (request) => request.id !== requestId
        )
      );

      setMessage("Team invitation cancelled.");
    }

    setSaving(false);
  }

  async function removeDriver(driverId: string) {
    if (!teamId || !roundId) return;

    setSaving(true);
    setMessage("");

    const supabase = createClient();

    const { error } = await supabase
      .from("team_drivers")
      .delete()
      .eq("team_id", teamId)
      .eq("driver_id", driverId)
      .eq("round_id", roundId);

    if (error) {
      setMessage(error.message);
    } else {
      setTeamDrivers((current) =>
        current.filter(
          (driver) =>
            !(
              driver.driver_id === driverId &&
              driver.round_id === roundId
            )
        )
      );

      setMessage("Driver removed from the team.");
    }

    setSaving(false);
  }

  async function toggleShortlist(driverId: string) {
    if (!userId) return;

    const supabase = createClient();

    setMessage("");

    if (shortlist.includes(driverId)) {
      const { error } = await supabase
        .from("team_shortlist")
        .delete()
        .eq("manager_id", userId)
        .eq("driver_id", driverId);

      if (error) {
        setMessage(error.message);
        return;
      }

      setShortlist((current) =>
        current.filter((id) => id !== driverId)
      );
    } else {
      const { error } = await supabase
        .from("team_shortlist")
        .upsert(
          {
            manager_id: userId,
            driver_id: driverId,
          },
          {
            onConflict: "manager_id,driver_id",
          }
        );

      if (error) {
        setMessage(error.message);
        return;
      }

      setShortlist((current) => [
        ...current,
        driverId,
      ]);
    }
  }

  const tabs: [Tab, string][] = [
    ["dashboard", "Dashboard"],
    ["find", "Find a Driver"],
    ["team", "My Team"],
    ["registration", "Round Registration"],
    ["bodyshell", "Submit Bodyshell"],
    ["shortlist", "My Shortlist"],
  ];

  if (loading) {
    return (
      <div className="driverLoading" aria-busy="true" aria-label="Loading team area">
        <div className="card champSkeleton champSkeletonShort" />
        <div className="card champSkeleton" />
      </div>
    );
  }

  const RoundSelect = () =>
    rounds.length ? (
      <select
        className="input teamRound"
        value={roundId}
        onChange={(e) => setRoundId(e.target.value)}
      >
        {rounds.map((round) => (
          <option
            key={round.id}
            value={round.id}
          >
            {round.name} — {round.event_date}
          </option>
        ))}
      </select>
    ) : (
      <p className="muted">
        No rounds have been published yet.
      </p>
    );

  const DriverCard = ({ d }: { d: any }) => {
    const isAdded = selectedTeamDrivers.includes(
      d.profile_id
    );

    const pendingRequest = getPendingRequest(
      d.profile_id
    );

    return (
      <div className="card teamDriverCard">
        <div className="driverCardTop">
          <div>
            <h2>
              {d.profile?.name || "Driver"}
            </h2>

            <p className="muted">
              {d.profile?.club ||
                "Independent driver"}
            </p>
          </div>

          <span
            className={`status ${d.status}`}
          >
            {d.status === "reserve"
              ? "Available as a reserve"
              : "Available to drive"}
          </span>
        </div>

        {d.experience && (
          <p>
            <b>Experience:</b> {d.experience}
          </p>
        )}

        {d.classes?.length > 0 && (
          <p>
            <b>Classes:</b>{" "}
            {d.classes.join(", ")}
          </p>
        )}

        <div className="actionRow">
          <Link
            className="btn small"
            href={`/drivers/${d.profile_id}`}
          >
            View profile
          </Link>

          <button
            className="btn secondary small"
            onClick={() =>
              toggleShortlist(d.profile_id)
            }
          >
            {shortlist.includes(d.profile_id)
              ? "Remove shortlist"
              : "Shortlist"}
          </button>

          {teamId && (
            <>
              {isAdded ? (
                <button
                  className="btn small"
                  disabled
                >
                  Added to team
                </button>
              ) : pendingRequest ? (
                <button
                  className="btn secondary small"
                  disabled
                >
                  Invitation pending
                </button>
              ) : (
                <button
                  className="btn small"
                  disabled={saving}
                  onClick={() =>
                    inviteDriver(d.profile_id)
                  }
                >
                  Invite to team
                </button>
              )}
            </>
          )}
        </div>
      </div>
    );
  };

  const teamPageTitles: Record<Tab, string> = {
    dashboard: "Team Dashboard",
    find: "Find a Driver",
    team: "My Team",
    shortlist: "My Shortlist",
    bodyshell: "Submit Bodyshell",
    registration: "Round Registration",
  };

  const teamActions: { id: Tab; title: string; description: string; icon: "users" | "flag" | "clipboard" | "car" | "trophy" }[] = [
    { id: "find", title: "Find a Driver", description: "Search driver profiles and check availability for each championship round.", icon: "users" },
    { id: "team", title: "My Team", description: "Manage your team details, driver line-up and invitations.", icon: "flag" },
    { id: "registration", title: "Round Registration", description: "Register your team and manage entries for championship rounds.", icon: "clipboard" },
    { id: "bodyshell", title: "Submit Bodyshell", description: "Submit your team bodyshell for approval.", icon: "car" },
    { id: "shortlist", title: "My Shortlist", description: "Keep track of drivers you may want to invite to your team.", icon: "trophy" },
  ];

  // Summary figures for the team dashboard, all from data already loaded.
  const todayKey = new Date().toISOString().slice(0, 10);
  const nextRound = rounds.filter((round) => round.event_date >= todayKey).sort((a, b) => a.event_date.localeCompare(b.event_date))[0] || null;
  const nextRoundLineup = nextRound ? teamDrivers.filter((item) => item.round_id === nextRound.id).length : 0;
  const pendingInvites = teamRequests.filter((item) => item.status === "pending").length;
  const teamClassName = classes.find((item) => item.id === teamClassId)?.name || "";
  const livery = teamLivery(primaryColour, secondaryColour, teamName);
  const teamInitials = teamName.trim().split(/\s+/).slice(0, 2).map((word) => word[0]?.toUpperCase() || "").join("") || "T";

  return (
    <div className="driverAreaPage teamsAreaPage">
      <div className="pageHeading">
        <div className="eyebrow">RC ENDURANCE SERIES / TEAM PORTAL</div>
        <h1>{teamPageTitles[tab]}</h1>
        <p className="muted">{tab === "dashboard" ? "Manage your team, find drivers and organise your championship entries." : "Manage your team and championship activity."}</p>
      </div>

      {tab !== "dashboard" && <div className="driverTabs">
        {tabs.map(([id, label]) => (
          <button
            key={id}
            className={`driverTab ${tab === id ? "active" : ""}`}
            onClick={() => {
              setTab(id);
              setMessage("");
            }}
          >
            {label}
          </button>
        ))}
      </div>}

      {message && (
        <div className="notice space">
          {message}
        </div>
      )}

      {tab === "dashboard" && (
        <div className="driverDashboard space">
          {teamId && (
            <section className="teamBanner" aria-label="Your team" style={{ ...livery.band, color: livery.text }}>
              <div className="teamBannerStripes" aria-hidden="true" style={livery.stripes} />
              <span className="teamBannerBadge" aria-hidden="true">{teamInitials}</span>
              <div className="teamBannerCopy">
                <div className="teamBannerName">{teamName || "Your team"}</div>
                <div className="teamBannerMeta" style={{ color: livery.subtext }}>
                  {[teamClassName, teamClub].filter(Boolean).join(" · ") || "Team manager"}
                </div>
              </div>
              <span className={`teamBannerFlag${lookingForDrivers ? " on" : ""}`}>
                {lookingForDrivers ? "Looking for drivers" : "Not recruiting"}
              </span>
            </section>
          )}

          {teamId && (
            <div className="teamStats">
              <button type="button" className="card teamStat" onClick={() => { setTab("team"); setMessage(""); }}>
                <span className="teamStatLabel">{nextRound ? `Line-up · ${nextRound.name}` : "Next round line-up"}</span>
                <strong>{nextRound ? nextRoundLineup : "–"}</strong>
                <span className="muted">{nextRound ? (nextRoundLineup === 1 ? "driver confirmed" : "drivers confirmed") : "No upcoming rounds"}</span>
              </button>
              <button type="button" className="card teamStat" onClick={() => { setTab("team"); setMessage(""); }}>
                <span className="teamStatLabel">Invitations</span>
                <strong className={pendingInvites ? "teamStatAmber" : ""}>{pendingInvites}</strong>
                <span className="muted">awaiting a driver&apos;s reply</span>
              </button>
              <button type="button" className="card teamStat" onClick={() => { setTab("shortlist"); setMessage(""); }}>
                <span className="teamStatLabel">Shortlist</span>
                <strong>{shortlist.length}</strong>
                <span className="muted">{shortlist.length === 1 ? "driver saved" : "drivers saved"}</span>
              </button>
            </div>
          )}

          <section className="driverActionsSection">
            <div className="driverSectionHeading">
              <h2>Your team tools</h2>
              <p className="muted">Choose an area to manage your team and racing activity.</p>
            </div>
            <div className="driverActionGrid">
              {teamActions.map((action) => (
                <button
                  type="button"
                  className="card driverActionCard"
                  key={action.id}
                  onClick={() => { setTab(action.id); setMessage(""); }}
                >
                  <span className="driverActionIcon"><AppIcon name={action.icon} size={22} /></span>
                  <span className="driverActionCopy"><strong>{action.title}</strong><small>{action.description}</small></span>
                  <AppIcon name="chevron-right" size={18} />
                </button>
              ))}
            </div>
          </section>
        </div>
      )}

      {tab === "find" && (
        <div className="space">
          <div className="card grid two">
            <label>
              Championship round
              <RoundSelect />
            </label>

            <label>
              Search drivers

              <input
                className="input"
                value={query}
                onChange={(e) =>
                  setQuery(e.target.value)
                }
                placeholder="Driver name or club"
              />
            </label>

            <label>
              Availability

              <select
                className="input"
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value)
                }
              >
                <option value="">
                  Available to drive or reserve
                </option>

                <option value="available_to_drive">
                  Available to drive
                </option>

                <option value="reserve">
                  Available as a reserve
                </option>
              </select>
            </label>
          </div>

          <p className="muted space">
            {driverCards.length} driver
            {driverCards.length === 1
              ? ""
              : "s"}{" "}
            available for this round.
          </p>

          <div className="grid two space">
            {driverCards.map((driver) => (
              <DriverCard
                key={driver.profile_id}
                d={driver}
              />
            ))}
          </div>

          {!driverCards.length && (
            <div className="card space">
              No available drivers match your search.
            </div>
          )}
        </div>
      )}

      {tab === "team" && (
        <div className="space">
          <form
            className="card"
            onSubmit={saveTeam}
          >
            <h2>
              {teamId
                ? "Team details"
                : "Create your team"}
            </h2>

            <label>
              Team name

              <input
                className="input"
                required
                value={teamName}
                onChange={(e) =>
                  setTeamName(e.target.value)
                }
                placeholder="Team name"
              />
            </label>

            <label>
              Racing class
              <select className="input" required value={teamClassId} onChange={(e) => setTeamClassId(e.target.value)}>
                <option value="">Select a class</option>
                {classes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </label>

            <label>
              Club

              <input
                className="input"
                value={teamClub}
                onChange={(e) =>
                  setTeamClub(e.target.value)
                }
                placeholder="Optional club name"
              />
            </label>

            <label>
              Team description
              <textarea
                className="input textarea"
                maxLength={300}
                rows={3}
                value={teamDescription}
                onChange={(e) => setTeamDescription(e.target.value)}
                placeholder="A line or two for drivers, e.g. who you are and what you're looking for"
              />
              <span className="muted teamFieldHint">{teamDescription.length}/300 · shown on your Find a Team card</span>
            </label>

            <label>
              Team size (drivers per round)
              <input
                className="input teamSizeInput"
                type="number"
                min={1}
                max={12}
                value={teamSize}
                onChange={(e) => setTeamSize(e.target.value)}
                placeholder="e.g. 4"
              />
              <span className="muted teamFieldHint">Used to show how many seats are still open for each round.</span>
            </label>

            <fieldset className="teamColourField">
              <legend>Team colours</legend>
              <p className="muted">Your primary colour fills your team bar across the site and the secondary colour forms its stripes. You can use the same colour for both.</p>

              <div className="teamColourPreview" style={{ ...livery.band, color: livery.text }} aria-hidden="true">
                <div className="teamBannerStripes" style={livery.stripes} />
                <span className="teamBannerBadge">{teamInitials}</span>
                <span className="teamColourPreviewName">{teamName || "Your team"}</span>
              </div>

              {([
                ["Primary colour", primaryColour, setPrimaryColour],
                ["Secondary colour", secondaryColour, setSecondaryColour],
              ] as const).map(([label, value, setValue]) => (
                <div className="teamColourGroup" key={label}>
                  <div className="teamColourLabel">
                    {label}
                    <span className="muted">{value ? teamColourName(value) : "Not chosen"}</span>
                  </div>
                  <div className="teamSwatches" role="radiogroup" aria-label={label}>
                    {TEAM_COLOURS.map((colour) => {
                      const selected = value === colour.hex.toUpperCase();
                      return (
                        <button
                          type="button"
                          key={colour.hex}
                          role="radio"
                          aria-checked={selected}
                          aria-label={colour.name}
                          title={colour.name}
                          className={`teamSwatch${selected ? " selected" : ""}`}
                          style={{ background: colour.hex }}
                          onClick={() => setValue(colour.hex.toUpperCase())}
                        />
                      );
                    })}
                  </div>
                </div>
              ))}
            </fieldset>

            <label className="checkboxLabel space">
              <input
                type="checkbox"
                checked={lookingForDrivers}
                onChange={(e) => setLookingForDrivers(e.target.checked)}
              />
              <span>We're looking for drivers</span>
            </label>
            <p className="muted">When enabled, your team will appear in Find a Team so drivers can contact you.</p>

            <button
              className="btn space"
              disabled={saving || !classes.length || !teamClassId}
            >
              {saving
                ? "Saving..."
                : teamId
                ? "Save changes"
                : "Create team"}
            </button>
          </form>

          {teamId && (
            <>
              <div className="card space">
                <h2>Round lineup</h2>

                <RoundSelect />

                <div className="space">
                  {selectedTeamDrivers.length ===
                  0 ? (
                    <p className="muted">
                      No drivers have been confirmed
                      for this round yet.
                    </p>
                  ) : (
                    selectedTeamDrivers.map(
                      (driverId) => {
                        const driver = drivers.find(
                          (item) =>
                            item.profile_id ===
                            driverId
                        );

                        const profile =
                          profiles[driverId];

                        return (
                          <div
                            className="roundRow"
                            key={driverId}
                          >
                            <div>
                              <b>
                                {profile?.name ||
                                  "Driver"}
                              </b>

                              <br />

                              <span className="muted">
                                {profile?.club ||
                                  "Independent driver"}

                                {driver?.experience
                                  ? ` · ${driver.experience}`
                                  : ""}
                              </span>
                            </div>

                            <button
                              className="btn danger small"
                              disabled={saving}
                              onClick={() =>
                                removeDriver(
                                  driverId
                                )
                              }
                            >
                              Remove
                            </button>
                          </div>
                        );
                      }
                    )
                  )}
                </div>
              </div>

              <div className="card space">
                <h2>Pending invitations</h2>

                <RoundSelect />

                <div className="space">
                  {pendingRequests.length ===
                  0 ? (
                    <p className="muted">
                      You have no pending invitations
                      for this round.
                    </p>
                  ) : (
                    pendingRequests.map(
                      (request) => {
                        const profile =
                          profiles[request.driver_id];

                        return (
                          <div
                            className="roundRow"
                            key={request.id}
                          >
                            <div>
                              <b>
                                {profile?.name ||
                                  "Driver"}
                              </b>

                              <br />

                              <span className="muted">
                                Invitation pending
                              </span>
                            </div>

                            <button
                              className="btn danger small"
                              disabled={saving}
                              onClick={() =>
                                cancelInvitation(
                                  request.id
                                )
                              }
                            >
                              Cancel invitation
                            </button>
                          </div>
                        );
                      }
                    )
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {tab === "registration" && <RegistrationArea />}

      {tab === "bodyshell" && (
        <BodyshellArea />
      )}

      {tab === "shortlist" && (
        <div className="space">
          <div className="card">
            <h2>My Shortlist</h2>

            <p className="muted">
              Save drivers here so you can quickly
              find them again.
            </p>
          </div>

          <div className="grid two space">
            {shortlist.map((driverId) => {
              const driver = drivers.find(
                (item) =>
                  item.profile_id === driverId
              );

              if (!driver) return null;

              const profile = profiles[driverId];

              return (
                <div
                  className="card"
                  key={driverId}
                >
                  <h2>
                    {profile?.name || "Driver"}
                  </h2>

                  <p className="muted">
                    {profile?.club ||
                      "Independent driver"}
                  </p>

                  <div className="actionRow">
                    <Link
                      className="btn small"
                      href={`/drivers/${driverId}`}
                    >
                      View profile
                    </Link>

                    <button
                      className="btn danger small"
                      onClick={() =>
                        toggleShortlist(driverId)
                      }
                    >
                      Remove
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {!shortlist.length && (
            <div className="card space">
              Your shortlist is empty.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
