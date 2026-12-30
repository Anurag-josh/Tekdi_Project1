import React, { useState } from "react";
import {
  Inbox,
  CircleCheck,
  AlarmClock,
  Activity,
  Upload,
  ArrowUpRight,
} from "lucide-react";
import { Filters, Wait, human, useData, navigate, replaceParams } from "../ui.jsx";
import { buildHash, query, upload } from "../api/tickets.js";

const FILTER_KEYS = ["q", "category", "priority", "team", "sentiment", "status"];

function pickFilters(params = {}) {
  const out = {};
  for (const key of FILTER_KEYS) {
    if (params[key]) out[key] = params[key];
  }
  return out;
}

function Bars({ title, values, filterKey, filters, variant = "" }) {
  const entries = Object.entries(values).sort((a, b) => b[1] - a[1]);
  const sum = entries.reduce((n, [, v]) => n + v, 0);
  return (
    <article className="panel">
      <h2>{title}</h2>
      {!sum && <p className="muted">No matching tickets.</p>}
      {entries.map(([key, n]) => (
        <a
          className="bar barLink"
          key={key}
          href={buildHash("inbox", { ...filters, [filterKey]: key })}
          title={`View ${human(key)} tickets in Inbox`}
        >
          <div className="between">
            <span>{human(key)}</span>
            <b>{n}</b>
          </div>
          <div className="rail">
            <i
              className={(variant ? variant + " " : "") + key.toLowerCase()}
              style={{ width: (100 * n) / sum + "%" }}
            />
          </div>
        </a>
      ))}
    </article>
  );
}

function Welcome() {
  const [state, set] = useState("");
  const [error, setError] = useState("");
  async function load() {
    set("Loading sample tickets…");
    setError("");
    try {
      const file = await fetch("/example.csv");
      if (!file.ok) throw Error("Sample file unavailable.");
      const job = await upload(await file.blob());
      navigate("import/" + job.id);
    } catch (e) {
      set("");
      setError(e.message);
    }
  }
  return (
    <div className="welcome panel">
      <span className="eyebrow">Getting started</span>
      <h2>See how the desk handles a ticket</h2>
      <p>
        Load eight fictional examples to explore workload and routing, or start
        with one of your own.
      </p>
      <div className="actions">
        <button
          type="button"
          className="primary"
          onClick={load}
          disabled={state.startsWith("Loading")}
        >
          <Upload size={17} aria-hidden="true" />
          Load sample tickets
        </button>
        <button
          type="button"
          className="secondary"
          onClick={() => navigate("new")}
        >
          Create a ticket
        </button>
      </div>
      {state && <p role="status">{state}</p>}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

export default function Dashboard({ catalog, params }) {
  const filters = pickFilters(params);
  const setFilters = (next) => replaceParams("overview", next);
  const { data: d, error, reload } = useData("/analytics?" + query(filters));
  if (!d) return <Wait error={error} reload={reload} />;
  if (!d.total && !Object.values(filters).some(Boolean)) return <Welcome />;

  const openPct = d.total ? (100 * (d.status.open || 0)) / d.total : 0;
  const progPct = d.total ? (100 * (d.status.in_progress || 0)) / d.total : 0;
  const resPct = d.total ? (100 * d.resolved) / d.total : 0;
  const resolvedRate = d.total ? Math.round((100 * d.resolved) / d.total) : 0;

  return (
    <>
      <Filters catalog={catalog} values={filters} set={setFilters} />

      <section className="heroBento" aria-label="Ticket summary">
        <a
          className="panel heroCard"
          href={buildHash("inbox", filters)}
        >
          <div className="between">
            <span>Total tickets</span>
            <Inbox size={20} className="heroIcon" aria-hidden="true" />
          </div>
          <div className="between items-end">
            <strong>{d.total}</strong>
            <ArrowUpRight size={18} className="heroIcon" aria-hidden="true" />
          </div>
          <div>
            <div className="heroSplitBar" aria-hidden="true">
              {openPct > 0 && (
                <i className="segOpen" style={{ width: openPct + "%" }} />
              )}
              {progPct > 0 && (
                <i className="segProg" style={{ width: progPct + "%" }} />
              )}
              {resPct > 0 && (
                <i className="segRes" style={{ width: resPct + "%" }} />
              )}
            </div>
            <small className="mt-2">
              {d.status.open || 0} open · {d.status.in_progress || 0} in progress ·{" "}
              {d.resolved} resolved
            </small>
          </div>
        </a>

        <article className="panel kpiCard kpiUnresolved">
          <div className="between kpiTop">
            <span>Unresolved queue</span>
            <AlarmClock size={19} aria-hidden="true" />
          </div>
          <strong>{d.unresolved}</strong>
          <div className="statSub">
            {Boolean(d.status.open) && (
              <a
                className="statChip"
                href={buildHash("inbox", { ...filters, status: "open" })}
              >
                {d.status.open} open
              </a>
            )}
            {Boolean(d.status.in_progress) && (
              <a
                className="statChip"
                href={buildHash("inbox", { ...filters, status: "in_progress" })}
              >
                {d.status.in_progress} in progress
              </a>
            )}
            {!d.unresolved && <small>Queue cleared</small>}
          </div>
        </article>

        <a
          className="panel kpiCard kpiResolved"
          href={buildHash("inbox", { ...filters, status: "resolved" })}
        >
          <div className="between kpiTop">
            <span>Resolved</span>
            <CircleCheck size={19} aria-hidden="true" />
          </div>
          <div className="between items-end">
            <strong>{d.resolved}</strong>
            <ArrowUpRight size={16} className="statArrow" aria-hidden="true" />
          </div>
          <small>{resolvedRate}% resolution rate</small>
        </a>

        <a
          className="panel kpiCard kpiCritical"
          href={buildHash("inbox", { ...filters, priority: "Critical" })}
        >
          <div className="between kpiTop">
            <span>Critical priority</span>
            <Activity size={19} aria-hidden="true" />
          </div>
          <div className="between items-end">
            <strong>{d.priority.Critical || 0}</strong>
            <ArrowUpRight size={16} className="statArrow" aria-hidden="true" />
          </div>
          <small>Requires manual escalation</small>
        </a>
      </section>

      <div className="bentoGrid">
        <div className="bentoCol">
          <Bars
            title="Business priority"
            values={d.priority}
            filterKey="priority"
            filters={filters}
          />
          <Bars
            title="Ticket status"
            values={d.status}
            filterKey="status"
            filters={filters}
          />
        </div>

        <div className="bentoCol">
          <Bars
            title="Assigned teams"
            values={d.team}
            filterKey="team"
            filters={filters}
            variant="teal"
          />
          <Bars
            title="Customer sentiment"
            values={d.sentiment}
            filterKey="sentiment"
            filters={filters}
          />
        </div>

        <div className="bentoCol">
          <Bars
            title="Ticket categories"
            values={d.category}
            filterKey="category"
            filters={filters}
          />
          <article className="panel">
            <h2>Frequent issues</h2>
            <small>Grouped by reference case, subject or issue text.</small>
            {!d.frequent.length && <p className="muted">No matching issues.</p>}
            {d.frequent.map(([name, n], idx) => (
              <a
                className="issueLink"
                key={name}
                href={buildHash("inbox", { ...filters, q: name.slice(0, 160) })}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className="issueRank">{idx + 1}</span>
                  <span className="truncate">{name}</span>
                </span>
                <b className="shrink-0 text-sm">
                  {n > 1 ? "Recurring · " : ""}
                  {n}
                </b>
              </a>
            ))}
          </article>
        </div>
      </div>
    </>
  );
}
