"use client";

import Link from "next/link";
import { useState } from "react";
import { assessDraft, draftMutationSchema, resolveCorrection, type DraftAssessment } from "@/lib/measurement/intelligence";
import { parseMeasurementTranscript } from "@/lib/measurement/parser";
import { createDemoMeasurements, demoContext, exportDemoCsv, submitDemoRevision, type DemoMeasurement, type DemoRole } from "@/lib/measurement/demo-workflow";
import DraftReview, { type Mutation } from "../workspace/draft-review";
import DemoFormula from "./formula";
import DemoHistory from "./history";

const example = "Length 5 m, width 4 m, thickness 15";
type Editor = {
  measurementId: string;
  transcript: string;
  corrections: DraftAssessment["corrections"];
  confirmed: boolean;
  version: number;
};

export default function DemoWorkspace() {
  const [role, setRole] = useState<DemoRole>("engineer");
  const [measurements, setMeasurements] = useState(createDemoMeasurements);
  const [transcript, setTranscript] = useState("");
  const [editor, setEditor] = useState<Editor>();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const assessment = editor && assessDraft(parseMeasurementTranscript(editor.transcript), editor.corrections, editor.confirmed);

  function beginCapture() {
    if (!transcript.trim() || editor) return;
    setEditor({ measurementId: crypto.randomUUID(), transcript, corrections: [], confirmed: false, version: 0 });
    setMessage("");
    setError("");
  }

  function change(mutation: Mutation) {
    if (!editor || !assessment || mutation.version !== editor.version) return;
    setError("");
    const parsed = draftMutationSchema.safeParse(mutation);
    if (!parsed.success) return setError("Enter a valid dimension value and unit.");
    const version = editor.version + 1;
    if (parsed.data.action === "confirm") {
      if (assessment.quantity) setEditor({ ...editor, confirmed: true, version });
      return;
    }
    const correction = resolveCorrection(parsed.data.correction);
    if (!correction) return setError("Enter one dimension with an explicit unit.");
    if (editor.corrections.length >= 100) return setError("This draft has reached the correction limit.");
    setEditor({ ...editor, corrections: [...editor.corrections, correction], confirmed: false, version });
  }

  function revise(measurement: DemoMeasurement) {
    const latest = measurement.revisions.at(-1);
    if (editor || latest?.decision?.status !== "returned") return;
    const { transcript, assessment } = latest.snapshot;
    setEditor({ measurementId: measurement.id, transcript, corrections: assessment.corrections, confirmed: false, version: 0 });
    setMessage(`Correcting ${measurement.name} after revision ${latest.number}.`);
    setError("");
  }

  function submit() {
    if (!editor || !assessment) return;
    const existing = measurements.find((item) => item.id === editor.measurementId);
    const measurement = existing ?? { id: editor.measurementId, name: `Measurement ${measurements.length + 1}`, revisions: [] };
    const next = submitDemoRevision(measurement, { transcript: editor.transcript, source: "typed", assessment },
      crypto.randomUUID(), new Date().toISOString(), role);
    if (next === measurement) return;
    setMeasurements(existing ? measurements.map((item) => item.id === next.id ? next : item) : [...measurements, next]);
    setEditor(undefined);
    setTranscript("");
    setMessage(`${next.name} · Revision ${next.revisions.length} submitted for review.`);
  }

  return <main className="app-shell">
    <header className="topbar demo-topbar">
      <Link className="brand" href="/">maap<span>flow</span></Link>
      <div className="demo-controls"><span className="role-badge">Demo mode</span>
        <label htmlFor="demo-role">Role</label>
        <select id="demo-role" value={role} onChange={(event) => {
          setRole(event.target.value === "reviewer" ? "reviewer" : "engineer");
          setMessage("");
          setError("");
        }}><option value="engineer">Engineer</option><option value="reviewer">Reviewer</option></select>
      </div>
    </header>
    <section className="workspace">
      <div className="welcome"><div><h1>{role === "engineer" ? "Capture a measurement" : "Review measurements"}</h1>
        <p className="muted">Demo measurements stay in this tab until you reload or leave.</p></div></div>
      <div className="capture-grid">
        <section className="panel context-panel" aria-labelledby="demo-context-heading">
          <h2 id="demo-context-heading">Work context</h2>
          <dl className="demo-context">
            <dt>Project</dt><dd>{demoContext.project}</dd>
            <dt>Location</dt><dd>{demoContext.location}</dd>
            <dt>BOQ item</dt><dd>{demoContext.boqName} {demoContext.boq}</dd>
          </dl>
        </section>
        {role === "engineer" ? <form className="panel capture-panel" onSubmit={(event) => { event.preventDefault(); beginCapture(); }}>
          <h2>Typed transcript</h2>
          <label htmlFor="demo-transcript">Original transcript</label>
          <textarea id="demo-transcript" value={transcript} onChange={(event) => setTranscript(event.target.value)}
            maxLength={10000} placeholder={example} disabled={Boolean(editor)} required />
          <div className="button-row">
            <button disabled={Boolean(editor) || !transcript.trim()}>Save draft</button>
            <button type="button" className="button-secondary" disabled={Boolean(editor)} onClick={() => setTranscript(example)}>Use example</button>
          </div>
          <p className="fine-print">Microphone transcription · Key not set<br />AI extraction · Key not set</p>
        </form> : <section className="panel capture-panel">
          <h2>Approved CSV export</h2>
          <p className="muted">Download quantities from approved revisions for this project.</p>
          <a className="demo-download" download="maapflow-approved.csv" href={"data:text/csv;charset=utf-8," + encodeURIComponent(exportDemoCsv(measurements))}>Download approved CSV</a>
        </section>}
      </div>
      {message && <p className="status" role="status">{message}</p>}
      {error && <p className="error" role="alert">{error}</p>}
      {role === "engineer" && editor && assessment && <>
        <DraftReview key={editor.measurementId} draft={{ id: editor.measurementId, transcript: editor.transcript, version: editor.version,
          source: "typed", canEdit: true, context: { projectId: "riverside-tower", locationId: "level-2", boqItemId: demoContext.boq },
          warnings: [], assessment }} busy={false} speechEnabled={false} online pending={false} change={change} submit={submit}
          quantityDetails={<DemoFormula assessment={assessment} />} />
        <button className="button-secondary demo-discard" onClick={() => { setEditor(undefined); setError(""); setMessage(""); }}>Discard draft</button>
      </>}
      <DemoHistory key={role} role={role} measurements={measurements} update={setMeasurements} revise={revise}
        canRevise={!editor} report={setMessage} />
    </section>
  </main>;
}
