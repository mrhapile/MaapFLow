"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { z } from "zod";
import type { exportLine } from "@/lib/measurement/csv";
import { api, ApiError, jsonRequest } from "./api";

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

export function RevisionPanel({ projectId, captureId, refresh = 0 }: { projectId: string; captureId?: string; refresh?: number }) {
  const [data, setData] = useState<{ revisions: Revision[]; userId: string; hasMore: boolean }>();
  const [page, setPage] = useState(0);
  const [all, setAll] = useState(false);
  const [selected, select] = useState("");
  const [returning, setReturning] = useState(false);
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const endpoint = "reviews?" + new URLSearchParams({
    projectId, page: String(page), ...(captureId ? { captureId } : { status: all ? "all" : "pending" })
  });
  const load = useCallback((signal?: AbortSignal) => api<NonNullable<typeof data>>(endpoint, { signal }), [endpoint]);
  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal).then(setData).catch((error: Error) => {
      if (!controller.signal.aborted) setMessage(error.message);
    });
    return () => controller.abort();
  }, [load, refresh]);
  const revision = data?.revisions.find((item) => item.id === selected);
  const status = (item: Revision) => item.review_events?.decision ?? "pending";

  async function decide(id: string, decision: "approve" | "return") {
    setBusy(true);
    setMessage("");
    try {
      await api("reviews/" + id + "/" + decision, jsonRequest("POST", decision === "return" ? { reason } : {}));
      setReturning(false);
      setReason("");
      setMessage(decision === "approve" ? "Revision approved." : "Revision returned to the engineer.");
      setData(await load());
    } catch (error) {
      setMessage((error as Error).message);
      if (error instanceof ApiError && error.status === 409) await load().then(setData).catch(() => {});
    } finally { setBusy(false); }
  }

  return <section className="panel draft-review">
    <h2>{captureId ? "Revision history" : "Review queue"}</h2>
    {!captureId && <label className="check-label"><input type="checkbox" checked={all} disabled={busy} onChange={(event) => {
      setPage(0); setAll(event.target.checked); setData(undefined); select("");
    }} /> Include completed reviews</label>}
    {message && <p role="status">{message}</p>}
    {!data ? (message ? null : <p>Loading revisions…</p>) : data.revisions.length === 0 ? <p>No revisions to show.</p> :
      <ul>{data.revisions.map((item) => <li key={item.id}><button className="button-secondary" aria-pressed={selected === item.id} disabled={busy}
        onClick={() => { select(item.id); setReturning(false); setReason(""); setMessage(""); }}>
        {item.snapshot.location} · {item.snapshot.boq} · Revision {item.revision} · {status(item)}
      </button></li>)}</ul>}
    {(page > 0 || data?.hasMore) && <div className="button-row">
      <button disabled={busy || page === 0} onClick={() => { setPage(page - 1); setData(undefined); select(""); }}>Previous</button>
      <button disabled={busy || !data?.hasMore} onClick={() => { setPage(page + 1); setData(undefined); select(""); }}>Next</button>
    </div>}
    {revision && <article>
      <h3>{revision.snapshot.boqName} · Revision {revision.revision}</h3>
      <p>{revision.snapshot.project} · {revision.snapshot.location} · {status(revision)}</p>
      <p>Submitted {new Date(revision.submitted_at).toLocaleString()}</p>
      <details open><summary>Original transcript · {revision.snapshot.source}</summary><p className="transcript">{revision.snapshot.transcript}</p></details>
      {revision.snapshot.sourceMetadata.reviewedTranscript !== undefined && <details open><summary>Reviewed transcript</summary>
        <p className="transcript">{revision.snapshot.sourceMetadata.reviewedTranscript}</p></details>}
      <ul>{revision.snapshot.fields.map((field) => <li key={field.name}>
        {field.name} {field.value} {field.unit} ({field.metres} m) · {field.source} · “{field.evidence}”
      </li>)}</ul>
      {revision.snapshot.corrections.length > 0 && <details><summary>Corrections</summary><ol>{revision.snapshot.corrections.map((entry, index) =>
        <li key={index}>{entry.name} · {entry.source} · {entry.value} {entry.unit} · “{entry.evidence}”</li>)}</ol></details>}
      <p><strong>Volume {revision.snapshot.display} m³</strong> · Exact {revision.snapshot.exact} m³ · {revision.snapshot.ruleset}</p>
      {revision.review_events?.reason && <p>Return reason · {revision.review_events.reason}</p>}
      <details><summary>Audit events</summary><ol>{[...revision.audit_events].sort((a, b) =>
        a.id - b.id).map((event) => <li key={event.action}>
        {event.action} · {new Date(event.created_at).toLocaleString()} · Actor {event.actor_id}
      </li>)}</ol></details>
      {!captureId && status(revision) === "pending" && revision.submitted_by !== data?.userId && <>
        <div className="button-row">
          <button disabled={busy || returning} onClick={() => void decide(revision.id, "approve")}>Approve revision</button>
          <button disabled={busy} aria-expanded={returning} className="button-secondary" onClick={() => setReturning(!returning)}>Return for correction</button>
        </div>
        {returning && <form onSubmit={(event) => { event.preventDefault(); void decide(revision.id, "return"); }}>
          <label>Return reason<textarea required maxLength={1000} value={reason} onChange={(event) => setReason(event.target.value)} /></label>
          <button disabled={busy || !reason.trim()}>Return revision</button>
        </form>}
      </>}
      {!captureId && <details><summary>All revisions for this measurement</summary>
        <RevisionPanel key={revision.capture_id} projectId={projectId} captureId={revision.capture_id} />
      </details>}
    </article>}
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

  return <section className="panel draft-review">
    <h2>Approved CSV export</h2>
    <button className="button-secondary" onClick={() => void preview()} disabled={busy}>Preview approved revisions</button>
    {message && <p role="status">{message}</p>}
    {lines && (lines.length ? <>
      <p>{lines.length} approved {lines.length === 1 ? "revision" : "revisions"}</p>
      <div className="table-scroll"><table><caption>Approved revisions in this export</caption>
        <thead><tr><th>Location</th><th>BOQ code</th><th>Revision</th><th>Exact volume (m³)</th></tr></thead>
        <tbody>{lines.map((line) => <tr key={line.id}><td>{line.snapshot.location}</td><td>{line.snapshot.boq}</td>
          <td>{line.revision}</td><td>{line.snapshot.exact}</td></tr>)}</tbody></table></div>
      <button onClick={() => void create()} disabled={busy || Boolean(exportId)}>Create export snapshot</button>
      {exportId && <p><a href={"/api/v1/exports/" + exportId} download>Download CSV</a></p>}
    </> : <p role="status">No approved revisions to export.</p>)}
  </section>;
}
