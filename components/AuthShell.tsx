import Link from "next/link";

type AuthShellProps = {
  mode: "login" | "register";
  children: React.ReactNode;
};

/** Split-screen frame for the log in and register pages. */
export default function AuthShell({ mode, children }: AuthShellProps) {
  const isLogin = mode === "login";

  return (
    <div className="authShell">
      <section className="authVisual" aria-hidden="true">
        <div className="authVisualGlow" />
        <div className="authVisualStripes" />
        <svg viewBox="0 0 400 260" className="authTrack">
          <path className="homeTrackDash" d="M40 190 C 20 120, 70 50, 150 50 L 290 40 C 360 36, 390 90, 370 140 C 355 180, 300 180, 270 210 C 245 235, 190 240, 140 232 L 80 222 C 58 218, 46 208, 40 190 Z" />
          <path className="homeTrackLap" d="M150 50 L 290 40 C 360 36, 390 90, 370 140" />
          <circle cx="370" cy="140" r="6" className="homeTrackCar" />
        </svg>
        <img className="authLogo" src="/logo-dark.png" alt="" />
        <div className="authVisualCopy">
          <div className="authVisualTitle">
            Your seat<br />is <span className="homeAccent">waiting.</span>
          </div>
          <p>One account for drivers, team managers and race control.</p>
        </div>
      </section>

      <section className="authPanel">
        <nav className="authSwitch" aria-label="Account">
          <Link className={isLogin ? "active" : ""} href="/login" aria-current={isLogin ? "page" : undefined}>Log in</Link>
          <Link className={!isLogin ? "active" : ""} href="/register" aria-current={!isLogin ? "page" : undefined}>Register</Link>
        </nav>
        <div>
          <h1 className="authTitle">{isLogin ? "Welcome back" : "Create your account"}</h1>
          <p className="muted authLead">
            {isLogin
              ? "Log in to manage your driver profile, team or messages."
              : "Join as a driver. You can register a team later."}
          </p>
        </div>
        {children}
        <p className="muted authFoot">
          {isLogin ? (
            <>New to the series? <Link href="/register">Create an account</Link></>
          ) : (
            <>Already registered? <Link href="/login">Log in</Link></>
          )}
        </p>
      </section>
    </div>
  );
}
