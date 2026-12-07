import { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { Link, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, FilterX, Layers3, RotateCw, Search, SearchX, ShieldCheck, Table2 } from "lucide-react";
import Layouts from "../Layouts/Layouts";
import EmptyState from "../../common/EmptyState";
import LoadingSkeleton from "../../common/LoadingSkeleton";
import ConfirmModal from "../../common/ConfirmModal";
import TablePagination from "../../Pagination/TablePagination";
import { useRuns } from "./actions";
import { rerun } from "../../../api/validationApi";
import { errorText } from "../../../utils/errorText";
import { formatDateTime } from "../../../utils/formatDate";
import { notify } from "../../../utils/notify";
import { ACTIONS, AREAS, can } from "../../../utils/permissions";
import { RUN_STATES, autoShare, plural, runStatus } from "./validationData";
import "./validation.css";

const PAGE_SIZE = 25;
const NO_FILTERS = { status: "", gpo: "", from: "", to: "" };

/**
 * Validation history: every batch, newest first, with search and filters.
 * Selecting a batch opens its page (Summary and Data, with export).
 */
export default function Batches() {
  const { user } = useSelector((state) => state.auth);
  const canRun = can(user, AREAS.VALIDATION, ACTIONS.RUN);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [q, setQ] = useState("");
  const [f, setF] = useState(NO_FILTERS);
  const [again, setAgain] = useState(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setQ(query.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [query]);

  const badDates = !!(f.from && f.to && f.to < f.from);
  const params = useMemo(
    () => ({
      page,
      size: PAGE_SIZE,
      ...(q && { q }),
      ...(f.status && { status: f.status }),
      ...(f.gpo && { gpo: f.gpo }),
      ...(!badDates && f.from && { date_from: f.from }),
      ...(!badDates && f.to && { date_to: f.to }),
    }),
    [page, q, f, badDates],
  );
  const { data, isLoading, isError, refetch } = useRuns(params);
  const runs = data?.runs || [];
  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;
  const filtered = !!q || Object.values(f).some(Boolean);

  const setFilter = (key, value) => {
    setF((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  };
  const clearFilters = () => {
    setF(NO_FILTERS);
    setQuery("");
    setQ("");
    setPage(1);
  };
  const open = (id, tab) => navigate(`/batches/${id}${tab ? `?tab=${tab}` : ""}`);

  const renderList = () => {
    if (isLoading) return <LoadingSkeleton rows={6} />;
    if (isError) {
      return (
        <EmptyState
          icon={AlertTriangle}
          title="Couldn't load batches"
          text="Check your connection and try again."
          action={
            <button type="button" className="mc-btn mc-btn-secondary" onClick={() => refetch()}>
              Try again
            </button>
          }
        />
      );
    }
    if (!runs.length && filtered) {
      return (
        <EmptyState
          icon={SearchX}
          title="No batches match these filters"
          text="Try a different search or date range."
          action={
            <button type="button" className="mc-btn mc-btn-secondary" onClick={clearFilters}>
              <FilterX size={18} />
              Clear filters
            </button>
          }
        />
      );
    }
    if (!runs.length) {
      return (
        <EmptyState
          icon={Layers3}
          title="No batches yet"
          text="Upload a GPO roster to create your first batch."
          action={
            canRun && (
              <Link className="mc-btn mc-btn-primary" to="/validate-roster">
                <ShieldCheck size={18} />
                Validate a new roster
              </Link>
            )
          }
        />
      );
    }
    return (
      <div className="mc-table-wrap">
        <table className="mc-table vr-batches">
          <caption className="mc-sr-only">Batches, newest first. Select a batch to open it.</caption>
          <thead>
            <tr>
              <th scope="col" className="vr-col-batch">Batch</th>
              <th scope="col" className="vr-col-file">File</th>
              <th scope="col" className="vr-col-gpo">GPO</th>
              <th scope="col" className="vr-col-when">Started</th>
              <th scope="col" className="vr-col-num">Rows</th>
              <th scope="col" className="vr-col-num">No action needed</th>
              <th scope="col" className="vr-col-status">Status</th>
              <th scope="col" className="vr-col-act">
                <span className="mc-sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {runs.map((r) => {
              const st = runStatus(r.status, r.review_rows);
              const share = autoShare(r);
              return (
                <tr
                  key={r.run_id}
                  className="is-clickable"
                  tabIndex={0}
                  aria-label={`Batch ${r.run_id}, ${r.file_name}, ${st.label}. Open it.`}
                  onClick={() => open(r.run_id)}
                  onKeyDown={(e) => {
                    if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
                      e.preventDefault();
                      open(r.run_id);
                    }
                  }}
                >
                  <td className="vr-col-batch">
                    <b>{r.run_id}</b>
                    {r.rerun_of && <span className="mc-caption vr-cell-note">again from {r.rerun_of}</span>}
                  </td>
                  <td className="is-wrapping vr-col-file">
                    <b className="vr-name">{r.file_name}</b>
                    {r.version_no && <span className="mc-caption vr-cell-note">Rules version {r.version_no}</span>}
                  </td>
                  <td className="is-wrapping vr-col-gpo">{r.gpo || "—"}</td>
                  <td className="is-wrapping vr-col-when">
                    {formatDateTime(r.started_at || r.created_at)}
                    <span className="mc-caption vr-cell-note">{r.started_by || r.created_by}</span>
                  </td>
                  <td className="is-wrapping vr-col-num">
                    {r.total_rows.toLocaleString()}
                    {r.skipped_rows > 0 && <span className="mc-caption vr-cell-note">{r.skipped_rows} skipped</span>}
                  </td>
                  <td className="is-wrapping vr-col-num">
                    {share === null ? (
                      "—"
                    ) : (
                      <>
                        {share}%<span className="mc-caption vr-cell-note">{plural(r.auto_rows, "record")}</span>
                      </>
                    )}
                  </td>
                  <td className="is-wrapping vr-col-status">
                    <span className={`mc-chip ${st.chip}`}>
                      {r.status === "Running" ? `${st.label} ${r.processed_rows}/${r.ready_rows}` : st.label}
                    </span>
                  </td>
                  <td className="vr-col-act">
                    <div className="vr-row-actions">
                      <button
                        type="button"
                        className="mc-btn mc-btn-ghost mc-btn-sm"
                        aria-label={`View data for batch ${r.run_id}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          open(r.run_id, "data");
                        }}
                      >
                        <Table2 size={16} />
                        View data
                      </button>
                      {canRun && ["Done", "Failed"].includes(r.status) && (
                        <button
                          type="button"
                          className="mc-btn mc-btn-ghost mc-btn-sm"
                          aria-label={`Check batch ${r.run_id} again with the current rules`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setAgain(r);
                          }}
                        >
                          <RotateCw size={16} />
                          Check again
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <Layouts>
      <div className="mc-page vr-root">
        <div className="mc-page-head">
          <div className="mc-page-titles">
            <h1>Validation history</h1>
            <p className="mc-page-subtitle">
              Every run, newest first. Select a row to see its summary and data, and export it to Excel.
            </p>
          </div>
          {canRun && (
            <div className="mc-page-actions">
              <Link className="mc-btn mc-btn-primary" to="/validate-roster">
                <ShieldCheck size={18} />
                Validate a new roster
              </Link>
            </div>
          )}
        </div>
        <section className="mc-card">
          <div className="mc-card-body">
            <form
              className="vr-toolbar vr-history-filters"
              role="search"
              aria-label="Filter batches"
              onSubmit={(e) => e.preventDefault()}
            >
              <div className="mc-field vr-search-field">
                <label className="mc-field-label" htmlFor="vh-q">
                  Search
                </label>
                <div className="vr-search">
                  <Search size={16} />
                  <input
                    id="vh-q"
                    className="mc-input"
                    type="search"
                    placeholder="Batch number, file or user"
                    value={query}
                    maxLength={100}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </div>
              </div>
              <div className="mc-field">
                <label className="mc-field-label" htmlFor="vh-status">
                  Status
                </label>
                <select id="vh-status" className="mc-input" value={f.status} onChange={(e) => setFilter("status", e.target.value)}>
                  <option value="">All statuses</option>
                  {RUN_STATES.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div className="mc-field">
                <label className="mc-field-label" htmlFor="vh-gpo">
                  GPO
                </label>
                <select id="vh-gpo" className="mc-input" value={f.gpo} onChange={(e) => setFilter("gpo", e.target.value)}>
                  <option value="">All GPOs</option>
                  {(data?.gpos || []).map((g) => (
                    <option key={g}>{g}</option>
                  ))}
                </select>
              </div>
              <div className="mc-field vr-date-field">
                <label className="mc-field-label" htmlFor="vh-from">
                  From
                </label>
                <input
                  id="vh-from"
                  className="mc-input"
                  type="date"
                  value={f.from}
                  max={f.to || undefined}
                  onChange={(e) => setFilter("from", e.target.value)}
                />
              </div>
              <div className="mc-field vr-date-field">
                <label className="mc-field-label" htmlFor="vh-to">
                  To
                </label>
                <input
                  id="vh-to"
                  className="mc-input"
                  type="date"
                  value={f.to}
                  min={f.from || undefined}
                  aria-invalid={badDates}
                  aria-describedby={badDates ? "vh-to-err" : undefined}
                  onChange={(e) => setFilter("to", e.target.value)}
                />
                {badDates && (
                  <span className="mc-err-msg" id="vh-to-err">
                    Must be on or after the From date.
                  </span>
                )}
              </div>
              {filtered && (
                <button type="button" className="mc-btn mc-btn-ghost vr-clear" onClick={clearFilters}>
                  <FilterX size={16} />
                  Clear filters
                </button>
              )}
            </form>
            <p className="mc-caption" aria-live="polite">
              {data && `Showing ${plural(data.total, "batch", "batches")}${filtered ? ` of ${data.all.toLocaleString()} (filtered)` : ""}`}
            </p>
            {renderList()}
            <TablePagination page={page} totalPages={totalPages} onPageChange={setPage} />
          </div>
        </section>
      </div>

      {again && (
        <ConfirmModal
          title={`Check batch ${again.run_id} again?`}
          message={
            <>
              <b>{again.file_name}</b> is checked again with the rules published now, as a new batch. Batch{" "}
              {again.run_id} keeps its results.
            </>
          }
          confirmLabel="Check again"
          busyLabel="Starting…"
          onClose={() => setAgain(null)}
          onConfirm={async () => {
            try {
              const fresh = await rerun(again.run_id);
              notify.info(`Batch ${fresh.run_id} started`, `Checking the same file with rules version ${fresh.version_no}.`);
              queryClient.invalidateQueries({ queryKey: ["val-runs"] });
              setAgain(null);
              navigate(`/validate-roster?run=${fresh.run_id}`);
            } catch (err) {
              notify.error("Couldn't check the file again", errorText(err, "Try again."));
            }
          }}
        />
      )}
    </Layouts>
  );
}
