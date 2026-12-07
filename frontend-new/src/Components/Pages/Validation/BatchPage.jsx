import { useState } from "react";
import { useSelector } from "react-redux";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Nav, NavItem, NavLink } from "reactstrap";
import { AlertTriangle, ArrowLeft, FileSpreadsheet, Info, Loader2, Play, RotateCw, SearchX, Table2 } from "lucide-react";
import Layouts from "../Layouts/Layouts";
import EmptyState from "../../common/EmptyState";
import LoadingSkeleton from "../../common/LoadingSkeleton";
import ConfirmModal from "../../common/ConfirmModal";
import ResultsTable from "./ResultsTable";
import { useRun } from "./actions";
import { exportRows, rerun } from "../../../api/validationApi";
import { errorStatus, errorText } from "../../../utils/errorText";
import { formatDateTime } from "../../../utils/formatDate";
import { notify } from "../../../utils/notify";
import { ACTIONS, AREAS, can } from "../../../utils/permissions";
import { outcomeChip, plural, runStatus } from "./validationData";
import "./validation.css";

const TABS = [
  { id: "summary", label: "Summary", icon: Info },
  { id: "data", label: "Data", icon: Table2 },
];

const NOT_CHECKED = ["Uploaded", "Mapped"];

function Breakdown({ title, list, total }) {
  if (!list.length) return null;
  return (
    <div className="vr-breakdown">
      <h3>{title}</h3>
      <ul>
        {list.map((o) => {
          const pct = total ? Math.round((o.count / total) * 100) : 0;
          return (
            <li key={o.id}>
              <span className={`mc-chip ${outcomeChip(o)}`}>{o.name}</span>
              <span className="vr-bar" aria-hidden="true">
                <span className={`vr-dot--${o.color}`} style={{ width: `${pct}%` }} />
              </span>
              <b>{o.count.toLocaleString()}</b>
              <span className="mc-caption vr-breakdown-pct">{pct}%</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function nextStep(run, counts) {
  if (run.status === "Failed") return "The checks stopped before the end. Check the file again when the problem is fixed.";
  if (NOT_CHECKED.includes(run.status)) return "This batch hasn't been checked yet. Continue it in Ad hoc validation.";
  if (run.status === "Running") return `Checks are running: ${run.processed_rows.toLocaleString()} of ${run.ready_rows.toLocaleString()} records done.`;
  if (counts.needs_review) {
    return `${plural(counts.needs_review, "record")} need review. Open the data and choose Show: Needs review, or export the data to Excel.`;
  }
  return "Every checked record needs no action. Open the data or export it to Excel.";
}

function SummaryTab({ detail, onOpenData, onExport, exporting }) {
  const { run, counts } = detail;
  const done = counts.rows.Done;
  const kpis = [
    { label: "Rows in file", value: run.total_rows },
    { label: "Checked", value: done },
    { label: "No action needed", value: counts.auto, tone: "ok" },
    { label: "Needs review", value: counts.needs_review, tone: "warn" },
    { label: "Skipped", value: counts.rows.Skipped },
    ...(counts.rows.Error ? [{ label: "Errors", value: counts.rows.Error, tone: "err" }] : []),
  ];
  const details = [
    ["File", run.file_name],
    ["GPO", run.gpo || "—"],
    ["Rules version", run.version_no ?? "Not run yet"],
    ["Uploaded", `${formatDateTime(run.created_at)} by ${run.created_by}`],
    ["Started", run.started_at ? `${formatDateTime(run.started_at)} by ${run.started_by}` : "—"],
    ["Finished", run.finished_at ? formatDateTime(run.finished_at) : "—"],
  ];

  return (
    <div className="vr-summary">
      <section className="mc-card">
        <div className="mc-card-head">
          <div className="mc-card-head-titles">
            <h2>Results</h2>
          </div>
        </div>
        <div className="mc-card-body">
          <section className="mc-kpis vr-kpis" aria-label="Batch results">
            {kpis.map((k) => (
              <div className={`mc-card mc-kpi ${k.tone ? `vr-kpi--${k.tone}` : ""}`} key={k.label}>
                <span className="mc-kpi-label">{k.label}</span>
                <span className="mc-kpi-value">{Number(k.value || 0).toLocaleString()}</span>
              </div>
            ))}
          </section>
          {done > 0 ? (
            <>
              <Breakdown title="Decision tree" list={counts.match} total={done} />
              <Breakdown title="Class of Trade" list={counts.cot} total={done} />
            </>
          ) : (
            <p className="mc-caption">No records have been checked yet.</p>
          )}
        </div>
      </section>

      <div className="vr-summary-side">
        <section className="mc-card">
          <div className="mc-card-head">
            <div className="mc-card-head-titles">
              <h2>Details</h2>
            </div>
          </div>
          <div className="mc-card-body">
            <dl className="vr-details">
              {details.map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
              {run.rerun_of && (
                <div>
                  <dt>Checked again from</dt>
                  <dd>
                    <Link to={`/batches/${run.rerun_of}`}>Batch {run.rerun_of}</Link>
                  </dd>
                </div>
              )}
            </dl>
          </div>
        </section>

        <section className="mc-card">
          <div className="mc-card-head">
            <div className="mc-card-head-titles">
              <h2>Next step</h2>
            </div>
          </div>
          <div className="mc-card-body">
            <p>{nextStep(run, counts)}</p>
            <div className="vr-next-actions">
              <button type="button" className="mc-btn mc-btn-secondary" onClick={onOpenData}>
                <Table2 size={18} />
                Open data
              </button>
              {done > 0 && (
                <button type="button" className="mc-btn mc-btn-primary" disabled={exporting} onClick={onExport}>
                  {exporting ? <Loader2 size={18} className="vr-spin" /> : <FileSpreadsheet size={18} />}
                  {exporting ? "Preparing…" : "Export all to Excel"}
                </button>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

/**
 * One batch from Validation history: Summary (counts and details) and Data
 * (every record, filters, side panel, export). The tab is kept in the URL (?tab=data).
 */
export default function BatchPage() {
  const { user } = useSelector((state) => state.auth);
  const canRun = can(user, AREAS.VALIDATION, ACTIONS.RUN);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { runId } = useParams();
  const id = Number(runId) || null;
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get("tab") === "data" ? "data" : "summary";
  const [confirmAgain, setConfirmAgain] = useState(false);
  const [exporting, setExporting] = useState(false);
  const runQ = useRun(id);
  const detail = runQ.data;
  const run = detail?.run;

  const showTab = (t) => setSearchParams(t === "summary" ? {} : { tab: t }, { replace: true });
  const onTabKey = (e) => {
    const i = TABS.findIndex((t) => t.id === tab);
    const n = { ArrowRight: (i + 1) % TABS.length, ArrowLeft: (i + TABS.length - 1) % TABS.length, Home: 0, End: TABS.length - 1 }[e.key];
    if (n === undefined) return;
    e.preventDefault();
    showTab(TABS[n].id);
    document.getElementById(`vb-tab-${TABS[n].id}`)?.focus();
  };

  const exportAll = async () => {
    setExporting(true);
    try {
      const name = await exportRows(run.run_id, "xlsx", {});
      notify.success("Export downloaded", `${name} · ${plural(run.total_rows, "record")}.`);
    } catch (err) {
      notify.error("Couldn't export the records", errorText(err, "Try again."));
    } finally {
      setExporting(false);
    }
  };

  const checkAgain = async () => {
    try {
      const fresh = await rerun(run.run_id);
      notify.info(`Batch ${fresh.run_id} started`, `Checking the same file with rules version ${fresh.version_no}.`);
      queryClient.invalidateQueries({ queryKey: ["val-runs"] });
      setConfirmAgain(false);
      navigate(`/validate-roster?run=${fresh.run_id}`);
    } catch (err) {
      notify.error("Couldn't check the file again", errorText(err, "Try again."));
    }
  };

  const backLink = (
    <Link className="mc-btn mc-btn-secondary" to="/batches">
      <ArrowLeft size={18} />
      Validation history
    </Link>
  );

  if (!id || runQ.isLoading || runQ.isError) {
    const missing = !id || errorStatus(runQ.error) === 404;
    return (
      <Layouts>
        <div className="mc-page vr-root">
          <div className="mc-page-head">
            <div className="mc-page-titles">
              <h1>Batch {runId}</h1>
            </div>
            <div className="mc-page-actions">{backLink}</div>
          </div>
          <section className="mc-card">
            <div className="mc-card-body">
              {runQ.isLoading && id ? (
                <LoadingSkeleton rows={6} />
              ) : (
                <EmptyState
                  icon={missing ? SearchX : AlertTriangle}
                  title={missing ? `Batch ${runId} doesn't exist` : "Couldn't load this batch"}
                  text={missing ? "It may have a different number. Find it in Validation history." : "Check your connection and try again."}
                  action={
                    missing ? (
                      <Link className="mc-btn mc-btn-secondary" to="/batches">
                        Open Validation history
                      </Link>
                    ) : (
                      <button type="button" className="mc-btn mc-btn-secondary" onClick={() => runQ.refetch()}>
                        Try again
                      </button>
                    )
                  }
                />
              )}
            </div>
          </section>
        </div>
      </Layouts>
    );
  }

  const st = runStatus(run.status, detail.counts.needs_review);
  const unfinished = [...NOT_CHECKED, "Running"].includes(run.status);

  return (
    <Layouts>
      <div className="mc-page vr-root">
        <div className="mc-page-head">
          <div className="mc-page-titles">
            <h1 className="vr-title">
              Batch {run.run_id} <span className={`mc-chip ${st.chip}`}>{st.label}</span>
            </h1>
            <p className="mc-page-subtitle">
              {run.file_name} · {run.gpo || "No GPO"} ·{" "}
              {run.started_at
                ? `started ${formatDateTime(run.started_at)} by ${run.started_by}`
                : `uploaded ${formatDateTime(run.created_at)} by ${run.created_by}`}
            </p>
          </div>
          <div className="mc-page-actions">
            {backLink}
            {canRun && ["Done", "Failed"].includes(run.status) && (
              <button type="button" className="mc-btn mc-btn-secondary" onClick={() => setConfirmAgain(true)}>
                <RotateCw size={18} />
                Check again
              </button>
            )}
            {canRun && unfinished && (
              <Link className="mc-btn mc-btn-primary" to={`/validate-roster?run=${run.run_id}`}>
                <Play size={18} />
                Continue in Ad hoc validation
              </Link>
            )}
          </div>
        </div>

        {run.status === "Failed" && (
          <div className="mc-banner mc-banner--err" role="alert">
            <AlertTriangle size={18} />
            <div className="mc-banner-body">
              <b>This batch stopped</b>
              <span>{run.error || "The checks didn't finish."} Records checked before it stopped are kept.</span>
            </div>
          </div>
        )}

        <Nav className="vr-tabs" role="tablist" aria-label={`Batch ${run.run_id} sections`}>
          {TABS.map((t) => {
            const Icon = t.icon;
            const on = t.id === tab;
            return (
              <NavItem key={t.id} role="presentation">
                <NavLink
                  tag="button"
                  type="button"
                  id={`vb-tab-${t.id}`}
                  role="tab"
                  active={on}
                  aria-selected={on}
                  aria-controls="vb-panel"
                  tabIndex={on ? 0 : -1}
                  onClick={() => showTab(t.id)}
                  onKeyDown={onTabKey}
                >
                  <Icon size={18} />
                  {t.label}
                </NavLink>
              </NavItem>
            );
          })}
        </Nav>

        <div id="vb-panel" role="tabpanel" aria-labelledby={`vb-tab-${tab}`}>
          {tab === "summary" ? (
            <SummaryTab detail={detail} onOpenData={() => showTab("data")} onExport={exportAll} exporting={exporting} />
          ) : (
            <section className="mc-card">
              <div className="mc-card-head">
                <div className="mc-card-head-titles">
                  <h2>Data</h2>
                  <span className="mc-caption">Every record in this batch with what the rules decided. View only.</span>
                </div>
              </div>
              <div className="mc-card-body">
                {NOT_CHECKED.includes(run.status) ? (
                  <EmptyState
                    icon={Table2}
                    title="Not checked yet"
                    text="The records show here once the batch is checked."
                    action={
                      canRun && (
                        <Link className="mc-btn mc-btn-secondary" to={`/validate-roster?run=${run.run_id}`}>
                          <Play size={18} />
                          Continue in Ad hoc validation
                        </Link>
                      )
                    }
                  />
                ) : (
                  <ResultsTable key={run.run_id} run={run} counts={detail.counts} />
                )}
              </div>
            </section>
          )}
        </div>
      </div>

      {confirmAgain && (
        <ConfirmModal
          title={`Check batch ${run.run_id} again?`}
          message={
            <>
              <b>{run.file_name}</b> is checked again with the rules published now, as a new batch. Batch {run.run_id}{" "}
              keeps its results.
            </>
          }
          confirmLabel="Check again"
          busyLabel="Starting…"
          onClose={() => setConfirmAgain(false)}
          onConfirm={checkAgain}
        />
      )}
    </Layouts>
  );
}
