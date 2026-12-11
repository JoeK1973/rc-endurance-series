"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/firebase/client";
import NavLink from "@/components/NavLink";
import { useAttention } from "@/lib/useAttention";

type UserState = {
  email: string;
  role: string;
} | null;

export default function AuthNav() {
  const [state, setState] = useState<UserState>(null);
  const [loading, setLoading] = useState(true);
  const attention = useAttention();
  const adminTotal = attention.admin?.total || 0;

  useEffect(() => {
    const supabase = createClient();

    async function load() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setState(null);
        setLoading(false);
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single();

      setState({
        email: user.email || "Account",
        role: profile?.role || "driver",
      });

      setLoading(false);
    }

    load();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      load();
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  if (loading) {
    return null;
  }

  if (!state) {
    return (
      <>
        <NavLink href="/login">
          Log in
        </NavLink>

        <Link className="btn navRegister" href="/register">
          Register
        </Link>
      </>
    );
  }

  const isTeamManager =
    state.role === "team_manager" ||
    state.role === "admin" ||
    state.role === "superuser";

  const isAdmin =
    state.role === "admin" ||
    state.role === "superuser";

  return (
    <>
      <NavLink href="/driver-area">
        Driver Area
      </NavLink>

      {isTeamManager && (
        <NavLink href="/teams">
          Teams Area
        </NavLink>
      )}

      {isAdmin && (
        <NavLink
          href="/admin"
          dot={adminTotal > 0}
          dotLabel={`${adminTotal} admin item${adminTotal === 1 ? "" : "s"} waiting`}
        >
          Admin Area
        </NavLink>
      )}

      <button
        className="linkButton"
        onClick={async () => {
          await createClient().auth.signOut();
          window.location.href = "/";
        }}
      >
        Logout
      </button>
    </>
  );
}
