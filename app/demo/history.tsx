"use client";

import { useState, type Dispatch, type SetStateAction } from "react";
import { reviewDemoRevision, type DemoMeasurement, type DemoRevision, type DemoRole } from "@/lib/measurement/demo-workflow";
import DemoFormula from "./formula";

function ReviewActions({ decide }: { decide: (status: "approved" | "returned", reason: string) => void }) {
  const [returning, setReturning] = useState(false);
  const [reason, setReason] = useState("");

  return <div>
    <div className="button-row">
      <button onClick={() => decide("approved", "")} disabled={returning}>Approve revision</button>
      <button className="button-secondary" aria-expanded={returning} onClick={() => setReturning(!returning)}>Return for correction</button>
    </div>
    {returning && <form className="field-editor demo-return" onSubmit={(event) => {
      event.preventDefault();
      if (reason.trim()) decide("returned", reason);
    }}>
      <label>Return reason<textarea required maxLength={1000} value={reason} onChange={(event) => setReason(event.target.value)} /></label>
      <button disabled={!reason.trim()}>Return revision</button>
    </form>}
  </div>;
}

function RevisionDetails({ revision, children }: { revision: DemoRevision; children?: React.ReactNode }) {
  const { snapshot, decision } = revision;
  const status = decision?.status ?? "pending";
  return <details className="demo-revision">
    <summary><strong>Revision {revision.number}</strong><span className={`demo-status demo-status-${status}`}>{status}</span></summary>
    <p className="fine-print">Original transcript · {snapshot.source}</p>
    <p className="transcript">{snapshot.transcript}</p>
    <DemoFormula assessment={snapshot.assessment} />
    {snapshot.assessment.corrections.length > 0 && <ul className="fine-print">{snapshot.assessment.corrections.map((item, index) =>
      <li key={index}>{item.name} · {item.evidence} · {item.source}</li>)}</ul>}
    {decision?.reason && <p>Return reason · {decision.reason}</p>}
    <ol className="demo-audit fine-print" aria-label="Audit events">
      <li>Submitted by Demo Engineer · <time dateTime={revision.submittedAt}>{revision.submittedAt.replace("T", " ").slice(0, 16)} UTC</time></li>
      {decision && <li>{status === "approved" ? "Approved" : "Returned"} by Demo Reviewer · <time dateTime={decision.at}>{decision.at.replace("T", " ").slice(0, 16)} UTC</time></li>}
    </ol>
    {children}
  </details>;
}

export default function DemoHistory({ measurements, role, update, revise, canRevise, report }: {
  measurements: DemoMeasurement[];
  role: DemoRole;
  update: Dispatch<SetStateAction<DemoMeasurement[]>>;
  revise: (measurement: DemoMeasurement) => void;
  canRevise: boolean;
  report: (message: string) => void;
}) {
  return <section className="panel draft-review" aria-labelledby="demo-history-heading">
    <h2 id="demo-history-heading">{role === "reviewer" ? "Review queue and history" : "Measurement history"}</h2>
    {[...measurements].reverse().map((measurement) => {
      const latest = measurement.revisions.at(-1);
      return <article className="demo-measurement" key={measurement.id} aria-label={measurement.name}>
        <h3>{measurement.name}</h3>
        {[...measurement.revisions].reverse().map((revision) => <RevisionDetails key={revision.id} revision={revision}>
          {role === "reviewer" && revision === latest && !revision.decision && <ReviewActions decide={(status, reason) => {
            const at = new Date().toISOString();
            update((current) => current.map((item) => item.id === measurement.id ? reviewDemoRevision(item, revision.id, status, reason, at, role) : item));
            report(`${measurement.name} · Revision ${revision.number} ${status}.`);
          }} />}
          {role === "engineer" && revision === latest && revision.decision?.status === "returned" &&
            <button className="button-secondary" disabled={!canRevise} onClick={() => revise(measurement)}>Create new revision</button>}
        </RevisionDetails>)}
      </article>;
    })}
  </section>;
}
