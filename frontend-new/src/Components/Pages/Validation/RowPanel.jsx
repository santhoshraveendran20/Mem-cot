import { useEffect, useMemo, useRef } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  GitBranch,
  MinusCircle,
  StickyNote,
  Wand2,
  X,
  XCircle,
} from "lucide-react";
import LoadingSkeleton from "../../common/LoadingSkeleton";
import { buildCtx, condText, isUnary } from "../BusinessSetup/treeModel";
import { useRow, useValidationCatalog } from "./actions";
import { COMPARE_FIELDS, SOURCE_ORDER, differs, outcomeChip, plural } from "./validationData";

const ORIGIN = { matched: "Matched record", id: "Same ID as the file", file: "GPO file" };

const Outcome = ({ outcome, fallback = "—" }) =>
  outcome ? <span className={`mc-chip ${outcomeChip(outcome)}`}>{outcome.name}</span> : <span className="mc-caption">{fallback}</span>;

const quoted = (v) => (v === "" || v === null || v === undefined ? <i className="vr-empty">empty</i> : `“${v}”`);

function Conditions({ conds, ctx, node }) {
  return (
    <ul className="vr-conds">
      {conds.map((c, i) => (
        <li key={i} className={c.ok ? "is-ok" : "is-no"}>
          {c.ok ? <CheckCircle2 size={14} aria-label="true" /> : <XCircle size={14} aria-label="false" />}
          <span className="vr-cond-text">
            {condText(ctx, node, c)}
            <span className="vr-cond-values">
              {quoted(c.a)}
              {!isUnary(ctx, c.op) && (
                <>
                  {" vs "}
                  {quoted(c.b)}
                </>
              )}
              {c.score !== null && c.score !== undefined && <b className="vr-score">{c.score}%</b>}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}

function Route({ to, next, outcomes }) {
  if (to?.t === "out") {
    return (
      <span className="vr-route">
        <ArrowRight size={14} /> <Outcome outcome={outcomes[to.id]} fallback={to.id} />
      </span>
    );
  }
  if (to?.t === "node" || to?.t === "jump") {
    return (
      <span className="vr-route">
        <ArrowRight size={14} /> {next?.name || to.id}
      </span>
    );
  }
  return null;
}

// The route one record took through a tree: every node, branch and condition.
function Trace({ steps, ctx, outcomes, sourceName, fieldLabel }) {
  return (
    <ol className="vr-trace">
      {steps.map((st, i) => {
        const next = steps[i + 1];
        const node = { src: st.src };
        if (st.type === "action") {
          return (
            <li key={`${st.node}-${i}`} className="vr-step">
              <div className="vr-step-head">
                <Wand2 size={16} />
                <b>{st.name}</b>
              </div>
              <ul className="vr-changes">
                {st.changes.map((ch, j) => (
                  <li key={j}>
                    {fieldLabel(ch.field)}:{" "}
                    {ch.skipped ? (
                      <span className="mc-caption">not changed, there was no value to copy</span>
                    ) : (
                      <>
                        {quoted(ch.old)} → <b>{quoted(ch.new)}</b>
                      </>
                    )}
                  </li>
                ))}
                {st.note && (
                  <li className="mc-caption">
                    <StickyNote size={13} /> {st.note}
                  </li>
                )}
              </ul>
              <Route to={st.to} next={next} outcomes={outcomes} />
            </li>
          );
        }
        const chosenTried = st.tried.some((t) => t.branch === st.branch);
        return (
          <li key={`${st.node}-${i}`} className="vr-step">
            <div className="vr-step-head">
              <GitBranch size={16} />
              <b>{st.name}</b>
              {st.src && (
                <span className="mc-caption">
                  Looked up {sourceName(st.src)}: {plural(st.found, "record")} found
                </span>
              )}
            </div>
            <ul className="vr-branches">
              {st.tried.map((t) => (
                <li key={t.branch} className={t.ok ? "is-chosen" : ""}>
                  <div className="vr-branch-head">
                    {t.ok ? <CheckCircle2 size={15} /> : <MinusCircle size={15} />}
                    <span>{t.name}</span>
                    {t.record && (
                      <span className="mc-caption">
                        {t.ok ? `record ${t.record}` : `closest record ${t.record}`}
                        {t.hits > 1 ? ` · ${t.hits} records matched` : ""}
                      </span>
                    )}
                    {!t.record && st.src && !t.ok && t.conds.length === 0 && <span className="mc-caption">no record to compare</span>}
                  </div>
                  {t.conds.length > 0 && <Conditions conds={t.conds} ctx={ctx} node={node} />}
                </li>
              ))}
              {!chosenTried && (
                <li className="is-chosen">
                  <div className="vr-branch-head">
                    <CheckCircle2 size={15} />
                    <span>{st.multi ? "Several records matched" : st.branch_name || "Otherwise"}</span>
                    {!st.multi && <span className="mc-caption">no branch above was true</span>}
                  </div>
                </li>
              )}
            </ul>
            <Route to={st.to} next={next} outcomes={outcomes} />
          </li>
        );
      })}
    </ol>
  );
}

/**
 * Side panel for one row: the GPO file next to each matched source record, then
 * every rule the record went through, and the Class of Trade decision.
 */
export default function RowPanel({ runId, rowNo, outcomes, position, onPrev, onNext, onClose }) {
  const { data: row, isLoading, isError } = useRow(runId, rowNo);
  const { data: catalog } = useValidationCatalog();
  const headingRef = useRef(null);
  const ctxMatch = useMemo(() => (catalog ? buildCtx(catalog, "match") : null), [catalog]);
  const ctxCot = useMemo(() => (catalog ? buildCtx(catalog, "cot") : null), [catalog]);

  useEffect(() => {
    headingRef.current?.focus();
  }, [rowNo]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const sources = Object.fromEntries((catalog?.sources || []).map((s) => [s.key, s]));
  const sourceName = (k) => sources[k]?.name || k;
  const fieldLabel = (f) => ctxMatch?.fileLabel[f] || (f === "cot" ? "Class of Trade" : f);
  const matchedKeys = row ? SOURCE_ORDER.filter((k) => row.matched[k]).concat(Object.keys(row.matched).filter((k) => !SOURCE_ORDER.includes(k))) : [];
  const cot = row?.trace?.cot;

  const renderBody = () => {
    if (isLoading || !ctxMatch) return <LoadingSkeleton rows={8} />;
    if (isError || !row) {
      return (
        <div className="mc-banner mc-banner--err" role="alert">
          <XCircle size={18} />
          <div className="mc-banner-body">
            <b>This row couldn&rsquo;t be loaded</b>
            <span>Close the panel and try again.</span>
          </div>
        </div>
      );
    }
    return (
      <>
        {row.status === "Skipped" && (
          <div className="mc-banner mc-banner--warn">
            <AlertTriangle size={18} />
            <div className="mc-banner-body">
              <b>Skipped, not checked</b>
              <span>{row.skip_reason}</span>
            </div>
          </div>
        )}
        {row.error && (
          <div className="mc-banner mc-banner--err">
            <XCircle size={18} />
            <div className="mc-banner-body">
              <b>The rules couldn&rsquo;t finish for this row</b>
              <span>{row.error}</span>
            </div>
          </div>
        )}

        <section className="vr-panel-section" aria-labelledby="vr-cmp">
          <h3 id="vr-cmp">GPO file and the records found</h3>
          {matchedKeys.length === 0 && row.status === "Done" && (
            <p className="mc-caption">No record was matched in any source.</p>
          )}
          <div className="mc-table-wrap">
            <table className="mc-table vr-compare">
              <caption className="mc-sr-only">GPO file values next to each matched source record</caption>
              <thead>
                <tr>
                  <th scope="col">Field</th>
                  <th scope="col">GPO file</th>
                  {matchedKeys.map((k) => (
                    <th scope="col" key={k}>
                      {sourceName(k)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">ID</th>
                  <td className="is-wrapping">
                    {matchedKeys.length ? <span className="mc-caption">see each source</span> : row.input.hin || row.input.dea || row.input.b340 || "—"}
                  </td>
                  {matchedKeys.map((k) => {
                    const fileId = row.input[sources[k]?.file_field];
                    const recId = row.matched[k].id;
                    return (
                      <td key={k} className={`is-wrapping ${differs(fileId, recId) ? "vr-diff" : ""}`}>
                        {recId || "—"}
                        <span className="mc-caption vr-cell-note">
                          {sources[k]?.id_label}
                          {differs(fileId, recId) ? ` · file has ${fileId}` : ""}
                        </span>
                      </td>
                    );
                  })}
                </tr>
                {COMPARE_FIELDS.map(([ff, rf]) => (
                  <tr key={ff}>
                    <th scope="row">{fieldLabel(ff)}</th>
                    <td className="is-wrapping">{row.input[ff] || "—"}</td>
                    {matchedKeys.map((k) => {
                      const v = row.matched[k][rf];
                      return (
                        <td key={k} className={`is-wrapping ${differs(row.input[ff], v) ? "vr-diff" : ""}`}>
                          {v || "—"}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {matchedKeys.length > 0 && <p className="mc-caption">Highlighted values differ from the GPO file.</p>}
        </section>

        {row.trace?.match && (
          <section className="vr-panel-section" aria-labelledby="vr-how">
            <h3 id="vr-how">How the decision tree decided</h3>
            <Trace steps={row.trace.match} ctx={ctxMatch} outcomes={outcomes.match} sourceName={sourceName} fieldLabel={fieldLabel} />
            <p className="vr-result">
              Result: <Outcome outcome={row.match} />
            </p>
          </section>
        )}

        {row.status === "Done" && (
          <section className="vr-panel-section" aria-labelledby="vr-cot">
            <h3 id="vr-cot">Class of Trade</h3>
            {cot ? (
              <>
                <div className="mc-table-wrap">
                  <table className="mc-table">
                    <caption className="mc-sr-only">Class of Trade from each source</caption>
                    <thead>
                      <tr>
                        <th scope="col">Source</th>
                        <th scope="col">Value</th>
                        <th scope="col">After mapping</th>
                        <th scope="col">Taken from</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(cot.sources).map(([k, s]) => (
                        <tr key={k}>
                          <th scope="row">{ctxCot.cotLabel[k]?.short || k}</th>
                          <td className="is-wrapping">{s.value || "—"}</td>
                          <td className="is-wrapping">{s.mapped || "—"}</td>
                          <td className="is-wrapping">{ORIGIN[s.from] || "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="vr-cot-sum">
                  <span>
                    Most common: <b>{cot.values.top || "none"}</b>
                  </span>
                  <span>
                    Sources agreeing: <b>{cot.values.agree}</b> of {cot.values.count}
                  </span>
                  <span>
                    Tie: <b>{cot.values.tie}</b>
                  </span>
                </p>
                <Trace steps={cot.steps} ctx={ctxCot} outcomes={outcomes.cot} sourceName={sourceName} fieldLabel={fieldLabel} />
                <p className="vr-result">
                  Result: <Outcome outcome={row.cot.outcome} />
                  {row.cot.value && (
                    <>
                      {" "}
                      Class of Trade <b>{row.cot.value}</b>
                    </>
                  )}
                </p>
              </>
            ) : (
              <p className="mc-caption">Not checked, because no source record was matched for this member.</p>
            )}
          </section>
        )}

        {row.trace?.notes?.length > 0 && (
          <section className="vr-panel-section" aria-labelledby="vr-notes">
            <h3 id="vr-notes">Notes from the rules</h3>
            <ul className="vr-list">
              {row.trace.notes.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          </section>
        )}
      </>
    );
  };

  return (
    <aside className="vr-panel" role="dialog" aria-modal="false" aria-labelledby="vr-panel-title">
      <div className="vr-panel-head">
        <div className="vr-panel-titles">
          <span className="mc-caption">
            Row {rowNo}
            {position ? ` · ${position}` : ""}
          </span>
          <h2 id="vr-panel-title" ref={headingRef} tabIndex={-1}>
            {row?.input?.name || (isLoading ? "Loading…" : "Unnamed record")}
          </h2>
          {row && row.status === "Done" && (
            <div className="vr-panel-chips">
              <Outcome outcome={row.match} />
              {row.cot.outcome && (
                <span className={`mc-chip ${outcomeChip(row.cot.outcome)}`}>
                  COT: {row.cot.value || row.cot.outcome.name}
                </span>
              )}
            </div>
          )}
        </div>
        <div className="vr-panel-actions">
          <button type="button" className="mc-icon-btn" aria-label="Previous row" disabled={!onPrev} onClick={onPrev}>
            <ChevronLeft size={18} />
          </button>
          <button type="button" className="mc-icon-btn" aria-label="Next row" disabled={!onNext} onClick={onNext}>
            <ChevronRight size={18} />
          </button>
          <button type="button" className="mc-icon-btn" aria-label="Close the row panel" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
      </div>
      <div className="vr-panel-body">{renderBody()}</div>
    </aside>
  );
}
