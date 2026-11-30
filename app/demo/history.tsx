"use client";

import { useState, type Dispatch, type SetStateAction } from "react";
import { demoContext, reviewDemoRevision, type DemoMeasurement, type DemoRevision, type DemoRole } from "@/lib/measurement/demo-workflow";
import { Icon, ScreenHeading, StatusBadge } from "@/app/ui/presentation";
import { RevisionDetail, RevisionHistory, RevisionTable, RevisionTimeline, type RevisionView } from "@/app/ui/revisions";
import ReturnDialog from "@/app/ui/return-dialog";

export function demoRevisionView(measurement: DemoMeasurement, revision: DemoRevision): RevisionView {
  const { snapshot, decision } = revision;
  return {
    id: revision.id, project: demoContext.project, location: demoContext.location, item: demoContext.boqName + " " + demoContext.boq,
    number: revision.number, display: snapshot.assessment.quantity!.display, submittedAt: revision.submittedAt,
    status: decision?.status ?? "pending", measurement: measurement.name, reason: decision?.reason, transcript: snapshot.transcript,
    source: snapshot.source, exact: snapshot.assessment.quantity!.exact, ruleset: snapshot.assessment.rulesetVersion,
    fields: snapshot.assessment.fields.map((field) => ({ ...field, source: field.provenance?.source, evidence: field.provenance?.evidence })),
    events: [
      { id: revision.id + "-submitted", action: "submitted", actor: "Demo Engineer", at: revision.submittedAt },
      ...(decision ? [{ id: revision.id + "-reviewed", action: decision.status, actor: "Demo Reviewer", at: decision.at }] : [])
    ]
  };
}

export default function DemoHistory({ measurements, role, history, initialSelection, update, revise, canRevise, report }: {
  measurements: DemoMeasurement[];
  role: DemoRole;
  history: boolean;
  initialSelection?: string;
  update: Dispatch<SetStateAction<DemoMeasurement[]>>;
  revise: (measurement: DemoMeasurement) => void;
  canRevise: boolean;
  report: (message: string) => void;
}) {
  const [selected, select] = useState(initialSelection ?? "");
  const [filter, setFilter] = useState("all");
  const [returning, setReturning] = useState(false);
  const rows = [...measurements].reverse().flatMap((measurement) => [...measurement.revisions].reverse().map((revision) => ({
    measurement, revision, view: demoRevisionView(measurement, revision)
  })));
  const current = rows.find(({ view }) => view.id === selected);
  const latest = current?.measurement.revisions.at(-1);
  const visible = rows.filter(({ view }) => filter === "all" || view.status === filter);

  function decide(status: "approved" | "returned", reason = "") {
    if (!current) return;
    const { measurement, revision } = current;
    const at = new Date().toISOString();
    update((state) => state.map((item) => item.id === measurement.id ? reviewDemoRevision(item, revision.id, status, reason, at, role) : item));
    setReturning(false);
    report(`${measurement.name} · Revision ${revision.number} ${status}.`);
  }

  if (!current) return <section className="view-stack">
    <ScreenHeading title={history ? "Revision and audit history" : "Review queue"} />
    {!history && <div className="section-controls"><label>Review status<select value={filter} onChange={(event) => setFilter(event.target.value)}>
      <option value="all">All statuses</option><option value="pending">Pending review</option><option value="returned">Returned</option><option value="approved">Approved</option>
    </select></label></div>}
    <RevisionTable rows={visible.map(({ view }) => view)} showMeasurement open={(id) => { select(id); report(""); }} />
  </section>;

  const related = rows.filter(({ measurement }) => measurement.id === current.measurement.id).map(({ view }) => view);
  return <section className="view-stack">
    <ScreenHeading title={history ? "Revision and audit history" : "Review measurement"} />
    <button className="button-secondary align-start" onClick={() => { select(""); report(""); }}><Icon name="back" />{history ? "Back to history" : "Back to queue"}</button>
    <div className="review-heading"><h2>{current.measurement.name} · Revision {current.revision.number}</h2><StatusBadge status={current.view.status} /></div>
    {history ? <>
      <RevisionHistory revisions={related} />
      {related.length > 2 && <details className="panel compact-panel"><summary>Older revisions</summary>
        {related.slice(2).map((revision) => <details key={revision.id}><summary>Revision {revision.number} · {revision.status}</summary><RevisionDetail revision={revision} /></details>)}
      </details>}
    </> : <RevisionDetail revision={current.view} />}
    {role === "reviewer" && current.revision === latest && !latest.decision && <div className="button-row review-actions">
      <button onClick={() => decide("approved")}><Icon name="check" />Approve revision</button>
      <button className="button-outline-warning" onClick={() => setReturning(true)}>Return for correction</button>
    </div>}
    {role === "engineer" && current.revision === latest && latest.decision?.status === "returned" &&
      <button className="align-start" disabled={!canRevise} onClick={() => revise(current.measurement)}>Create new revision<Icon name="arrow" /></button>}
    {returning && <ReturnDialog busy={false} onClose={() => setReturning(false)} onSubmit={(reason) => decide("returned", reason)} />}
    {!history && <>
      <RevisionTimeline revisions={[current.view]} />
      {related.length > 1 && <details className="panel compact-panel"><summary>All revisions for this measurement</summary><RevisionHistory revisions={related} /></details>}
    </>}
  </section>;
}
