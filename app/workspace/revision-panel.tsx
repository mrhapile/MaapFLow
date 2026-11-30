"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { z } from "zod";
import type { exportLine } from "@/lib/measurement/csv";
import { api, ApiError, jsonRequest } from "./api";
import { ContextStrip, Icon, Processing, ScreenHeading, StatusBadge } from "@/app/ui/presentation";
import { ApprovedTable, DateStamp, RevisionDetail, RevisionHistory, RevisionTable, RevisionTimeline, type RevisionView } from "@/app/ui/revisions";
import ReturnDialog from "@/app/ui/return-dialog";

type Line = z.infer<typeof exportLine>;
type Revision = {
  id: string;
  capture_id: string;
  revision: number;
  submitted_at: string;
  submitted_by: string;
  snapshot: {
    transcript: string; source: string; sourceMetadata: { reviewedTranscript?: string };
    exact: string; display: string; ruleset: string; project: string; location: string; boq: string; boqName: string;
    fields: { name: string; value: string; unit: string; metres: string; evidence: string; source: string }[];
    corrections: { name: string; value: string; unit: string; evidence: string; source: string }[];
  };
  review_events: { decision: string; actor_id: string; reason: string | null; created_at: string } | null;
  audit_events: { id: number; action: string; actor_id: string; created_at: string }[];
};

function revisionView(item: Revision): RevisionView {
  const { snapshot } = item;
  return {
    id: item.id, project: snapshot.project, location: snapshot.location, item: snapshot.boqName + " · " + snapshot.boq,
    number: item.revision, display: snapshot.display, submittedAt: item.submitted_at,
    status: item.review_events?.decision ?? "pending", reason: item.review_events?.reason,
    transcript: snapshot.transcript, reviewed: snapshot.sourceMetadata.reviewedTranscript, source: snapshot.source,
    exact: snapshot.exact, ruleset: snapshot.ruleset, fields: snapshot.fields,
    events: item.audit_events.map((event) => ({ id: String(event.id), action: event.action, actor: event.actor_id, at: event.created_at }))
  };
}

export function RevisionPanel({ projectId, captureId, refresh = 0, history = false, returnedOnly = false, onRevise }: {
  projectId: string; captureId?: string; refresh?: number; history?: boolean; returnedOnly?: boolean; onRevise?: () => void;
}) {
  const [data, setData] = useState<{ revisions: Revision[]; userId: string; hasMore: boolean }>();
  const [page, setPage] = useState(0);
  const [all, setAll] = useState(history);
  const [selected, select] = useState("");
  const [returning, setReturning] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const endpoint = "reviews?" + new URLSearchParams({
    projectId, page: String(page), ...(captureId ? { captureId } : { status: all ? "all" : "pending" })
  });
  const load = useCallback((signal?: AbortSignal) => api<NonNullable<typeof data>>(endpoint, { signal }), [endpoint]);
  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal).then(setData).catch((error: Error) => {
      if (!controller.signal.aborted) setError(error.message);
    });
    return () => controller.abort();
  }, [load, refresh]);
  const raw = data?.revisions.find((item) => item.id === selected);
  const rows = data?.revisions.map(revisionView) ?? [];
  const revision = rows.find((item) => item.id === selected);
  const latest = rows[0];

  async function decide(id: string, decision: "approve" | "return", reason?: string) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await api("reviews/" + id + "/" + decision, jsonRequest("POST", decision === "return" ? { reason } : {}));
      setReturning(false);
      setMessage(decision === "approve" ? "Revision approved." : "Revision returned to the engineer.");
      setData(await load());
    } catch (error) {
      setError((error as Error).message);
      if (error instanceof ApiError && error.status === 409) {
        setReturning(false);
        await load().then(setData).catch(() => {});
      }
    } finally { setBusy(false); }
  }

  if (returnedOnly) {
    if (latest?.status !== "returned") return null;
    return <details className="panel returned-snapshot" open>
      <summary><Icon name="warning" />Returned revision {latest.number} · Read-only</summary>
      <RevisionDetail revision={latest} />
    </details>;
  }

  function changePage(next: number) {
    setPage(next);
    setData(undefined);
    setError("");
    select("");
  }

  return <section className="view-stack">
    <ScreenHeading title={revision ? "Review measurement" : captureId || history ? "Revision and audit history" : "Review queue"} />
    {message && <p role="status" className="status">{message}</p>}
    {error && !returning && <p role="alert" className="error">{error}</p>}
    {!data && !error && <Processing label="Loading revisions…" />}
    {!data && error && <button className="button-secondary align-start" onClick={() => {
      setError("");
      void load().then(setData).catch((failure: Error) => setError(failure.message));
    }}>Retry loading revisions</button>}
    {data && (captureId ? <>
      {rows.length > 0 ? <RevisionHistory revisions={rows} /> : <p className="panel">No revisions to show.</p>}
      {page === 0 && latest?.status === "returned" && onRevise &&
        <button className="align-start" onClick={onRevise}>Create new revision<Icon name="arrow" /></button>}
      {rows.length > 2 && <details className="panel compact-panel"><summary>Older revisions on this page</summary>
        {rows.slice(2).map((item) => <details className="revision-extra" key={item.id}><summary>Revision {item.number} · {item.status}</summary><RevisionDetail revision={item} /></details>)}
      </details>}
    </> : revision && raw ? <>
      <button className="button-secondary align-start" disabled={busy} onClick={() => { select(""); setError(""); }}><Icon name="back" />{history ? "Back to history" : "Back to queue"}</button>
      <ContextStrip project={revision.project} location={revision.location} item={revision.item} />
      <div className="review-heading"><h2>Revision {revision.number}</h2><StatusBadge status={revision.status} /><DateStamp value={revision.submittedAt} /></div>
      <p className="fine-print">Submitted by {raw.submitted_by}</p>
      <RevisionDetail revision={revision} />
      {raw.snapshot.corrections.length > 0 && <details className="panel compact-panel"><summary>Corrections</summary><ol>{raw.snapshot.corrections.map((entry, index) =>
        <li key={index}>{entry.name} · {entry.source} · {entry.value} {entry.unit} · “{entry.evidence}”</li>)}</ol></details>}
      {revision.status === "pending" && raw.submitted_by !== data.userId && <div className="button-row review-actions">
        <button disabled={busy} onClick={() => void decide(revision.id, "approve")}><Icon name="check" />Approve revision</button>
        <button disabled={busy} className="button-outline-warning" onClick={() => { setError(""); setReturning(true); }}>Return for correction</button>
      </div>}
      {returning && <ReturnDialog busy={busy} error={error} onClose={() => { setReturning(false); setError(""); }} onSubmit={(reason) => void decide(revision.id, "return", reason)} />}
      <RevisionTimeline revisions={[revision]} />
      <details className="panel compact-panel"><summary>All revisions for this measurement</summary>
        <RevisionPanel key={raw.capture_id} projectId={projectId} captureId={raw.capture_id} />
      </details>
    </> : <>
      {!history && <div className="section-controls">
        <label>Review status<select value={all ? "all" : "pending"} onChange={(event) => { setAll(event.target.value === "all"); changePage(0); }}>
          <option value="pending">Pending review</option><option value="all">All statuses</option>
        </select></label>
      </div>}
      <RevisionTable rows={rows} open={(id) => { select(id); setError(""); setMessage(""); }} />
    </>)}
    {!revision && (page > 0 || data?.hasMore) && <div className="button-row pagination">
      <button className="button-secondary" disabled={page === 0 || !data} onClick={() => changePage(page - 1)}>Previous</button>
      <span>Page {page + 1}</span>
      <button className="button-secondary" disabled={!data?.hasMore} onClick={() => changePage(page + 1)}>Next</button>
    </div>}
  </section>;
}

export function ExportPanel({ projectId }: { projectId: string }) {
  const [lines, setLines] = useState<Line[]>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [exportId, setExportId] = useState("");
  const requestKey = useRef("");
  async function preview() {
    setBusy(true);
    setMessage("");
    setExportId("");
    requestKey.current = "";
    try { setLines((await api<{ lines: Line[] }>("exports?projectId=" + projectId)).lines); }
    catch (error) { setLines(undefined); setMessage((error as Error).message); }
    finally { setBusy(false); }
  }

  async function create() {
    if (!lines?.length) return;
    setBusy(true);
    setMessage("");
    requestKey.current ||= crypto.randomUUID();
    try {
      const saved = await api<{ id: string }>("exports", jsonRequest("POST", {
        id: projectId, key: requestKey.current, ids: lines.map((line) => line.id)
      }));
      setExportId(saved.id);
    } catch (error) { setMessage((error as Error).message); }
    finally { setBusy(false); }
  }

  return <section className="view-stack">
    <ScreenHeading title="Export measurements" />
    <div className="panel export-controls">
      <StatusBadge status="approved" />
      <button className="button-secondary" onClick={() => void preview()} disabled={busy}>Preview approved revisions</button>
      {lines && lines.length > 0 && !exportId && <button className="button-warning" onClick={() => void create()} disabled={busy}>
        <Icon name="download" />Create export snapshot
      </button>}
      {exportId && <a className="button button-warning" href={"/api/v1/exports/" + exportId} download><Icon name="download" />Download CSV</a>}
    </div>
    <p className="notice"><Icon name="check" />Only approved revisions are included.</p>
    {busy && <Processing label="Preparing export…" />}
    {message && <p className="error" role="alert">{message}</p>}
    {lines && <section className="view-stack" aria-label="CSV preview">
      <h2>CSV preview</h2>
      <ApprovedTable rows={lines.map((line) => ({
        id: line.id, number: line.revision, project: line.snapshot.project, location: line.snapshot.location,
        item: line.snapshot.boq, exact: line.snapshot.exact, approvedAt: line.approved_at
      }))} />
    </section>}
  </section>;
}
