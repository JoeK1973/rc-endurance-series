import "./globals.css";
import Link from "next/link";
import { Barlow_Condensed, Inter, JetBrains_Mono } from "next/font/google";
import AuthNav from "@/components/AuthNav";
import MessagesNav from "@/components/MessagesNav";
import NavLink from "@/components/NavLink";
import ThemeToggle from "@/components/ThemeToggle";

const displayFont = Barlow_Condensed({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  style: ["normal", "italic"],
  variable: "--font-display",
  display: "swap",
});

const bodyFont = Inter({
  subsets: ["latin"],
  variable: "--font-body",
  display: "swap",
});

const monoFont = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["500", "700"],
  variable: "--font-mono",
  display: "swap",
});

// Dark is the default look. Visitors who have chosen light mode before get it
// applied before the first paint, so the page doesn't flash dark first.
const themeScript = `try{var t=localStorage.getItem("theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t;}catch(e){}`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      data-theme="dark"
      className={`${displayFont.variable} ${bodyFont.variable} ${monoFont.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <div className="siteLayout">
          <header className="siteHeader">
            <div className="brandStripe" aria-hidden="true" />
            <div className="wrap head">
              <Link className="brand brandLogo" href="/">
                <img
                  src="/logo-light.png"
                  alt="RC Endurance Racing"
                  className="logoImage logoLight"
                />

                <img
                  src="/logo-dark.png"
                  alt="RC Endurance Racing"
                  className="logoImage logoDark"
                />
              </Link>

              <div className="navArea">
                <nav className="navs" aria-label="Main navigation">
                  <NavLink href="/">Home</NavLink>
                  <NavLink href="/championship">Championship</NavLink>
                  <AuthNav />
                </nav>

                <div className="navActions">
                  <MessagesNav />
                  <ThemeToggle />
                </div>
              </div>
            </div>
          </header>

          <main className="main">
            {children}
          </main>
        </div>
      </body>
    </html>
  );
}
