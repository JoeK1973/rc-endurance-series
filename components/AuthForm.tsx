"use client";

import { useState } from "react";
import { createClient } from "@/lib/firebase/client";

export default function AuthForm({
  mode,
}: {
  mode: "login" | "register";
}) {
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  async function submit(formData: FormData) {
    setMessage("");
    setLoading(true);

    const supabase = createClient();

    const email = String(formData.get("email") || "")
      .trim()
      .toLowerCase();

    const password = String(formData.get("password") || "");

    if (mode === "login") {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        setMessage(error.message);
        setLoading(false);
        return;
      }

      window.location.href = "/";
      return;
    }

    const name = String(formData.get("name") || "").trim();

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          name,
        },
        emailRedirectTo: `${window.location.origin}/login`,
      },
    });

    if (error) {
      setMessage(error.message);
      setLoading(false);
      return;
    }

    if (!data.user) {
      setMessage("Account creation failed. Please try again.");
      setLoading(false);
      return;
    }

    setMessage(
      data.session
        ? "Registration successful. You are now logged in."
        : "Registration successful. Please check your email and confirm your account."
    );

    setLoading(false);
  }

  async function signInWithGoogle() {
    setMessage("");
    setGoogleLoading(true);

    try {
      const client = createClient();

      const { error } = await client.auth.signInWithGoogle();

      if (error) {
        setMessage(error.message);
        setGoogleLoading(false);
        return;
      }

      window.location.href = "/";
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Google sign-in failed. Please try again."
      );
      setGoogleLoading(false);
    }
  }

  const busy = loading || googleLoading;

  return (
    <form action={submit} className="authForm">
      <button
        className="authGoogle"
        type="button"
        onClick={signInWithGoogle}
        disabled={busy}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
          <path fill="#4285F4" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3z" />
          <path fill="#34A853" d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22z" />
          <path fill="#FBBC05" d="M6.4 14c-.2-.6-.3-1.3-.3-2s.1-1.4.3-2V7.4H3.1a10 10 0 0 0 0 9.2L6.4 14z" />
          <path fill="#EA4335" d="M12 5.9c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.4L6.4 10c.8-2.4 3-4.1 5.6-4.1z" />
        </svg>
        {googleLoading ? "Signing in with Google..." : "Continue with Google"}
      </button>

      <div className="authDivider">
        <span>or with email</span>
      </div>

      {mode === "register" && (
        <label>
          Name
          <input
            className="input"
            name="name"
            required
            disabled={busy}
          />
        </label>
      )}

      <label>
        Email address
        <input
          className="input"
          name="email"
          type="email"
          required
          disabled={busy}
        />
      </label>

      <label>
        Password
        <input
          className="input"
          name="password"
          type="password"
          minLength={6}
          required
          disabled={busy}
        />
      </label>

      <button
        className="btn authSubmit"
        type="submit"
        disabled={busy}
      >
        {loading
          ? mode === "login"
            ? "Logging in..."
            : "Creating account..."
          : mode === "login"
          ? "Log in"
          : "Create account"}
      </button>

      {message && <p className="notice authMessage">{message}</p>}
    </form>
  );
}