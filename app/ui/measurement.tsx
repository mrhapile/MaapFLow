import { Icon } from "./presentation";

type Dimension = { name: string; value: string; unit: string | null; metres: string | null };
export type ReviewDimension = Dimension & { evidence?: string; source?: string };

export function displayVolume(value: string) {
  const [whole, fraction = ""] = value.split(".");
  return whole + "." + fraction.padEnd(3, "0");
}

export function Calculation({ fields, display, exact }: { fields: Dimension[]; display: string; exact: string }) {
  return <section className="calculation" aria-label="Calculation">
    <header><Icon name="cube" /><h3>Calculation</h3></header>
    <div className="calculation-body">
      <p><span className="field-caption">Rectangular volume</span><strong>V = L × W × T</strong></p>
      <p><span className="field-caption">Dimensions in metres</span><strong>{fields.map((field) => field.metres + " m").join(" × ")}</strong></p>
      <p><span className="field-caption">Exact volume</span><strong>{exact} m³</strong></p>
      <p className="volume-display"><span className="field-caption">Volume</span><strong>{displayVolume(display)} m³</strong></p>
    </div>
  </section>;
}

export function Transcript({ transcript, source, reviewed, evidence }: {
  transcript: string; source: string; reviewed?: string; evidence?: string;
}) {
  const index = evidence ? transcript.toLowerCase().indexOf(evidence.toLowerCase()) : -1;
  const end = index + (evidence?.length ?? 0);
  return <section className="measurement-card transcript-card">
    <header><Icon name="file" /><h3>Original transcript</h3><span className="role-badge">{source}</span></header>
    <p className="transcript">{index >= 0 ? <>{transcript.slice(0, index)}<mark>{transcript.slice(index, end)}</mark>{transcript.slice(end)}</> : transcript}</p>
    {reviewed !== undefined && <details><summary>Engineer-edited transcript</summary><p className="transcript">{reviewed}</p></details>}
  </section>;
}

export function StructuredMeasurement({ fields }: { fields: ReviewDimension[] }) {
  return <section className="measurement-card">
    <header><Icon name="layers" /><h3>Structured measurement</h3></header>
    <dl className="review-fields">{fields.map((field) => <div key={field.name}>
      <dt>{field.name}</dt><dd><strong>{field.value} {field.unit}</strong>
        {field.unit !== "m" && field.metres !== null && <span className="field-caption">{field.metres} m</span>}
        {field.evidence && <span className="field-caption">{field.source} · “{field.evidence}”</span>}
      </dd>
    </div>)}</dl>
  </section>;
}
