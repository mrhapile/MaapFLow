"use client";

import { useState, type ReactNode } from "react";
import type { z } from "zod";
import { measurementUnits } from "@/lib/measurement/parser";
import type { DraftAssessment, FieldAssessment, draftMutationSchema } from "@/lib/measurement/intelligence";
import Microphone from "./microphone";

export type Mutation = z.infer<typeof draftMutationSchema>;
export type CaptureContext = { projectId: string; locationId: string; boqItemId: string };
export type Draft = {
  id: string; transcript: string; reviewedTranscript?: string; source: string; version: number; canEdit: boolean;
  context: CaptureContext; warnings: string[]; assessment: DraftAssessment;
};

function FieldEditor({ field, save, busy, speechEnabled, transcribe }: {
  field: FieldAssessment; save: (correction: Extract<Mutation, { action: "correct" }>["correction"]) => void;
  busy: boolean; speechEnabled: boolean; transcribe?: (audio: Blob, key: string) => Promise<string>;
}) {
  const [value, setValue] = useState(field.value);
  const [unit, setUnit] = useState<string>(field.unit ?? "");
  const [spoken, setSpoken] = useState("");
  const [mode, setMode] = useState<"manual" | "spoken" | null>(null);

  return <div className="field-editor">
    <div className="button-row">
      <button type="button" className="button-secondary" aria-expanded={mode === "manual"} onClick={() => setMode(mode === "manual" ? null : "manual")}>Edit {field.name}</button>
      <button type="button" className="button-secondary" aria-expanded={mode === "spoken"} onClick={() => setMode(mode === "spoken" ? null : "spoken")}>Dictate correction</button>
    </div>
    {mode === "manual" && <form className="dimension-form" onSubmit={(event) => {
      event.preventDefault();
      const selectedUnit = measurementUnits.find((item) => item === unit);
      if (selectedUnit) save({ name: field.name, source: "manual", value: value.trim(), unit: selectedUnit });
    }}>
      <label>Value<input value={value} inputMode="decimal" onChange={(event) => setValue(event.target.value)} required /></label>
      <label>Unit<select value={unit} onChange={(event) => setUnit(event.target.value)} required><option value="">Choose unit</option>
        {measurementUnits.map((item) => <option key={item}>{item}</option>)}
      </select></label>
      <button disabled={busy}>Apply correction</button>
    </form>}
    {mode === "spoken" && <form className="field-editor" onSubmit={(event) => {
      event.preventDefault();
      save({ name: field.name, source: "spoken", transcript: spoken });
    }}>
      <label>Correction transcript<textarea value={spoken} onChange={(event) => setSpoken(event.target.value)} maxLength={1000}
        placeholder={field.name + " 150 millimetres"} required /></label>
      <p className="fine-print">Dictate into this field with Wispr or your device. Include the value and unit.</p>
      {speechEnabled && transcribe && <Microphone disabled={busy} uploadLabel="Transcribe correction" onUpload={async (audio, key) => setSpoken(await transcribe(audio, key))} />}
      <button disabled={busy}>Apply spoken correction</button>
    </form>}
  </div>;
}

export default function DraftReview({ draft, busy, speechEnabled, change, reload, transcribe, online, pending, submit, quantityDetails }: {
  draft: Draft; busy: boolean; speechEnabled: boolean; change: (mutation: Mutation) => void;
  online: boolean; pending: boolean; submit: () => void;
  reload?: () => void; transcribe?: (audio: Blob, key: string) => Promise<string>;
  quantityDetails?: ReactNode;
}) {
  const { assessment, version } = draft;
  return <section className="panel draft-review">
    <div className="review-heading"><h2>Review measurement draft</h2>
      {reload && <button className="button-secondary" onClick={reload} disabled={busy || !online}>Reload draft</button>}</div>
    <details open><summary>Original transcript · {draft.source}</summary><div className="transcript">{draft.transcript}</div></details>
    {draft.reviewedTranscript !== undefined && <details open><summary>Engineer-edited transcript used for extraction</summary><div className="transcript">{draft.reviewedTranscript}</div></details>}
    {draft.warnings.filter((warning) => warning.startsWith("AI extraction")).map((warning) => <p key={warning} role="status">{warning}</p>)}
    {assessment.fields.map((field) => <section className="dimension" key={field.name + ":" + version}>
      <h3>{field.name}: {field.value ? field.value + " " + (field.unit ?? "") : "Missing"}</h3>
      {field.issue && <p className="field-issue">{field.issue}</p>}
      {field.provenance && <p className="fine-print">Source: {field.provenance.source} · “{field.provenance.evidence}”</p>}
      {field.issue && field.candidates.length > 1 && <ul>{field.candidates.map((candidate, index) => <li key={index}>“{candidate.evidence}”</li>)}</ul>}
      {draft.canEdit && !pending && <FieldEditor field={field} busy={busy} speechEnabled={speechEnabled} transcribe={transcribe}
        save={(correction) => change({ action: "correct", version, correction })} />}
    </section>)}
    {assessment.corrections.length > 0 && <details><summary>Correction history</summary><ul>
      {assessment.corrections.map((entry, index) => <li key={index}>{entry.name} · {entry.source} · {entry.value} {entry.unit} · “{entry.evidence}”</li>)}
    </ul></details>}
    {assessment.quantity && <div className="quantity"><strong>Volume {assessment.quantity.display} m³</strong>
      {quantityDetails}
      {assessment.quantity.display !== assessment.quantity.exact && <p>Exact volume {assessment.quantity.exact} m³</p>}</div>}
    {assessment.confirmed ? <p className="status" role="status">Measurement confirmed</p> : draft.canEdit && <button
      disabled={busy || !assessment.quantity || !online || pending} onClick={() => change({ action: "confirm", version })}>Confirm measurement</button>}
    {draft.canEdit && assessment.confirmed && <button disabled={busy || !online || pending} onClick={submit}>Submit for review</button>}
  </section>;
}
