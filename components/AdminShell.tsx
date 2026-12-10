"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import AppIcon from "@/components/AppIcon";
import { adminGroups } from "@/components/AdminTabs";

/**
 * Race-control frame for admin pages: a sidebar with every admin section,
 * grouped as on the dashboard. The dashboard itself (/admin) is shown
 * without it.
 */
export default function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/admin";
  if (pathname === "/admin") return <>{children}</>;

  return (
    <div className="adminShell">
      <aside className="adminSidebar" aria-label="Admin sections">
        <div className="adminSidebarBadge">
          <AppIcon name="shield" size={18} />
          <span>Race control</span>
        </div>
        <nav>
          <Link className="adminSideLink" href="/admin">
            <AppIcon name="home" size={16} />Overview
          </Link>
          {adminGroups.map((group) => (
            <div className="adminSideGroup" key={group.id}>
              <div className="adminSideHeading">{group.label}</div>
              {group.items.map((item) => {
                const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`adminSideLink${active ? " active" : ""}`}
                    aria-current={active ? "page" : undefined}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
      </aside>
      <div className="adminContent">{children}</div>
    </div>
  );
}
