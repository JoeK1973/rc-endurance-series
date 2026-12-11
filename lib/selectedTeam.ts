// Remembers which team a manager with more than one team is working on,
// so the Teams Area opens on the same team next time.

const KEY = "rc-selected-team";

export function getSelectedTeamId(): string {
  try {
    return window.localStorage.getItem(KEY) || "";
  } catch {
    return "";
  }
}

export function setSelectedTeamId(teamId: string) {
  try {
    window.localStorage.setItem(KEY, teamId);
  } catch {
    // Storage can be unavailable (private mode); the switch still works for this visit.
  }
}
