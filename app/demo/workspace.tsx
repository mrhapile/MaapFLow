"use client";

import { Brand, ContextStrip, Icon, Receipt, ScreenHeading, SlabOverview, StatusBadge, WorkflowNav } from "@/app/ui/presentation";
import { displayVolume } from "@/app/ui/measurement";
import { ApprovedTable, RevisionDetail } from "@/app/ui/revisions";
import { useState } from "react";
import { assessDraft, draftMutationSchema, resolveCorrection, type DraftAssessment } from "@/lib/measurement/intelligence";
import { parseMeasurementTranscript } from "@/lib/measurement/parser";
import { createDemoMeasurements, demoApprovedLines, demoContext, exportDemoCsv, submitDemoRevision, type DemoMeasurement, type DemoRole } from "@/lib/measurement/demo-workflow";
import DraftReview, { type Mutation } from "../workspace/draft-review";
import DemoHistory, { demoRevisionView } from "./history";

const context = { project: demoContext.project, location: demoContext.location, item: demoContext.boqName + " " + demoContext.boq };
type EngineerView = "setup" | "capture" | "draft" | "receipt" | "history";
type ReviewerView = "queue" | "history" | "export";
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
  const [engineerView, setEngineerView] = useState<EngineerView>("setup");
  const [reviewerView, setReviewerView] = useState<ReviewerView>("queue");
  const [receiptId, setReceiptId] = useState<string>();
  const [historySelection, setHistorySelection] = useState<string>();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const assessment = editor && assessDraft(parseMeasurementTranscript(editor.transcript), editor.corrections, editor.confirmed);

  function beginCapture() {
    if (!transcript.trim() || editor) return;
    setEngineerView("draft");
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
    setEngineerView("draft");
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
    setReceiptId(next.revisions.at(-1)?.id);
    setEngineerView("receipt");
    setMessage("");
  }

  const editedMeasurement = measurements.find((item) => item.id === editor?.measurementId);
  const previous = editedMeasurement?.revisions.at(-1);
  const receipt = measurements.flatMap((item) => item.revisions).find((revision) => revision.id === receiptId);
  const approved = demoApprovedLines(measurements);
  const historyProps = { measurements, role, update: setMeasurements, revise, canRevise: !editor, report: setMessage };

  function openEngineerHistory(selection?: string) {
    setHistorySelection(selection);
    setEngineerView("history");
    setMessage("");
  }

  return <main className="app-shell">
    <header className="topbar demo-topbar">
      <Brand />
      <div className="demo-controls"><span className="role-badge">Demo mode</span>
        <label className="sr-only" htmlFor="demo-role">Role</label>
        <select id="demo-role" value={role} onChange={(event) => {
          setRole(event.target.value === "reviewer" ? "reviewer" : "engineer");
          setReviewerView("queue");
          setMessage("");
          setError("");
        }}><option value="engineer">Engineer</option><option value="reviewer">Reviewer</option></select>
      </div>
    </header>
    <section className="workspace view-stack">
      {message && <p className="status" role="status">{message}</p>}
      {error && <p className="error" role="alert">{error}</p>}
      {role === "reviewer" ? <div className="reviewer-layout">
        <WorkflowNav label="Reviewer workspace">
          <button aria-current={reviewerView === "queue" ? "page" : undefined} onClick={() => { setReviewerView("queue"); setMessage(""); }}><Icon name="queue" />Queue</button>
          <button aria-current={reviewerView === "history" ? "page" : undefined} onClick={() => { setReviewerView("history"); setMessage(""); }}><Icon name="history" />History</button>
          <button aria-current={reviewerView === "export" ? "page" : undefined} onClick={() => { setReviewerView("export"); setMessage(""); }}><Icon name="download" />Export</button>
        </WorkflowNav>
        <div className="view-stack">
          <ContextStrip {...context} />
          {reviewerView === "export" ? <>
            <ScreenHeading title="Export measurements" />
            <div className="panel export-controls">
              <StatusBadge status="approved" />
              {approved.length > 0 && <a className="button button-warning" download="maapflow-approved.csv"
                href={"data:text/csv;charset=utf-8," + encodeURIComponent(exportDemoCsv(measurements))}><Icon name="download" />Download approved CSV</a>}
            </div>
            <p className="notice"><Icon name="check" />Only approved revisions are included.</p>
            <h2>CSV preview</h2>
            <ApprovedTable rows={approved.map((line) => ({
              id: line.id, number: line.revision, project: line.snapshot.project, location: line.snapshot.location, item: context.item,
              exact: line.snapshot.exact, approvedAt: line.approved_at
            }))} />
          </> : <DemoHistory key={reviewerView} {...historyProps} history={reviewerView === "history"} />}
        </div>
      </div> : engineerView === "setup" ? <div className="engineer-setup view-stack">
        <ScreenHeading title="Set up a measurement">Demo measurements stay in this tab until you reload or leave.</ScreenHeading>
        <section className="panel context-panel" aria-label="Work context">
          <ContextStrip {...context} />
          <SlabOverview />
          <button onClick={() => setEngineerView(editor ? "draft" : "capture")}><Icon name="mic" />{editor ? "Resume draft" : "Continue to capture"}<Icon name="arrow" /></button>
          <button className="button-secondary" onClick={() => openEngineerHistory()}><Icon name="history" />View history</button>
        </section>
      </div> : <div className={engineerView === "capture" ? "view-stack capture-view" : "view-stack"}>
        <div className="view-tools">
          <button className="button-secondary" onClick={() => setEngineerView("setup")}><Icon name="back" />Work setup</button>
          {(engineerView === "capture" || engineerView === "draft") &&
            <button className="button-secondary" onClick={() => openEngineerHistory()}><Icon name="history" />View history</button>}
        </div>
        <ContextStrip {...context} />
        {engineerView === "capture" && <>
          <ScreenHeading title="New measurement" />
          <form className="panel capture-panel" onSubmit={(event) => { event.preventDefault(); beginCapture(); }}>
            <div className="input-tabs" role="group" aria-label="Input source">
              <button type="button" className="tab active" aria-pressed="true"><Icon name="keyboard" />Type</button>
              <button type="button" className="tab" disabled><Icon name="mic" />Wispr dictation</button>
              <button type="button" className="tab" disabled><Icon name="record" />Record</button>
            </div>
            <label htmlFor="demo-transcript">Original transcript</label>
            <textarea id="demo-transcript" value={transcript} onChange={(event) => setTranscript(event.target.value)}
              maxLength={10000} placeholder={example} disabled={Boolean(editor)} required />
            <div className="button-row">
              <button disabled={Boolean(editor) || !transcript.trim()}><Icon name="layers" />Extract measurement</button>
              <button type="button" className="button-secondary" disabled={Boolean(editor)} onClick={() => setTranscript(example)}>Use example</button>
            </div>
            <p className="fine-print">The demo uses typed input. Microphone transcription and AI extraction require provider setup.</p>
          </form>
        </>}
        {engineerView === "draft" && editor && assessment && <>
          {previous && editedMeasurement && <details className="panel returned-snapshot" open>
            <summary><Icon name="warning" />Returned revision {previous.number} · Read-only</summary>
            <RevisionDetail revision={demoRevisionView(editedMeasurement, previous)} />
          </details>}
          <DraftReview key={editor.measurementId} draft={{ id: editor.measurementId, transcript: editor.transcript, version: editor.version,
            source: "typed", canEdit: true, context: { projectId: "riverside-tower", locationId: "level-2", boqItemId: demoContext.boq },
            warnings: [], assessment }} busy={false} speechEnabled={false} online pending={false} change={change} submit={submit} />
          <button className="button-secondary align-start" onClick={() => {
            setEditor(undefined); setError(""); setMessage(""); setEngineerView("capture");
          }}>Discard draft</button>
        </>}
        {engineerView === "receipt" && receipt?.snapshot.assessment.quantity && <Receipt revision={receipt.number}
          display={displayVolume(receipt.snapshot.assessment.quantity.display)} onHistory={() => openEngineerHistory(receipt.id)}
          onCapture={() => setEngineerView("capture")} />}
        {engineerView === "history" && <DemoHistory {...historyProps} history initialSelection={historySelection} />}
      </div>}
    </section>
  </main>;
}
