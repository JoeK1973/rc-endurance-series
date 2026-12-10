"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type NavLinkProps = {
  href: string;
  children: React.ReactNode;
};

/**
 * Header navigation link that highlights itself when the current page is
 * the link's page or one of its sub-pages (e.g. /championship/results
 * keeps "Championship" active). The home link only matches "/" exactly.
 */
export default function NavLink({ href, children }: NavLinkProps) {
  const pathname = usePathname() || "/";
  const active =
    href === "/"
      ? pathname === "/"
      : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <Link
      className={`nav${active ? " active" : ""}`}
      href={href}
      aria-current={active ? "page" : undefined}
    >
      {children}
    </Link>
  );
}
