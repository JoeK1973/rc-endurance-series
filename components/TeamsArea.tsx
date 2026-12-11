"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createClient, auth } from "@/lib/firebase/client";
import BodyshellArea from "@/components/BodyshellArea";
import RegistrationArea from "@/components/RegistrationArea";
import AppIcon from "@/components/AppIcon";
import CarSilhouette from "@/components/CarSilhouette";
import { gradientFor, initialsOf } from "@/lib/identity";
import { getSelectedTeamId, setSelectedTeamId } from "@/lib/selectedTeam";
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
  team_id?: string;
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
  const [myTeams, setMyTeams] = useState<{ id: string; name: string; primary?: string | null; secondary?: string | null }[]>([]);
  const [transferOpen, setTransferOpen] = useState(false);
  const [transferUsers, setTransferUsers] = useState<{ id: string; name?: string | null; email?: string | null }[]>([]);
  const [transferSearch, setTransferSearch] = useState("");
  const [transferTo, setTransferTo] = useState("");
  const [transferring, setTransferring] = useState(false);
  const [liveryApproved, setLiveryApproved] = useState(false);
  const [liveryImage, setLiveryImage] = useState("");
  // Entry status per round id, from the team's intents and registrations.
  const [entryStatus, setEntryStatus] = useState<Record<string, "registered" | "intent">>({});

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
      { data: managedTeamsData },
      { data: roundsData },
      { data: driversData },
      { data: profilesData },
      { data: availabilityData },
      { data: teamDriversData },
    ] = await Promise.all([
      supabase
        .from("teams")
        .select("id,name,club,class_id,class_name,looking_for_drivers,primary_colour,secondary_colour,description,team_size,livery_status,approved_livery_thumbnail_url,approved_livery_url")
        .eq("manager_id", user.id),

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
        .select("driver_id,round_id,team_id"),

    ]);

    // A manager can run up to two teams; work on the one they picked last.
    const managedTeams = ((managedTeamsData || []) as any[]).sort((a, b) => String(a.name || "").localeCompare(String(b.name || "")));
    setMyTeams(managedTeams.map((team) => ({ id: team.id, name: team.name || "Team", primary: team.primary_colour, secondary: team.secondary_colour })));
    const preferredTeamId = getSelectedTeamId();
    const teamData: any = managedTeams.find((team) => team.id === preferredTeamId) || managedTeams[0] || null;

    const loadedRounds = (roundsData || []) as Round[];

    const profileMap: Record<string, Profile> = {};

    ((profilesData || []) as Profile[]).forEach((profile) => {
      profileMap[profile.id] = profile;
    });

    setProfiles(profileMap);
    setRounds(loadedRounds);
    const todayKey = new Date().toISOString().slice(0, 10);
    setRoundId((current) => current || (loadedRounds.find((round) => round.event_date >= todayKey) || loadedRounds[0])?.id || "");

    setDrivers((driversData || []) as Driver[]);
    setAvailability((availabilityData || []) as Availability[]);
    // Only this team's line-ups (the query returns every team's).
    setTeamDrivers(
      ((teamDriversData || []) as TeamDriver[]).filter(
        (item) => !!teamData && item.team_id === teamData.id
      )
    );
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
      setLiveryApproved(teamData.livery_status === "approved");
      setLiveryImage(teamData.approved_livery_thumbnail_url || teamData.approved_livery_url || "");

      const { data: requestsData } = await supabase
        .from("team_driver_requests")
        .select("id,team_id,driver_id,round_id,message,status,manager_id")
        .eq("manager_id", user.id);

      setTeamRequests(
        ((requestsData || []) as TeamDriverRequest[]).filter((item) => item.team_id === teamData.id)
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

  useEffect(() => {
    if (!teamId) return;
    let active = true;
    async function loadEntries() {
      try {
        await auth.authStateReady();
        const user = auth.currentUser;
        if (!user) return;
        const token = await user.getIdToken();
        const headers = { Authorization: `Bearer ${token}` };
        const [intentResponse, registrationResponse] = await Promise.all([
          fetch(`/api/round-intents?teamId=${encodeURIComponent(teamId || "")}`, { headers, cache: "no-store" }),
          fetch(`/api/registrations/mine?teamId=${encodeURIComponent(teamId || "")}`, { headers, cache: "no-store" }),
        ]);
        const intentData = intentResponse.ok ? await intentResponse.json() : { intents: [] };
        const registrationData = registrationResponse.ok ? await registrationResponse.json() : { registrations: [] };
        const next: Record<string, "registered" | "intent"> = {};
        for (const intent of intentData.intents || []) {
          if (intent.round_id && intent.status !== "cancelled") next[intent.round_id] = "intent";
        }
        for (const registration of registrationData.registrations || []) {
          if (!registration.round_id) continue;
          if (registration.status === "registered") next[registration.round_id] = "registered";
          else if (["waiting_list", "payment_offer", "payment_pending"].includes(registration.status) && !next[registration.round_id]) {
            next[registration.round_id] = "intent";
          }
        }
        if (active) setEntryStatus(next);
      } catch {
        // The entry strip is informational; leave it as "not entered".
      }
    }
    void loadEntries();
    return () => { active = false; };
  }, [teamId]);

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

  function switchTeam(nextTeamId: string) {
    if (nextTeamId === teamId) return;
    setSelectedTeamId(nextTeamId);
    setMessage("");
    setTransferOpen(false);
    setTransferTo("");
    void load();
  }

  async function loadTransferUsers() {
    if (transferUsers.length) return;
    const { data } = await createClient().from("profiles").select("id,name,email");
    setTransferUsers(
      ((data || []) as { id: string; name?: string | null; email?: string | null }[])
        .filter((person) => person.id !== userId)
        .sort((a, b) => (a.name || a.email || "").localeCompare(b.name || b.email || ""))
    );
  }

  async function transferManagement() {
    if (!teamId || !transferTo) return;
    const person = transferUsers.find((item) => item.id === transferTo);
    setTransferring(true);
    setMessage("");
    try {
      await auth.authStateReady();
      const user = auth.currentUser;
      if (!user) throw new Error("Please sign in again and retry.");
      const token = await user.getIdToken();
      const response = await fetch("/api/teams/transfer", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ teamId, newManagerId: transferTo }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not transfer the team.");
      setMessage(`${teamName || "The team"} is now managed by ${person?.name || person?.email || "the new manager"}.`);
      setTransferOpen(false);
      // You no longer manage this team, so reload the Teams Area.
      window.setTimeout(() => { window.location.href = "/teams"; }, 1500);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not transfer the team.");
    } finally {
      setTransferring(false);
    }
  }

  const transferCandidates = transferUsers.filter((person) => {
    const query = transferSearch.trim().toLowerCase();
    return !query || `${person.name || ""} ${person.email || ""}`.toLowerCase().includes(query);
  });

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
  const pendingInvites = teamRequests.filter((item) => item.status === "pending").length;
  const sizeNumber = parseInt(teamSize, 10) || 0;
  const selectedRound = rounds.find((round) => round.id === roundId) || null;
  const seasonOfRound = (round: Round & { series_year?: number }) => String(round.series_year || round.event_date.slice(0, 4));
  const season = nextRound ? seasonOfRound(nextRound) : rounds.length ? seasonOfRound(rounds[rounds.length - 1]) : "";
  const seasonRounds = rounds.filter((round) => seasonOfRound(round) === season);
  const roundLabel = (round: Round) => {
    const number = rounds.filter((item) => seasonOfRound(item) === seasonOfRound(round)).findIndex((item) => item.id === round.id) + 1;
    return `R${number || "?"}`;
  };
  const dayMonth = (value: string) => {
    const date = new Date(`${value}T12:00:00`);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  };
  const nameOf = (driverId: string) => profiles[driverId]?.name || "Driver";
  const lineupPending = pendingRequests;
  const openSeats = sizeNumber > 0 ? Math.max(0, sizeNumber - selectedTeamDrivers.length - lineupPending.length) : 0;
  const teamClassName = classes.find((item) => item.id === teamClassId)?.name || "";
  const livery = teamLivery(primaryColour, secondaryColour, teamName);
  const teamInitials = teamName.trim().split(/\s+/).slice(0, 2).map((word) => word[0]?.toUpperCase() || "").join("") || "T";

  return (
    <div className="driverAreaPage teamsAreaPage">
      {tab === "dashboard" ? (
        <div className="driverHello">
          <div>
            <div className="eyebrow">TEAMS AREA</div>
            <h1>Team dashboard</h1>
          </div>
          <div className="tdHeadActions">
            <button type="button" className="btn secondary" onClick={() => { setTab("team"); setMessage(""); }}>Edit team</button>
            <button type="button" className="btn" onClick={() => { setTab("find"); setMessage(""); }}><AppIcon name="users" size={17} />Find a driver</button>
          </div>
        </div>
      ) : (
        <div className="pageHeading">
          <div className="eyebrow">RC ENDURANCE SERIES / TEAM PORTAL</div>
          <h1>{teamPageTitles[tab]}</h1>
          <p className="muted">Manage your team and championship activity.</p>
        </div>
      )}

      {myTeams.length > 1 && (() => {
        const current = myTeams.find((team) => team.id === teamId) || myTeams[0];
        const colours = teamLivery(current.primary, current.secondary, current.name);
        return (
          <label className="teamSwitcher">
            <span className="teamSwitcherLabel">Managing</span>
            <span className="teamSwitchBadge" style={{ ...colours.band, color: colours.text }} aria-hidden="true">
              {initialsOf(current.name, "T")}
            </span>
            <span className="teamSwitchSelectWrap">
              <select
                className="teamSwitchSelect"
                aria-label="Choose which team to manage"
                value={current.id}
                disabled={loading}
                onChange={(e) => switchTeam(e.target.value)}
              >
                {myTeams.map((team) => (
                  <option key={team.id} value={team.id}>{team.name}</option>
                ))}
              </select>
              <AppIcon name="chevron-down" size={16} />
            </span>
          </label>
        );
      })()}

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
          {!teamId ? (
            <div className="card champEmpty">
              <span className="champEmptyIcon"><AppIcon name="users" size={26} /></span>
              <div><h2>No team yet</h2><p className="muted">Your team will appear here once its application has been approved.</p></div>
            </div>
          ) : (
            <>
              {seasonRounds.length > 0 && (
                <section className="card tdEntry" aria-label="Entry status">
                  <div className="tdEntryHead">
                    <h2>{season} entry status</h2>
                    <div className="tdLegend">
                      <span><i className="registered" />Registered</span>
                      <span><i className="intent" />Intent sent</span>
                      <span><i />Not entered</span>
                    </div>
                  </div>
                  <div className="tdEntryGrid">
                    {seasonRounds.map((round) => {
                      const state = entryStatus[round.id] || "none";
                      return (
                        <button type="button" className={`tdEntryCell ${state}`} key={round.id} onClick={() => { setTab("registration"); setMessage(""); }} title={round.name}>
                          <span className="tdEntryTop"><strong>{roundLabel(round)}</strong><i /></span>
                          <span className="tdEntryDate">{dayMonth(round.event_date)}</span>
                          <span className="tdEntryState">{state === "registered" ? "Registered" : state === "intent" ? "Intent sent" : "Not entered"}</span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              <div className="tdSummaryRow">
                <button type="button" className="card tdStat" onClick={() => { setTab("team"); setMessage(""); }}>
                  <span className="tdStatIcon green"><AppIcon name="check-circle" size={20} /></span>
                  <span className="tdStatCopy">
                    <strong>{nextRound ? teamDrivers.filter((item) => item.round_id === nextRound.id).length : 0}{sizeNumber > 0 && <small> / {sizeNumber}</small>}</strong>
                    <span>Drivers confirmed{nextRound ? ` · ${roundLabel(nextRound)}` : ""}</span>
                  </span>
                </button>
                <button type="button" className="card tdStat" onClick={() => { setTab("team"); setMessage(""); }}>
                  <span className="tdStatIcon amber"><AppIcon name="clock" size={20} /></span>
                  <span className="tdStatCopy">
                    <strong className={pendingInvites ? "amber" : ""}>{pendingInvites}</strong>
                    <span>Awaiting reply</span>
                  </span>
                </button>
                <button type="button" className="card tdStat" onClick={() => { setTab("shortlist"); setMessage(""); }}>
                  <span className="tdStatIcon blue"><AppIcon name="trophy" size={20} /></span>
                  <span className="tdStatCopy">
                    <strong>{shortlist.length}</strong>
                    <span>Drivers saved to shortlist</span>
                  </span>
                </button>
                <button type="button" className="card tdBodyshell" onClick={() => { setTab("bodyshell"); setMessage(""); }}>
                  <span className="tdLiveryCar">
                    <CarSilhouette className={teamClassName} width={128} />
                  </span>
                  <span className="tdBodyshellCopy">
                    <span className="tdKicker">Bodyshell</span>
                    <strong>{liveryApproved ? "Livery approved" : "Not approved yet"}</strong>
                    <span className="muted">{liveryApproved ? `Approved for the ${season || "current"} season.` : "Submit your bodyshell for approval."}</span>
                  </span>
                  <span className={`tdTick${liveryApproved ? " ok" : ""}`} aria-hidden="true">
                    <AppIcon name={liveryApproved ? "check-circle" : "chevron-right"} size={18} />
                  </span>
                </button>
              </div>

              <div className="tdPanels">
                <section className="card tdLineup" aria-label="Round line-up">
                  <div className="tdLineupHead">
                    <div>
                      {selectedRound && <div className="homeKicker homeKickerRed">{roundLabel(selectedRound)} · {selectedRound.name}</div>}
                      <h2>Round line-up</h2>
                    </div>
                    <label className="tdRoundPick">Round<RoundSelect /></label>
                  </div>
                  {selectedTeamDrivers.length === 0 && lineupPending.length === 0 && (
                    <p className="muted">No drivers confirmed or invited for this round yet.</p>
                  )}
                  {selectedTeamDrivers.map((driverId) => (
                    <div className="tdPerson" key={driverId}>
                      <span className="tdAvatar" style={gradientFor(nameOf(driverId))}>{initialsOf(nameOf(driverId), "D")}</span>
                      <span className="tdPersonCopy">
                        <b>{nameOf(driverId)}{driverId === userId && <em> Manager</em>}</b>
                        <span className="muted">{profiles[driverId]?.club || "Independent"}</span>
                      </span>
                      <span className="tdPill ok">Confirmed</span>
                    </div>
                  ))}
                  {lineupPending.map((request) => (
                    <div className="tdPerson" key={request.id}>
                      <span className="tdAvatar" style={gradientFor(nameOf(request.driver_id))}>{initialsOf(nameOf(request.driver_id), "D")}</span>
                      <span className="tdPersonCopy">
                        <b>{nameOf(request.driver_id)}</b>
                        <span className="muted">Invitation sent</span>
                      </span>
                      <span className="tdPill wait">Pending</span>
                    </div>
                  ))}
                  {(openSeats > 0 || sizeNumber === 0) && (
                    <button type="button" className="tdFillSeat" onClick={() => { setTab("find"); setMessage(""); }}>
                      <AppIcon name="users" size={18} />
                      {sizeNumber > 0
                        ? `${openSeats} ${openSeats === 1 ? "seat" : "seats"} open — invite a driver`
                        : "Invite a driver"}
                    </button>
                  )}
                </section>

                <section className="card tdShortlist" aria-label="Shortlist">
                  <div className="tdLineupHead">
                    <h2>Shortlist</h2>
                    <span className="tdCount">{shortlist.length} {shortlist.length === 1 ? "driver" : "drivers"}</span>
                  </div>
                  {shortlist.length === 0 ? (
                    <p className="muted">Save drivers from Find a driver to keep track of them here.</p>
                  ) : (
                    shortlist.slice(0, 4).map((driverId) => {
                      const driver = drivers.find((item) => item.profile_id === driverId);
                      const status = selectedRound ? availability.find((item) => item.driver_id === driverId && item.round_id === selectedRound.id)?.status : undefined;
                      const statusText = status === "available_to_drive" ? "available" : status === "reserve" ? "reserve" : status === "unavailable" ? "not available" : status === "have_team" ? "has a team" : "";
                      const rawClasses: unknown = driver?.classes;
                      const classes = Array.isArray(rawClasses) ? rawClasses.join(", ") : typeof rawClasses === "string" ? rawClasses : "";
                      const inTeam = selectedTeamDrivers.includes(driverId);
                      const invited = lineupPending.some((request) => request.driver_id === driverId);
                      return (
                        <div className="tdPerson small" key={driverId}>
                          <span className="tdAvatar" style={gradientFor(nameOf(driverId))}>{initialsOf(nameOf(driverId), "D")}</span>
                          <span className="tdPersonCopy">
                            <b>{nameOf(driverId)}</b>
                            <span className="muted">
                              {[classes, statusText && selectedRound ? `${statusText} ${roundLabel(selectedRound)}` : ""].filter(Boolean).join(" · ") || "Driver"}
                            </span>
                          </span>
                          {inTeam ? (
                            <span className="tdPill ok">In line-up</span>
                          ) : invited ? (
                            <span className="tdPill wait">Invited</span>
                          ) : (
                            <button type="button" className="btn small homeBtnBlue" disabled={saving || !roundId} onClick={() => void inviteDriver(driverId)}>Invite</button>
                          )}
                        </div>
                      );
                    })
                  )}
                  {shortlist.length > 4 && (
                    <button type="button" className="homeTextLink driverLinkButton" onClick={() => { setTab("shortlist"); setMessage(""); }}>
                      See all {shortlist.length} <AppIcon name="chevron-right" size={15} />
                    </button>
                  )}
                </section>
              </div>
            </>
          )}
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
          {!teamId ? (
            <div className="card champEmpty">
              <span className="champEmptyIcon"><AppIcon name="clipboard" size={26} /></span>
              <div>
                <h2>You don&apos;t manage a team yet</h2>
                <p className="muted">New teams are created when a series admin approves a team application.</p>
              </div>
              <div className="champEmptyActions">
                <Link className="btn" href="/register-team">Apply to register a team</Link>
              </div>
            </div>
          ) : (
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
          )}

          {teamId && (
            <div className="card transferCard">
              <div className="transferHead">
                <div>
                  <h2>Transfer management</h2>
                  <p className="muted">Hand this team over to another registered user. They become the team manager and you lose access to manage it.</p>
                </div>
                {!transferOpen && (
                  <button type="button" className="btn secondary" onClick={() => { setTransferOpen(true); void loadTransferUsers(); }}>
                    Transfer management
                  </button>
                )}
              </div>

              {transferOpen && (
                <div className="transferBody">
                  <label>
                    Find the new manager
                    <input
                      className="input"
                      value={transferSearch}
                      onChange={(e) => { setTransferSearch(e.target.value); setTransferTo(""); }}
                      placeholder="Search by name or email"
                    />
                  </label>
                  <div className="transferList" role="listbox" aria-label="Users">
                    {transferCandidates.length === 0 ? (
                      <p className="muted">{transferUsers.length ? "No matching users." : "Loading users..."}</p>
                    ) : (
                      transferCandidates.slice(0, 8).map((person) => (
                        <button
                          type="button"
                          role="option"
                          aria-selected={transferTo === person.id}
                          key={person.id}
                          className={`transferOption${transferTo === person.id ? " selected" : ""}`}
                          onClick={() => setTransferTo(person.id)}
                        >
                          <span className="tdAvatar" style={gradientFor(person.name || person.email)}>{initialsOf(person.name || person.email, "?")}</span>
                          <span className="tdPersonCopy">
                            <b>{person.name || "Unnamed user"}</b>
                            <span className="muted">{person.email || ""}</span>
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                  <div className="transferActions">
                    <button type="button" className="btn danger" disabled={!transferTo || transferring} onClick={() => void transferManagement()}>
                      {transferring ? "Transferring..." : transferTo ? `Transfer to ${transferUsers.find((u) => u.id === transferTo)?.name || "this user"}` : "Choose a user"}
                    </button>
                    <button type="button" className="btn secondary" disabled={transferring} onClick={() => { setTransferOpen(false); setTransferTo(""); setTransferSearch(""); }}>
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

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

      {tab === "registration" && <RegistrationArea key={teamId || "none"} teamId={teamId} />}

      {tab === "bodyshell" && (
        <BodyshellArea key={teamId || "none"} teamId={teamId} />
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
