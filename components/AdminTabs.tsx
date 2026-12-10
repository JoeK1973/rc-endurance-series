"use client";

import AppIcon from "@/components/AppIcon";

export const adminGroups = [
  {
    id: "championship",
    label: "Championship",
    icon: "calendar" as const,
    items: [
      { href: "/admin/rounds", label: "Rounds" },
      { href: "/admin/classes", label: "Classes" },
      { href: "/admin/results", label: "Results" },
      { href: "/admin/regulations", label: "Regulations" },
    ],
  },
  {
    id: "people",
    label: "People & Teams",
    icon: "users" as const,
    items: [
      { href: "/admin/drivers", label: "Drivers" },
      { href: "/admin/teams", label: "Teams" },
      { href: "/admin/team-applications", label: "Team Applications" },
      { href: "/admin/bodyshells", label: "Bodyshell Approvals" },
    ],
  },
  {
    id: "operations",
    label: "Operations",
    icon: "clipboard" as const,
    items: [
      { href: "/admin/registrations", label: "Registrations" },
    ],
  },
  {
    id: "system",
    label: "System",
    icon: "settings" as const,
    items: [
      { href: "/admin/admins", label: "Administrators" },
      { href: "/admin/settings", label: "Settings" },
    ],
  },
];

/**
 * Admin pages used to show grouped tabs here. Navigation now lives in the
 * race-control sidebar (components/AdminShell.tsx), so this renders nothing;
 * pages can keep including it.
 */
export default function AdminTabs() {
  return null;
}
