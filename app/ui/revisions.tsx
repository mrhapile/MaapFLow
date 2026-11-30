import { Calculation, displayVolume, StructuredMeasurement, Transcript, type ReviewDimension } from "./measurement";
import { Icon, StatusBadge } from "./presentation";

export type RevisionSummary = {
  id: string;
  project: string;
  location: string;
  item: string;
  number: number;
  display: string;
  submittedAt: string;
  status: string;
  measurement?: string;
};
export type RevisionView = RevisionSummary & {
  transcript: string;
  reviewed?: string;
  source: string;
  exact: string;
  ruleset: string;
  fields: ReviewDimension[];
  reason?: string | null;
  events: { id: string; action: string; actor: string; at: string }[];
};

export function DateStamp({ value }: { value: string }) {
  return <time dateTime={value}>{new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(value))}</time>;
}

export function RevisionTable({ rows, open, showMeasurement = false }: {
  rows: RevisionSummary[]; open: (id: string) => void; showMeasurement?: boolean;
}) {
  if (!rows.length) return <p className="panel" role="status">No revisions to show.</p>;
  return <div className="table-scroll">
    <table>
      <caption className="sr-only">Measurement revisions</caption>
      <thead><tr>{showMeasurement && <th scope="col">Measurement</th>}<th scope="col">Project</th><th scope="col">Location</th><th scope="col">BOQ item</th><th scope="col">Revision</th><th scope="col">Quantity</th><th scope="col">Submitted</th><th scope="col">Status</th><th scope="col"><span className="sr-only">Action</span></th></tr></thead>
      <tbody>{rows.map((row) => <tr key={row.id}>
        {showMeasurement && <td>{row.measurement}</td>}
        <td>{row.project}</td><td>{row.location}</td><td>{row.item}</td><td>REV-{String(row.number).padStart(3, "0")}</td>
        <td className="table-quantity">{displayVolume(row.display)} m³</td><td><DateStamp value={row.submittedAt} /></td>
        <td><StatusBadge status={row.status} /></td>
        <td><button className="button-secondary" aria-label={`Open revision ${row.number} for ${row.measurement ?? row.item}`} onClick={() => open(row.id)}>Open<Icon name="arrow" /></button></td>
      </tr>)}</tbody>
    </table>
  </div>;
}

export function RevisionDetail({ revision }: { revision: RevisionView }) {
  return <div className="view-stack">
    {revision.reason && <p className="notice warning"><Icon name="warning" /><span><strong>Returned for correction</strong><br />{revision.reason}</span></p>}
    <div className="review-grid">
      <Transcript transcript={revision.transcript} source={revision.source} reviewed={revision.reviewed} />
      <StructuredMeasurement fields={revision.fields} />
    </div>
    <Calculation fields={revision.fields} display={revision.display} exact={revision.exact} />
    <p className="fine-print">Ruleset {revision.ruleset}</p>
  </div>;
}

export function RevisionTimeline({ revisions }: { revisions: RevisionView[] }) {
  const timeline = revisions.flatMap((revision) => revision.events.map((event) => ({ ...event, revision: revision.number })))
    .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime() || a.revision - b.revision);
  return <section className="measurement-card timeline">
    <header><Icon name="history" /><h3>Audit timeline</h3></header>
    <ol>{timeline.map((event) => <li key={event.id} data-status={event.action}>
      <strong>Revision {event.revision} · {event.action}</strong>
      <time dateTime={event.at}>{event.at.replace("T", " ").slice(0, 16)} UTC</time>
      <span>{event.actor}</span>
    </li>)}</ol>
  </section>;
}

export function RevisionHistory({ revisions }: { revisions: RevisionView[] }) {
  return <div className="history-grid">
    <RevisionTimeline revisions={revisions} />
    <section className="view-stack" aria-label="Revision comparison">
      <h2>Revision comparison</h2>
      <div className="comparison-grid">
        {revisions.slice(0, 2).map((revision) => <article className="panel compact-panel view-stack" key={revision.id}>
          <div className="review-heading"><h3>Revision {revision.number}</h3><StatusBadge status={revision.status} /></div>
          <RevisionDetail revision={revision} />
        </article>)}
      </div>
    </section>
  </div>;
}

export function ApprovedTable({ rows }: { rows: { id: string; project: string; location: string; item: string; number: number; exact: string; approvedAt: string }[] }) {
  if (!rows.length) return <p className="panel" role="status">No approved revisions to export.</p>;
  return <div className="table-scroll">
    <table>
      <caption className="sr-only">Approved revisions in this export</caption>
      <thead><tr><th scope="col">Project</th><th scope="col">Location</th><th scope="col">BOQ item</th><th scope="col">Revision</th><th scope="col">Exact quantity (m³)</th><th scope="col">Approved</th></tr></thead>
      <tbody>{rows.map((row) => <tr key={row.id}>
        <td>{row.project}</td><td>{row.location}</td><td>{row.item}</td>
        <td>REV-{String(row.number).padStart(3, "0")}</td><td className="table-quantity">{row.exact}</td><td><DateStamp value={row.approvedAt} /></td>
      </tr>)}</tbody>
    </table>
  </div>;
}
