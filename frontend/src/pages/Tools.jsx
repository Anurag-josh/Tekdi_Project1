import React, { useEffect, useId, useRef, useState } from "react";
import { FileUp, Download, X, Search } from "lucide-react";
import { request, base } from "../api/client.js";
import { send, upload, validateCsvFile } from "../api/tickets.js";
import { navigate, Wait, useData, Pill } from "../ui.jsx";

function formatBytes(bytes) {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / (1024 * 1024)).toFixed(2) + " MB";
}

export function Import({ id }) {
  const fileInputRef = useRef(null);
  const inputId = useId();
  const [file, setFile] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const [pending, busy] = useState(false);
  const [job, set] = useState(null);

  useEffect(() => {
    if (!id) return;
    let active = true;
    let timer;
    async function poll() {
      try {
        const data = await request("/bulk/" + id + "/status");
        if (!active) return;
        set(data);
        if (!["complete", "failed"].includes(data.state))
          timer = setTimeout(poll, 750);
      } catch (e) {
        if (active) setError(e.message);
      }
    }
    poll();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [id]);

  function pickFile(candidate) {
    if (!candidate) return;
    const problem = validateCsvFile(candidate);
    if (problem) {
      setFile(null);
      setError(problem);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    setError("");
    setFile(candidate);
  }

  function clearFile() {
    setFile(null);
    setError("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function onDrop(e) {
    e.preventDefault();
    setDragging(false);
    const dropped = e.dataTransfer?.files?.[0];
    pickFile(dropped);
  }

  async function process(e) {
    e.preventDefault();
    const chosen = file || fileInputRef.current?.files?.[0];
    const problem = validateCsvFile(chosen);
    if (problem) {
      setError(problem);
      fileInputRef.current?.focus();
      return;
    }
    busy(true);
    setError("");
    try {
      const data = await upload(chosen);
      clearFile();
      navigate("import/" + data.id);
    } catch (err) {
      setError(err.message);
    } finally {
      busy(false);
    }
  }

  return (
    <>
      <div className="stepStrip" aria-label="Import workflow">
        <div className="stepCard">
          <span className="stepNum">1</span>
          <div>
            <div className="font-semibold text-sm">Prepare UTF-8 CSV</div>
            <small>Up to 500 tickets or 2 MB per upload</small>
          </div>
        </div>
        <div className="stepCard">
          <span className="stepNum">2</span>
          <div>
            <div className="font-semibold text-sm">Upload &amp; deduplicate</div>
            <small>Matches external_id or exact ticket content</small>
          </div>
        </div>
        <div className="stepCard">
          <span className="stepNum">3</span>
          <div>
            <div className="font-semibold text-sm">Inspect job telemetry</div>
            <small>Download annotated CSV or review in Inbox</small>
          </div>
        </div>
      </div>

      <div className="duo">
        <form className="panel stack" onSubmit={process} noValidate>
          <h2>Upload a CSV file</h2>
          <div
            className={dragging ? "upload dragging" : "upload"}
            onDragEnter={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              if (!e.currentTarget.contains(e.relatedTarget)) setDragging(false);
            }}
            onDrop={onDrop}
          >
            <FileUp size={32} aria-hidden="true" />
            <p className="uploadHint">
              {dragging
                ? "Drop the CSV file to attach it"
                : "Drag and drop a CSV file here, or browse"}
            </p>
            <label htmlFor={inputId} className="visually-hidden">
              CSV file
            </label>
            <input
              ref={fileInputRef}
              id={inputId}
              name="csv"
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => pickFile(e.target.files?.[0])}
            />
            {file && (
              <div className="fileBadge" role="status">
                <span>
                  {file.name} · {formatBytes(file.size)}
                </span>
                <button
                  type="button"
                  className="clearFile"
                  onClick={clearFile}
                  aria-label="Remove selected CSV file"
                >
                  <X size={15} aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
          <div>
            <small className="mb-1.5">Required columns</small>
            <div className="chips">
              {["title", "description", "customer_name", "customer_email"].map(
                (col) => (
                  <code className="chip" key={col}>
                    {col}
                  </code>
                ),
              )}
              <code className="catBuiltInPill py-0.5 px-2.5 text-xs">
                external_id (optional)
              </code>
            </div>
          </div>
          <div className="actions">
            <button type="submit" disabled={pending} className="primary">
              {pending ? "Uploading…" : "Process CSV"}
            </button>
            <a
              className="secondary"
              href="/test-tickets.csv"
              download="test-tickets.csv"
            >
              <Download size={16} aria-hidden="true" />
              Test CSV (10 rows)
            </a>
            <a href="/example.csv" download>
              Sample CSV
            </a>
          </div>
          {error && <p role="alert">{error}</p>}
        </form>

        <article className="panel stack">
          <h2>Import results</h2>
          {!job ? (
            <p className="muted">
              {id ? "Checking job…" : "Results will appear here after upload."}
            </p>
          ) : (
            <>
              <div className="between">
                <Pill text={job.state} />
                <span className="font-semibold">
                  {job.processed} / {job.total}
                </span>
              </div>
              <progress value={job.processed} max={job.total} />
              <div className="metricTiles">
                <div className="metricTile">
                  <dt>Created</dt>
                  <dd>{job.created}</dd>
                </div>
                <div className="metricTile">
                  <dt>Duplicates</dt>
                  <dd>{job.duplicate}</dd>
                </div>
                <div className="metricTile col-span-full">
                  <dt>Invalid rows</dt>
                  <dd>{job.invalid}</dd>
                </div>
              </div>
              {!!job.errors.length && (
                <div className="stack" aria-label="Row errors">
                  <small>Row errors ({job.errors.length})</small>
                  {job.errors.map((e) => (
                    <p className="errorLine" key={e.line}>
                      Line {e.line} · {e.error}
                    </p>
                  ))}
                </div>
              )}
              {job.state === "complete" && (
                <div className="actions">
                  <a
                    className="secondary"
                    href={base + "/bulk/" + id + "/download"}
                    download
                  >
                    <Download size={18} aria-hidden="true" /> Download results
                  </a>
                  <a className="primary" href="#inbox">
                    Review inbox →
                  </a>
                </div>
              )}
              {job.state === "failed" && (
                <p role="alert">
                  The job stopped. Re-upload the file to retry. Saved tickets are
                  skipped.
                </p>
              )}
            </>
          )}
        </article>
      </div>
    </>
  );
}

export function Library() {
  const { data, error, reload } = useData("/history");
  const [q, set] = useState("");
  const searchId = useId();
  if (!data) return <Wait error={error} reload={reload} />;
  const matches = data.filter((row) =>
    [row.title, row.category, row.id, row.description]
      .join(" ")
      .toLowerCase()
      .includes(q.toLowerCase()),
  );
  return (
    <div className="stack">
      <div className="filterStrip mb-0">
        <div className="search">
          <Search size={16} aria-hidden="true" />
          <label htmlFor={searchId} className="visually-hidden">
            Search reference cases
          </label>
          <input
            id={searchId}
            type="search"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="Search by case ID, category or issue…"
            value={q}
            onChange={(e) => set(e.target.value)}
          />
        </div>
        <small>
          Showing {matches.length} of {data.length} reference cases · Open cases
          provide context only.
        </small>
      </div>

      {!matches.length ? (
        <article className="panel">
          <p className="muted">No matching cases.</p>
        </article>
      ) : (
        <div className="caseGrid">
          {matches.map((row) => (
            <article className="panel caseCard" key={row.id}>
              <div className="between">
                <span className="catTag">{row.id}</span>
                <Pill text={row.status} />
              </div>
              <h2 className="m-0 text-base">{row.title}</h2>
              <small>{row.category}</small>
              <p className="m-0 text-sm text-slate-600">{row.description}</p>
              <p className="evidence m-0 mt-auto text-sm">
                {row.resolution || "Open case without a resolution."}
              </p>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export function Categories({ catalog, reload }) {
  const [keywordsText, setKeywordsText] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const baseId = useId();

  const parsedKeywords = [
    ...new Set(
      keywordsText
        .split(",")
        .map((k) => k.trim())
        .filter(Boolean),
    ),
  ];

  async function submit(e) {
    e.preventDefault();
    if (saving) return;
    const form = e.currentTarget;
    if (!parsedKeywords.length) {
      setError("Enter at least one non-empty phrase.");
      return;
    }
    const data = Object.fromEntries(new FormData(form));
    setSaving(true);
    setError("");
    try {
      await send("/categories", {
        ...data,
        keywords: parsedKeywords,
      });
      form.reset();
      setKeywordsText("");
      reload();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="duo">
      <form className="stack panel" onSubmit={submit}>
        <h2>Add a routing category</h2>
        <p className="text-sm text-slate-600">
          A matching phrase overrides the category and team for future
          submissions. Priority stays independent.
        </p>
        <div className="field">
          <label htmlFor={baseId + "-name"}>Name</label>
          <input
            id={baseId + "-name"}
            name="name"
            required
            minLength={2}
            maxLength={90}
            placeholder="Course access"
          />
        </div>
        <div className="field">
          <label htmlFor={baseId + "-keywords"}>Matching phrases</label>
          <input
            id={baseId + "-keywords"}
            name="keywords"
            required
            value={keywordsText}
            onChange={(e) => {
              setKeywordsText(e.target.value);
              setError("");
            }}
            aria-describedby={baseId + "-kw-hint"}
            placeholder="course enrolment, class invitation"
          />
          <small id={baseId + "-kw-hint"}>
            Separate multiple phrases with commas.
          </small>
          {!!parsedKeywords.length && (
            <div className="chips" aria-label="Phrase preview">
              {parsedKeywords.map((kw) => (
                <span className="chip" key={kw}>
                  {kw}
                </span>
              ))}
            </div>
          )}
        </div>
        <div className="field">
          <label htmlFor={baseId + "-team"}>Assigned team</label>
          <select id={baseId + "-team"} name="team" required>
            {catalog?.teams.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </div>
        <small>
          Use specific phrases. If multiple rules match, the first category by
          name wins.
        </small>
        <button type="submit" className="primary" disabled={!catalog || saving}>
          {saving ? "Adding…" : "Add category"}
        </button>
        {error && <p role="alert">{error}</p>}
      </form>

      <div className="stack">
        <article className="panel">
          <h2>Custom phrase rules</h2>
          {!catalog?.custom.length && (
            <small>No custom categories yet.</small>
          )}
          {catalog?.custom.map((c) => (
            <div className="issue" key={c.name}>
              <div className="between">
                <strong>{c.name}</strong>
                <span className="catTag">{c.team}</span>
              </div>
              <div className="chips mt-2">
                {c.keywords.map((kw) => (
                  <span className="chip" key={kw}>
                    {kw}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </article>
        <article className="panel">
          <h2>Built-in categories</h2>
          <div className="catChipGrid">
            {catalog?.categories.map((c) => (
              <span key={c} className="catBuiltInPill">
                {c}
              </span>
            ))}
          </div>
        </article>
      </div>
    </div>
  );
}
