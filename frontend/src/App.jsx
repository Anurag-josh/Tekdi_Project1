import React, { useState, useEffect } from "react";
import {
  LayoutDashboard,
  Inbox,
  FileUp,
  BookOpen,
  Tags,
  Presentation,
  CodeXml,
  Plus,
  ShieldCheck,
} from "lucide-react";

function SignalLogo() {
  return (
    <svg
      width="36"
      height="36"
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id="signalDeskGrad"
          x1="0"
          y1="0"
          x2="36"
          y2="36"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#4F46E5" />
          <stop offset="100%" stopColor="#0D9488" />
        </linearGradient>
      </defs>
      <rect width="36" height="36" rx="10" fill="url(#signalDeskGrad)" />
      <path
        d="M7 18.5h4.2l2.6-6.5 4.1 12 3.1-7.5 2.3 2H29"
        stroke="#FFFFFF"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="29" cy="18.5" r="2.2" fill="#5EEAD4" />
    </svg>
  );
}
import { base } from "./api/client.js";
import { parseHash } from "./api/tickets.js";
import { navigate, useData } from "./ui.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Tickets from "./pages/Tickets.jsx";
import TicketDetails from "./pages/TicketDetails.jsx";
import TicketForm from "./components/tickets/TicketForm.jsx";
import { Categories, Library, Import } from "./pages/Tools.jsx";
import Review from "./pages/Review.jsx";

const links = [
  ["overview", "Overview", LayoutDashboard],
  ["inbox", "Inbox", Inbox],
  ["import", "Import CSV", FileUp],
  ["history", "Reference cases", BookOpen],
  ["categories", "Categories", Tags],
  ["review", "Walkthrough", Presentation],
];

const subtitles = {
  overview: "Live triage telemetry, team routing and workload distribution.",
  inbox: "Search, filter and inspect individual support submissions.",
  import: "Batch-ingest UTF-8 CSV files with duplicate detection.",
  history: "Browse historical cases used as retrieval evidence.",
  categories: "Define phrase rules that route future tickets automatically.",
  review: "Interactive architecture, ML pipeline and evaluation walkthrough.",
  new: "Submit a single support report for immediate offline triage.",
  ticket: "Inspect AI classification, retrieved evidence and record outcome.",
};

export default function App() {
  const [hash, change] = useState(location.hash);
  const { route, id, params } = parseHash(hash);
  const pages = {
    overview: Dashboard,
    inbox: Tickets,
    import: Import,
    ticket: TicketDetails,
    categories: Categories,
    history: Library,
    review: Review,
  };
  const key = pages[route] || route === "new" ? route : "overview";
  const pageKey = key + (id ? "/" + id : "");

  useEffect(() => {
    let lastPageKey = pageKey;
    function onRoute() {
      const nextHash = location.hash;
      const parsed = parseHash(nextHash);
      const nextKey =
        pages[parsed.route] || parsed.route === "new"
          ? parsed.route
          : "overview";
      const nextPageKey = nextKey + (parsed.id ? "/" + parsed.id : "");
      change(nextHash);
      if (nextPageKey !== lastPageKey) {
        lastPageKey = nextPageKey;
        window.scrollTo(0, 0);
      }
    }
    window.addEventListener("hashchange", onRoute);
    return () => window.removeEventListener("hashchange", onRoute);
  }, []);

  const { data: catalog, reload, error } = useData("/categories");
  const props = { catalog, reload, id, params };
  const Screen = pages[key];
  const title =
    key === "new"
      ? "New ticket"
      : key === "ticket"
        ? "Ticket details"
        : links.find((x) => x[0] === key)?.[1];

  useEffect(() => {
    document.title = `${title} · SignalDesk`;
  }, [title]);

  return (
    <div className="appShell">
      <div className="topChrome">
        <div className="topbar">
          <a href="#overview" className="brand">
            <span className="brandMark">
              <SignalLogo />
            </span>
            <span>SignalDesk</span>
            <span className="brandTag">Local Triage</span>
          </a>
          <div className="topbarActions">
            <a
              className="chromeLink"
              href={base + "/docs"}
              target="_blank"
              rel="noreferrer"
            >
              <CodeXml size={16} aria-hidden="true" />
              API docs
            </a>
            {key !== "new" && (
              <a className="chromePrimary" href="#new">
                <Plus size={16} aria-hidden="true" />
                New ticket
              </a>
            )}
          </div>
        </div>
        <div className="subnavWrap">
          <nav className="subnav" aria-label="Primary">
            {links.map(([slug, label, Icon]) => {
              const active =
                slug === key || (slug === "inbox" && key === "ticket");
              return (
                <a
                  key={slug}
                  className={active ? "active" : ""}
                  aria-current={active ? "page" : undefined}
                  href={"#" + slug}
                >
                  <Icon size={17} aria-hidden="true" />
                  {label}
                </a>
              );
            })}
          </nav>
        </div>
      </div>

      <main>
        <header className="pageHead">
          <div>
            <span className="eyebrow">Ticket intelligence</span>
            <h1>{title}</h1>
            <small>{subtitles[key]}</small>
          </div>
          {key === "new" && (
            <a className="secondary" href="#inbox">
              View inbox
            </a>
          )}
        </header>

        {error && (
          <p role="alert" className="mb-4">
            {error}{" "}
            <button type="button" onClick={reload}>
              Reconnect
            </button>
          </p>
        )}

        {key === "new" ? (
          <div className="newGrid">
            <aside className="stack">
              <article className="panel stack">
                <div className="between">
                  <h2>Submission checklist</h2>
                  <ShieldCheck size={19} className="text-teal-600" aria-hidden="true" />
                </div>
                <p>
                  Describe the action that failed and its business impact. Mention
                  who is affected, relevant times and troubleshooting already tried.
                </p>
                <div className="notice">
                  Never enter credentials, payment details or private customer
                  records.
                </div>
                <small>
                  The desk records submission time automatically. Suggestions are
                  for human review.
                </small>
              </article>
            </aside>
            <article className="panel">
              <TicketForm onSaved={(t) => navigate("ticket/" + t.id)} />
            </article>
          </div>
        ) : (
          <Screen key={pageKey} {...props} />
        )}
      </main>

      <footer className="appFooter">
        <div className="appFooterInner">
          <span>SignalDesk · Local workspace · Fictional data only</span>
          <a href={base + "/docs"} target="_blank" rel="noreferrer">
            OpenAPI Documentation
          </a>
        </div>
      </footer>
    </div>
  );
}
