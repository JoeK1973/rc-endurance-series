"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/firebase/client";
import AppIcon from "@/components/AppIcon";
import Link from "next/link";

type Tab =
  | "dashboard"
  | "profile"
  | "availability"
  | "invitations"
  | "requests";

type Round = {
  id: string;
  name: string;
  event_date: string;
  venue: string | null;
};

type Availability = {
  round_id: string;
  status: string;
};

type Invitation = {
  id: string;
  team_id: string;
  driver_id: string;
  round_id: string;
  message: string | null;
  status: "pending" | "accepted" | "declined";
  created_at: string;
};

const statuses = [
  ["have_team", "Have a team"],
  ["available_to_drive", "Available to drive"],
  ["reserve", "Available as a reserve"],
  ["unavailable", "Not available"],
] as const;

export default function DriverArea() {
  const [tab, setTab] = useState<Tab>("dashboard");
  const [loading, setLoading] = useState(true);
const [saving, setSaving] = useState(false);
const [linkingGoogle, setLinkingGoogle] = useState(false);
const [notice, setNotice] = useState("");

  const [userId, setUserId] = useState<string | null>(null);

  const [profile, setProfile] = useState({
    name: "",
    club: "",
  });

  const [driver, setDriver] = useState({
    classes: "",
    experience: "",
    endurance_experience: "",
    bio: "",
  });

  const [rounds, setRounds] = useState<Round[]>([]);

  const [availability, setAvailability] = useState<
    Availability[]
  >([]);

  const [conversations, setConversations] = useState<any[]>(
    []
  );

  const [invitations, setInvitations] = useState<
    Invitation[]
  >([]);

  const [teams, setTeams] = useState<
    Record<string, string>
  >({});

  async function load() {
    setLoading(true);
    setNotice("");

    const s = createClient();

    const {
      data: { user },
    } = await s.auth.getUser();

    if (!user) {
      window.location.href = "/login";
      return;
    }

    setUserId(user.id);

    const [
      { data: p },
      { data: d },
      { data: r },
      { data: a },
      { data: c },
      { data: invitationData },
    ] = await Promise.all([
      s.from("profiles")
        .select("name,club")
        .eq("id", user.id)
        .maybeSingle(),

      s.from("drivers")
        .select(
          "classes,experience,endurance_experience,bio"
        )
        .eq("profile_id", user.id)
        .maybeSingle(),

      s.from("rounds")
        .select("*")
        .order("event_date"),

      s.from("driver_availability")
        .select("round_id,status")
        .eq("driver_id", user.id),

      s.from("conversations")
        .select(
          "id,round_id,created_at,teams(name),rounds(name)"
        )
        .eq("driver_id", user.id)
        .order("created_at", {
          ascending: false,
        }),

      s.from("team_driver_requests")
        .select(
          "id,team_id,driver_id,round_id,message,status,created_at"
        )
        .eq("driver_id", user.id)
        .eq("status", "pending")
        .order("created_at", {
          ascending: false,
        }),
    ]);

    if (p) {
      setProfile({
        name: p.name || "",
        club: p.club || "",
      });
} else {
  setProfile({
    name: user.user_metadata?.name || "",
    club: "",
  });
}

    if (d) {
      setDriver({
        classes: (d.classes || []).join(", "),
        experience: d.experience || "",
        endurance_experience:
          d.endurance_experience || "",
        bio: d.bio || "",
      });
    }

    const loadedRounds = (r || []) as Round[];
    const loadedInvitations =
      (invitationData || []) as Invitation[];

    setRounds(loadedRounds);
    setAvailability(a || []);
    setConversations(c || []);
    setInvitations(loadedInvitations);

    /*
      Load the team names separately.

      This avoids relying on Supabase embedding relationships
      and prevents the multiple relationship errors you had
      previously with profiles/drivers.
    */
    const teamIds = [
      ...new Set(
        loadedInvitations.map(
          (invitation) => invitation.team_id
        )
      ),
    ];

    if (teamIds.length > 0) {
      const { data: teamData } = await s
        .from("teams")
        .select("id,name")
        .in("id", teamIds);

      const teamMap: Record<string, string> = {};

(teamData || []).forEach((team: { id: string; name?: string }) => {
  teamMap[team.id] = team.name || "Team";
});

      setTeams(teamMap);
    } else {
      setTeams({});
    }

    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function saveProfile(
    e: React.FormEvent
  ) {
    e.preventDefault();

    if (!userId) return;

    setSaving(true);
    setNotice("");

    const s = createClient();

    const classes = driver.classes
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean);

    const { error: pError } = await s
      .from("profiles")
      .upsert(
        {
          id: userId,
          name: profile.name,
          club: profile.club,
        },
        {
          onConflict: "id",
        }
      );

if (pError) {
    setNotice(`PROFILE SAVE ERROR: ${pError.message}`);
    setSaving(false);
    return;
}

    const { error: dError } = await s
      .from("drivers")
      .upsert(
        {
          profile_id: userId,
          classes,
          experience:
            driver.experience || null,
          endurance_experience:
            driver.endurance_experience || null,
          bio: driver.bio || null,
        },
        {
          onConflict: "profile_id",
        }
      );

    setSaving(false);

setNotice(
    dError
        ? `DRIVER SAVE ERROR: ${dError.message}`
        : "Driver profile saved successfully."
);
  }

  async function linkGoogleAccount() {
    setLinkingGoogle(true);
    setNotice("");

    try {
      const s = createClient();

      const { error } = await s.auth.linkGoogleAccount();

      if (error) {
        setNotice(`Could not connect Google: ${error.message}`);
        return;
      }

      setNotice(
        "Google account connected successfully. You can now use Google to sign in to this account."
      );
    } catch (error) {
      setNotice(
        error instanceof Error
          ? `Could not connect Google: ${error.message}`
          : "Could not connect Google account."
      );
    } finally {
      setLinkingGoogle(false);
    }
  }

  async function setStatus(
    roundId: string,
    status: string
  ) {
    if (!userId) return;

    setSaving(true);
    setNotice("");

    const s = createClient();

    const { error } = await s
      .from("driver_availability")
      .upsert(
        {
          driver_id: userId,
          round_id: roundId,
          status,
        },
        {
          onConflict: "driver_id,round_id",
        }
      );

    setSaving(false);

    if (error) {
      setNotice(
        `Could not save availability: ${error.message}`
      );
      return;
    }

    setAvailability((prev) => {
      const rest = prev.filter(
        (x) => x.round_id !== roundId
      );

      return [
        ...rest,
        {
          round_id: roundId,
          status,
        },
      ];
    });

    setNotice("Availability updated.");
  }

  async function acceptInvitation(
    invitation: Invitation
  ) {
    if (!userId) return;

    setSaving(true);
    setNotice("");

    const s = createClient();

    /*
      First update the invitation.
    */
    const { error: invitationError } = await s
      .from("team_driver_requests")
      .update({
        status: "accepted",
        responded_at: new Date().toISOString(),
      })
      .eq("id", invitation.id)
      .eq("driver_id", userId)
      .eq("status", "pending");

    if (invitationError) {
      setSaving(false);
      setNotice(invitationError.message);
      return;
    }

    /*
      Only after acceptance do we add the driver
      to the team.
    */
    const { error: teamError } = await s
      .from("team_drivers")
      .upsert(
        {
          team_id: invitation.team_id,
          driver_id: userId,
          round_id: invitation.round_id,
        },
        {
          onConflict:
            "team_id,driver_id,round_id",
        }
      );

    if (teamError) {
      setSaving(false);
      setNotice(
        `Invitation accepted, but you could not be added to the team: ${teamError.message}`
      );
      return;
    }

    /*
      Automatically change availability to
      "Have a team".
    */
    const { error: availabilityError } = await s
      .from("driver_availability")
      .upsert(
        {
          driver_id: userId,
          round_id: invitation.round_id,
          status: "have_team",
        },
        {
          onConflict: "driver_id,round_id",
        }
      );

    setSaving(false);

    if (availabilityError) {
      setNotice(
        `You joined the team, but your availability could not be updated: ${availabilityError.message}`
      );
      return;
    }

    setInvitations((current) =>
      current.filter(
        (item) => item.id !== invitation.id
      )
    );

    setAvailability((current) => {
      const rest = current.filter(
        (item) =>
          item.round_id !== invitation.round_id
      );

      return [
        ...rest,
        {
          round_id: invitation.round_id,
          status: "have_team",
        },
      ];
    });

    setNotice(
      "Invitation accepted. You have been added to the team for this round."
    );
  }

  async function declineInvitation(
    invitation: Invitation
  ) {
    if (!userId) return;

    setSaving(true);
    setNotice("");

    const s = createClient();

    const { error } = await s
      .from("team_driver_requests")
      .update({
        status: "declined",
        responded_at: new Date().toISOString(),
      })
      .eq("id", invitation.id)
      .eq("driver_id", userId)
      .eq("status", "pending");

    setSaving(false);

    if (error) {
      setNotice(error.message);
      return;
    }

    setInvitations((current) =>
      current.filter(
        (item) => item.id !== invitation.id
      )
    );

    setNotice("Team invitation declined.");
  }



  const upcoming = useMemo(
    () =>
      rounds.filter(
        (r) =>
          new Date(
            r.event_date + "T23:59:59"
          ) >= new Date()
      ),
    [rounds]
  );

  if (loading) {
    return (
      <div className="driverLoading" aria-busy="true" aria-label="Loading your driver area">
        <div className="card champSkeleton champSkeletonShort" />
        <div className="card champSkeleton" />
      </div>
    );
  }

  const TabButton = ({
    id,
    label,
  }: {
    id: Tab;
    label: string;
  }) => (
    <button
      className={`driverTab ${
        tab === id ? "active" : ""
      }`}
      onClick={() => {
        setTab(id);
        setNotice("");
      }}
    >
      {label}

      {id === "invitations" &&
        invitations.length > 0 && (
          <span className="tabBadge">
            {invitations.length}
          </span>
        )}
    </button>
  );

  const driverActions: { id: Tab; title: string; description: string; icon: "user" | "calendar" | "inbox" | "users"; count?: number }[] = [
    { id: "profile", title: "My Profile", description: "Update your racing details and driver information.", icon: "user" },
    { id: "availability", title: "My Availability", description: "Tell teams which championship rounds you can race.", icon: "calendar" },
    { id: "invitations", title: "Team Invitations", description: "Review invitations to join teams for upcoming rounds.", icon: "inbox", count: invitations.length },
    { id: "requests", title: "Contact Requests", description: "Continue conversations with interested teams.", icon: "users", count: conversations.length },
  ];

  const firstName = (profile.name || "").trim().split(/\s+/)[0] || "";
  const nextRound = upcoming[0] || null;
  const nextRoundStatus = nextRound ? availability.find((x) => x.round_id === nextRound.id)?.status || "none" : "none";
  const statusText = (value: string) => statuses.find((x) => x[0] === value)?.[1] || "Not set";
  const shortDate = (value: string) => {
    const date = new Date(`${value}T12:00:00`);
    return Number.isNaN(date.getTime())
      ? { month: "", day: value, long: value }
      : {
          month: date.toLocaleDateString("en-GB", { month: "short" }).toUpperCase(),
          day: String(date.getDate()),
          long: date.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "long" }),
        };
  };

  return (
    <div className="driverAreaPage">
      <div className="pageHeading">
        <div className="eyebrow">RC ENDURANCE SERIES / DRIVER PORTAL</div>
        <h1>{tab === "dashboard" ? (firstName ? `Hello, ${firstName}` : "Driver Dashboard") : ({ profile: "My Profile", availability: "My Availability", invitations: "Team Invitations", requests: "Contact Requests" } as Record<string, string>)[tab]}</h1>
        <p className="muted">{tab === "dashboard" ? "Your racing profile, championship availability and team activity in one place." : "Manage your driver account and championship activity."}</p>
      </div>

      {tab !== "dashboard" && <div className="driverTabs">
        <TabButton
          id="dashboard"
          label="Dashboard"
        />

        <TabButton
          id="profile"
          label="My Profile"
        />

        <TabButton
          id="availability"
          label="My Availability"
        />

        <TabButton
          id="invitations"
          label="Team Invitations"
        />

        <TabButton
          id="requests"
          label="Contact Requests"
        />
      </div>}

      {notice && (
        <div className="notice space">
          {notice}
        </div>
      )}

      {tab === "dashboard" && (
        <div className="driverDashboard space">
          {invitations.length > 0 && (
            <div className="driverInviteBanner">
              <span className="driverInviteIcon"><AppIcon name="inbox" size={22} /></span>
              <div className="driverInviteCopy">
                <div className="eyebrow">Team invitation{invitations.length === 1 ? "" : "s"}</div>
                <strong>
                  You have {invitations.length} invitation{invitations.length === 1 ? "" : "s"} waiting for a reply
                </strong>
              </div>
              <button type="button" className="btn homeBtnBlue" onClick={() => { setTab("invitations"); setNotice(""); }}>
                Review
              </button>
            </div>
          )}

          {nextRound && (
            <section className="driverNextRound" aria-label="Next round">
              <div className="champDate" aria-hidden="true">
                <span>{shortDate(nextRound.event_date).month}</span>
                <strong>{shortDate(nextRound.event_date).day}</strong>
              </div>
              <div className="driverNextRoundCopy">
                <div className="homeKicker homeKickerRed">Next round</div>
                <div className="homeNextRoundName">{nextRound.name}</div>
                <div className="muted">
                  {shortDate(nextRound.event_date).long}
                  {nextRound.venue ? ` · ${nextRound.venue}` : ""}
                </div>
              </div>
              <div className="driverNextRoundStatus">
                <span className="muted">Your status</span>
                <span className={`status ${nextRoundStatus}`}>{statusText(nextRoundStatus)}</span>
                <button type="button" className="btn secondary small" onClick={() => { setTab("availability"); setNotice(""); }}>
                  Update availability
                </button>
              </div>
            </section>
          )}

          <section className="driverActionsSection">
            <div className="driverSectionHeading"><h2>Your driver tools</h2><p className="muted">Choose an area to manage your racing activity.</p></div>
            <div className="driverActionGrid">
              {driverActions.map((action) => (
                <button type="button" className="card driverActionCard" key={action.id} onClick={() => { setTab(action.id); setNotice(""); }}>
                  <span className="driverActionIcon"><AppIcon name={action.icon} size={22} /></span>
                  <span className="driverActionCopy"><strong>{action.title}</strong><small>{action.description}</small></span>
                  {typeof action.count === "number" && action.count > 0 && <span className="driverActionCount">{action.count}</span>}
                  <AppIcon name="chevron-right" size={18} />
                </button>
              ))}
              <Link href="/find-a-team" className="card driverActionCard" style={{ textDecoration: "none", color: "inherit" }}>
                <span className="driverActionIcon"><AppIcon name="users" size={22} /></span>
                <span className="driverActionCopy"><strong style={{ textDecoration: "none" }}>Find a Team</strong><small style={{ textDecoration: "none" }}>Contact teams who are looking for drivers.</small></span>
                <AppIcon name="chevron-right" size={18} />
              </Link>
            </div>
          </section>

          <div className="card space driverUpcoming">
            <div className="driverUpcomingHead">
              <h2>Upcoming rounds</h2>
              <button type="button" className="homeTextLink driverLinkButton" onClick={() => { setTab("availability"); setNotice(""); }}>
                Set availability <AppIcon name="chevron-right" size={15} />
              </button>
            </div>

            {!upcoming.length ? (
              <p className="muted">
                No upcoming rounds have been added
                yet.
              </p>
            ) : (
              upcoming.slice(0, 5).map((r) => {
                const a = availability.find(
                  (x) => x.round_id === r.id
                );
                const d = shortDate(r.event_date);

                return (
                  <div className="driverRoundRow" key={r.id}>
                    <div className="champDate driverRoundDate" aria-hidden="true">
                      <span>{d.month}</span>
                      <strong>{d.day}</strong>
                    </div>
                    <div className="driverRoundCopy">
                      <b>{r.name}</b>
                      <span className="muted">
                        {d.long}
                        {r.venue ? ` · ${r.venue}` : ""}
                      </span>
                    </div>
                    <span className={`status ${a?.status || "none"}`}>
                      {statusText(a?.status || "none")}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {tab === "profile" && (
        <div className="space">
          <form
            className="card space"
            onSubmit={saveProfile}
          >
            <h2>My Driver Profile</h2>

            <p className="muted">
              This information is shown to team
              managers when they view your driver
              profile.
            </p>

            <label>
              Display name

              <input
                className="input"
                required
                value={profile.name}
                onChange={(e) =>
                  setProfile({
                    ...profile,
                    name: e.target.value,
                  })
                }
              />
            </label>

            <label>
              Club

              <input
                className="input"
                value={profile.club}
                onChange={(e) =>
                  setProfile({
                    ...profile,
                    club: e.target.value,
                  })
                }
                placeholder="Your RC club"
              />
            </label>

            <label>
              Classes

              <input
                className="input"
                value={driver.classes}
                onChange={(e) =>
                  setDriver({
                    ...driver,
                    classes: e.target.value,
                  })
                }
                placeholder="e.g. Touring Car, GT12"
              />
            </label>

            <label>
              Racing experience

              <select
                className="input"
                value={driver.experience}
                onChange={(e) =>
                  setDriver({
                    ...driver,
                    experience: e.target.value,
                  })
                }
              >
                <option value="">
                  Select experience
                </option>

                <option>Beginner</option>
                <option>Intermediate</option>
                <option>Experienced</option>
                <option>Expert</option>
              </select>
            </label>

            <label>
              Endurance experience

              <textarea
                className="input textarea"
                value={driver.endurance_experience}
                onChange={(e) =>
                  setDriver({
                    ...driver,
                    endurance_experience:
                      e.target.value,
                  })
                }
                placeholder="Previous endurance races, roles or experience"
              />
            </label>

            <label>
              About me

              <textarea
                className="input textarea"
                value={driver.bio}
                onChange={(e) =>
                  setDriver({
                    ...driver,
                    bio: e.target.value,
                  })
                }
                placeholder="Tell teams about yourself, your strengths and what you are looking for."
              />
            </label>

            <button
              className="btn space"
              disabled={saving}
            >
              {saving
                ? "Saving..."
                : "Save profile"}
            </button>
          </form>

          <div className="card space">
            <h2>Sign-in methods</h2>

            <p className="muted">
              Your account currently uses email and password.
              You can connect a Google account so you can use
              Google to sign in to this same account.
            </p>

            <button
              type="button"
              className="btn"
              onClick={linkGoogleAccount}
              disabled={linkingGoogle || saving}
            >
              {linkingGoogle
                ? "Connecting Google..."
                : "Connect Google account"}
            </button>
          </div>
        </div>
      )}

      {tab === "availability" && (
        <div className="card space">
          <h2>
            Manage your racing availability
          </h2>

          <p className="muted">
            Choose your status for each
            championship round. Team managers can
            find drivers who are available to drive
            or available as a reserve.
          </p>

          {!rounds.length ? (
            <p className="muted">
              No rounds have been added yet.
            </p>
          ) : (
            rounds.map((r) => {
              const current =
                availability.find(
                  (x) => x.round_id === r.id
                )?.status || "";

              return (
                <div
                  className="availabilityRow"
                  key={r.id}
                >
                  <div>
                    <b>{r.name}</b>

                    <br />

                    <span className="muted">
                      {r.event_date}
                      {r.venue
                        ? ` · ${r.venue}`
                        : ""}
                    </span>
                  </div>

                  <select
                    className={`input availabilitySelect availability-${
                      current || "none"
                    }`}
                    value={current}
                    disabled={saving}
                    onChange={(e) =>
                      setStatus(
                        r.id,
                        e.target.value
                      )
                    }
                  >
                    <option value="">
                      Not set
                    </option>

                    {statuses.map(
                      ([value, label]) => (
                        <option
                          key={value}
                          value={value}
                        >
                          {label}
                        </option>
                      )
                    )}
                  </select>
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === "invitations" && (
        <div className="space">
          <div className="card">
            <h2>Team Invitations</h2>

            <p className="muted">
              Team managers can invite you to join
              their team for a championship round.
              You must accept an invitation before
              you are added to the team.
            </p>
          </div>

          {!invitations.length ? (
            <div className="card space">
              <p className="muted">
                You have no pending team invitations.
              </p>
            </div>
          ) : (
            invitations.map((invitation) => {
              const round = rounds.find(
                (r) =>
                  r.id === invitation.round_id
              );

              return (
                <div
                  className="card space"
                  key={invitation.id}
                >
                  <h2>
                    {teams[invitation.team_id] ||
                      "Team"}
                  </h2>

                  <p>
                    <b>Round:</b>{" "}
                    {round?.name ||
                      "Championship round"}
                  </p>

                  {round && (
                    <p className="muted">
                      {round.event_date}
                      {round.venue
                        ? ` · ${round.venue}`
                        : ""}
                    </p>
                  )}

                  {invitation.message && (
                    <div className="invitationMessage">
                      {invitation.message}
                    </div>
                  )}

                  <div className="actionRow space">
                    <button
                      className="btn"
                      disabled={saving}
                      onClick={() =>
                        acceptInvitation(
                          invitation
                        )
                      }
                    >
                      Accept invitation
                    </button>

                    <button
                      className="btn danger"
                      disabled={saving}
                      onClick={() =>
                        declineInvitation(
                          invitation
                        )
                      }
                    >
                      Decline
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === "requests" && (
        <div className="card space">
          <h2>Contact Requests</h2>

          <p className="muted">
            Team managers who contact you through
            the app will appear here.
          </p>

          {!conversations.length ? (
            <p className="muted">
              You have no team conversations yet.
            </p>
          ) : (
            conversations.map((c) => {
              const team = Array.isArray(c.teams)
                ? c.teams[0]
                : c.teams;

              const round = Array.isArray(
                c.rounds
              )
                ? c.rounds[0]
                : c.rounds;

              return (
                <div
                  className="roundRow"
                  key={c.id}
                >
                  <div>
                    <b>
                      {team?.name || "Team"}
                    </b>

                    <br />

                    <span className="muted">
                      {round?.name ||
                        "Championship round"}{" "}
                      ·{" "}
                      {new Date(
                        c.created_at
                      ).toLocaleDateString()}
                    </span>
                  </div>

                  <a
                    className="btn small"
                    href="/messages"
                  >
                    Open message
                  </a>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
