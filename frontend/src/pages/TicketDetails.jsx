import React, { useEffect, useId, useRef, useState } from "react";
import { ArrowLeft, Check, Copy, Sparkles, X } from "lucide-react";
import { Wait, Pill, pct, human, useData } from "../ui.jsx";
import { send } from "../api/tickets.js";

const MAX_RESOLUTION = 2500;

function initials(name = "") {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join("") || "?"
  );
}

export default function TicketDetails({ id }) {
  const path = "/tickets/" + id;
  const { data: t, error, reload } = useData(path);
  const [msg, setMsg] = useState("");
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState("open");
  const [resolution, setResolution] = useState("");
  const resolutionRef = useRef(null);
  const formId = useId();

  useEffect(() => {
    if (!t) return;
    setStatus(t.status);
    setResolution(t.resolution || "");
  }, [t?.id, t?.status, t?.resolution]);

  if (!t) return <Wait error={error} reload={reload} />;
  const a = t.analysis;
  const willClearResolution = Boolean(t.resolution) && status !== "resolved";

  async function change(url, body, method = "PATCH") {
    setSaving(true);
    setMsg("");
    try {
      await send(path + url, body, method);
      reload();
      setMsg("Saved");
    } catch (err) {
      setMsg(err.message);
    } finally {
      setSaving(false);
    }
  }

  function update(e) {
    e.preventDefault();
    if (status === "resolved" && !resolution.trim()) {
      resolutionRef.current?.focus();
      setMsg("Document the actual resolution first.");
      return;
    }
    change("", {
      status,
      resolution: status === "resolved" ? resolution.trim() : "",
    });
  }

  function useSuggestion(text) {
    setStatus("resolved");
    setResolution(text.slice(0, MAX_RESOLUTION));
    setMsg("Copied suggestion into draft. Verify and save to resolve.");
    setTimeout(() => resolutionRef.current?.focus(), 0);
  }

  return (
    <>
      <div className="ticketBanner">
        <div className="flex flex-wrap items-center gap-3">
          <a className="secondary" href="#inbox">
            <ArrowLeft size={15} aria-hidden="true" />
            Inbox
          </a>
          <div>
            <small className="font-mono">{t.id}</small>
            <small>{new Date(t.submitted_at).toLocaleString()}</small>
          </div>
        </div>
        <div className="actions">
          <Pill text={t.priority} />
          <Pill text={t.status} />
        </div>
      </div>

      <div className="workbench">
        <div className="stack">
          <article className="panel">
            <span className="eyebrow">Customer report</span>
            <h2 className="subject">{t.title}</h2>
            <p className="whitespace-pre-wrap">{t.description}</p>
            <div className="contactCard">
              <span className="avatarBadge" aria-hidden="true">
                {initials(t.customer_name)}
              </span>
              <div>
                <div className="font-semibold text-sm">{t.customer_name}</div>
                <small>{t.customer_email}</small>
              </div>
            </div>
          </article>

          <article className="panel analysis">
            <div className="between">
              <div className="flex items-center gap-2">
                <Sparkles size={18} className="text-teal-600" aria-hidden="true" />
                <h2>AI triage &amp; routing</h2>
              </div>
              <Pill text={t.priority} />
            </div>
            {!a ? (
              <div className="mt-4">
                <button
                  type="button"
                  className="secondary"
                  disabled={saving}
                  onClick={() => change("/analyze", {}, "POST")}
                >
                  Analyse older ticket
                </button>
              </div>
            ) : (
              <>
                <p className="excerpt">{a.summary}</p>
                <dl className="metricTiles">
                  <div className="metricTile">
                    <dt>Category</dt>
                    <dd>{a.category}</dd>
                  </div>
                  <div className="metricTile">
                    <dt>Primary team</dt>
                    <dd>{a.team}</dd>
                  </div>
                  <div className="metricTile">
                    <dt>Priority</dt>
                    <dd>{a.priority}</dd>
                  </div>
                  <div className="metricTile">
                    <dt>Sentiment</dt>
                    <dd>
                      {a.sentiment}
                      {a.mixed ? " · Mixed" : ""}
                    </dd>
                  </div>
                  {!!a.secondary_teams.length && (
                    <div className="metricTile col-span-full">
                      <dt>Also consider</dt>
                      <dd>{a.secondary_teams.join(", ")}</dd>
                    </div>
                  )}
                </dl>
                <p>{a.priority_reason}</p>
                <details>
                  <summary>How this was decided</summary>
                  <p>{a.category_reason}</p>
                  <p>
                    Text model · {a.model_category} ({pct(a.model_probability)}{" "}
                    estimated probability)
                  </p>
                  <p>Tone score · {a.tone_score} on a −1 to +1 scale</p>
                  <small>
                    {a.version} · Classification rules may override the model.
                  </small>
                </details>
              </>
            )}
          </article>

          {a && (
            <article className="panel">
              <h2>
                Similar tickets <small>({a.matches.length})</small>
              </h2>
              {!a.matches.length && <small>No close matches were found.</small>}
              {a.matches.map((m) => (
                <details key={m.id}>
                  <summary>
                    {m.title} · {pct(m.score)}
                    {m.weak ? " · Weak match" : ""}
                  </summary>
                  <small>
                    {m.source} · {m.id} · {m.category} · {human(m.status)}
                  </small>
                  <p>{m.resolution || "No recorded resolution."}</p>
                  {m.source === "Local ticket" && (
                    <a href={"#ticket/" + m.id}>Open ticket →</a>
                  )}
                </details>
              ))}
            </article>
          )}
        </div>

        <aside className="actionRail">
          {a && (
            <article className="panel reviewHighlight">
              <h2>Resolution review</h2>
              {a.fallback && <p className="notice">{a.fallback}</p>}
              {a.recommendations.map((r) => (
                <div key={r.source_id} className="mt-3">
                  <small>
                    {r.source} · {r.source_id} · {pct(r.score)} similarity
                  </small>
                  <p className="evidence">{r.text}</p>
                  <small>
                    Historical example only. Verify before applying.
                  </small>
                  <div className="actions mt-4">
                    {["accepted", "rejected"].map((decision, i) => (
                      <button
                        type="button"
                        className={
                          a.decision === decision ? "primary" : "secondary"
                        }
                        disabled={saving}
                        key={decision}
                        onClick={() => change("/feedback", { decision })}
                      >
                        {i ? (
                          <X size={16} aria-hidden="true" />
                        ) : (
                          <Check size={16} aria-hidden="true" />
                        )}
                        {a.decision === decision
                          ? human(decision)
                          : i
                            ? "Reject"
                            : "Accept"}
                      </button>
                    ))}
                    <button
                      type="button"
                      className="secondary"
                      disabled={saving}
                      onClick={() => useSuggestion(r.text)}
                    >
                      <Copy size={15} aria-hidden="true" />
                      Use in resolution
                    </button>
                  </div>
                </div>
              ))}
            </article>
          )}

          <form className="panel stack" onSubmit={update}>
            <h2>Update ticket</h2>
            <div className="field">
              <label htmlFor={formId + "-status"}>Status</label>
              <select
                id={formId + "-status"}
                name="status"
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setMsg("");
                }}
              >
                <option value="open">Open</option>
                <option value="in_progress">In progress</option>
                <option value="resolved">Resolved</option>
              </select>
            </div>
            <div className="field">
              <div className="between">
                <label htmlFor={formId + "-resolution"}>
                  Actual resolution
                  {status === "resolved" ? " (required)" : ""}
                </label>
                <small className="counter" aria-live="off">
                  {resolution.length} / {MAX_RESOLUTION}
                </small>
              </div>
              <textarea
                ref={resolutionRef}
                id={formId + "-resolution"}
                rows={4}
                name="resolution"
                value={resolution}
                required={status === "resolved"}
                onChange={(e) => {
                  setResolution(e.target.value);
                  setMsg("");
                }}
                maxLength={MAX_RESOLUTION}
                aria-describedby={formId + "-resolution-hint"}
                placeholder={
                  status === "resolved"
                    ? "Document the verified outcome before saving."
                    : "Required to resolve. Saved only for resolved tickets."
                }
              />
              <small id={formId + "-resolution-hint"}>
                Only enter verified outcomes without private details.
              </small>
            </div>
            {willClearResolution && (
              <p className="notice" role="status">
                Saving as {human(status)} will clear the current recorded
                resolution.
              </p>
            )}
            <button type="submit" className="primary" disabled={saving}>
              {saving ? "Saving…" : "Save status"}
            </button>
            {msg && (
              <div
                role={
                  msg === "Saved" || msg.startsWith("Copied")
                    ? "status"
                    : "alert"
                }
                className={msg.startsWith("Copied") ? "notice" : undefined}
              >
                {msg}
              </div>
            )}
          </form>
        </aside>
      </div>
    </>
  );
}
