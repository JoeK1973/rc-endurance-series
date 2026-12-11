"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { auth } from "@/lib/firebase/client";
import { useAttention } from "@/lib/useAttention";

export default function MessagesNav() {
  const [loggedIn, setLoggedIn] = useState(false);
  const { unread_messages: unreadCount } = useAttention();

  useEffect(() => auth.onAuthStateChanged((user) => setLoggedIn(!!user)), []);

  if (!loggedIn) {
    return null;
  }

  return (
    <Link
      className="messageIconButton"
      href="/messages"
      aria-label={unreadCount > 0 ? `Inbox, ${unreadCount} unread` : "Inbox"}
      title={unreadCount > 0 ? `${unreadCount} unread message${unreadCount === 1 ? "" : "s"}` : "Inbox"}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="M3 7l9 6 9-6" />
      </svg>

      {unreadCount > 0 && (
        <span className="unreadBadge" aria-hidden="true">
          {unreadCount > 99 ? "99+" : unreadCount}
        </span>
      )}
    </Link>
  );
}
