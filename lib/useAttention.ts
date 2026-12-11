"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { auth } from "@/lib/firebase/client";

// Shared "what needs my attention" counts behind the red dots: unread
// messages for the header inbox, and admin to-dos for the admin area. One
// request serves every component on the page; it refreshes when the page
// changes, when the tab regains focus, and every 30 seconds.

export type Attention = {
  unread_messages: number;
  admin: null | { team_applications: number; bodyshells: number; bodyshell_team_ids: string[]; total: number };
};

const EMPTY: Attention = { unread_messages: 0, admin: null };
let current: Attention = EMPTY;
let inFlight: Promise<void> | null = null;
let lastFetch = 0;
const listeners = new Set<(value: Attention) => void>();

async function fetchAttention() {
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) {
    current = EMPTY;
  } else {
    try {
      const token = await user.getIdToken();
      const response = await fetch("/api/me/attention", { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
      if (response.ok) current = (await response.json()) as Attention;
    } catch {
      // Keep the last known counts; the dots are a convenience.
    }
  }
  lastFetch = Date.now();
  listeners.forEach((listener) => listener(current));
}

/** Re-check now, e.g. after reading messages or approving something. */
export function refreshAttention(force = true) {
  if (inFlight) return inFlight;
  if (!force && Date.now() - lastFetch < 5_000) return Promise.resolve();
  inFlight = fetchAttention().finally(() => { inFlight = null; });
  return inFlight;
}

export function useAttention() {
  const [value, setValue] = useState<Attention>(current);
  const pathname = usePathname();

  useEffect(() => {
    listeners.add(setValue);
    const unsubscribe = auth.onAuthStateChanged(() => { void refreshAttention(); });
    const onFocus = () => { void refreshAttention(false); };
    window.addEventListener("focus", onFocus);
    const timer = window.setInterval(() => { void refreshAttention(false); }, 30_000);
    return () => {
      listeners.delete(setValue);
      unsubscribe();
      window.removeEventListener("focus", onFocus);
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => { void refreshAttention(false); }, [pathname]);

  return value;
}

/** Number of admin to-dos behind a given admin page, for its red dot. */
export function adminCountFor(attention: Attention, href: string) {
  if (!attention.admin) return 0;
  if (href === "/admin/team-applications") return attention.admin.team_applications;
  if (href === "/admin/bodyshells") return attention.admin.bodyshells;
  if (href === "/admin") return attention.admin.total;
  return 0;
}
