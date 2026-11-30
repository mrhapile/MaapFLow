import Link from "next/link";
import type { ReactNode } from "react";

const paths = {
  building: "M3 21h18M5 21V7l9-4v18m0-13 5 2v11M8 9v1m3-2v1m-3 4v1m3-2v1m-3 4v1m3-2v1m5-4v1m0 3v1",
  layers: "m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5",
  cube: "m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Zm-8 4.5 8 4.5 8-4.5M12 12v9",
  mic: "M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0V5ZM5 11a7 7 0 0 0 14 0m-7 7v4m-4 0h8",
  keyboard: "M3 6h18v12H3zM6 10h1m3 0h1m3 0h1m3 0h1M7 14h10",
  record: "M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18Zm0 6a3 3 0 1 1 0 6 3 3 0 0 1 0-6Z",
  check: "m5 12 4 4L19 6",
  arrow: "M4 12h15m-6-6 6 6-6 6",
  back: "M20 12H5m6-6-6 6 6 6",
  history: "M3 12a9 9 0 1 1 2.5 6.2M3 7v5h5m4-5v5l3 2",
  queue: "M8 6h13M8 12h13M8 18h13M3 6h1m-1 6h1m-1 6h1",
  download: "M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5",
  warning: "M12 8v5m0 3v1M3 20h18L12 4 3 20Z",
  file: "M6 3h8l4 4v14H6V3Zm8 0v5h4M9 12h6m-6 4h6",
  key: "M14 13a5 5 0 1 0-3-3l-7 7v3h3l2-2v-2h2l3-3Z",
} as const;

export function Icon({ name }: { name: keyof typeof paths }) {
  return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>;
}

export function Brand() {
  return <Link className="brand" href="/"><span className="brand-mark" aria-hidden="true"><i /><i /><i /><i /><i /><i /><i /><i /><i /></span>MaapFlow</Link>;
}

export function ScreenHeading({ title, children }: { title: string; children?: ReactNode }) {
  return <header className="screen-heading"><div><h1>{title}</h1>{children && <p className="muted">{children}</p>}</div></header>;
}

export type ContextLabels = { project: string; location?: string; item?: string };

export function ContextStrip({ project, location, item }: ContextLabels) {
  return <dl className="context-strip" aria-label="Work context">
    <div><Icon name="building" /><dt>Project</dt><dd>{project}</dd></div>
    {location && <div><Icon name="layers" /><dt>Location</dt><dd>{location}</dd></div>}
    {item && <div><Icon name="cube" /><dt>BOQ item</dt><dd>{item}</dd></div>}
  </dl>;
}

export function SlabOverview() {
  return <div className="slab-overview">
    <svg aria-hidden="true" viewBox="0 0 164 90" fill="none">
      <path d="M25 49 63 24h76l-35 25H25Z" fill="#d4e9e6" stroke="#127775" strokeWidth="2" />
      <path d="M25 49v14h79V49m0 14 35-25V24" fill="#add5d0" stroke="#127775" strokeWidth="2" />
      <path d="M17 49v14m8 8h79m9-2 31-23" stroke="#b85d24" strokeWidth="1.5" />
      <g fill="#18333e" fontSize="10" fontWeight="700"><text x="8" y="60">T</text><text x="64" y="85">L</text><text x="136" y="64">W</text></g>
    </svg>
    <div><strong>Rectangular slab · m³</strong><p className="muted">Capture length, width, and thickness to calculate concrete volume.</p></div>
  </div>;
}

export function StatusBadge({ status }: { status: string }) {
  const label = status === "approve" ? "approved" : status === "return" ? "returned" : status;
  return <span className="status-badge" data-status={label}>{label}</span>;
}

export function WorkflowNav({ label, children }: { label: string; children: ReactNode }) {
  return <nav className="workflow-nav" aria-label={label}>{children}</nav>;
}

export function Receipt({ revision, display, onHistory, onCapture }: {
  revision: number; display: string; onHistory: () => void; onCapture: () => void;
}) {
  return <section className="panel receipt" aria-labelledby="receipt-title">
    <span className="receipt-check"><Icon name="check" /></span>
    <h1 id="receipt-title">Submitted for review</h1>
    <div className="receipt-meta"><span className="role-badge">Revision {revision}</span><StatusBadge status="pending" /></div>
    <p className="muted">An independent reviewer will check this measurement.</p>
    <p className="receipt-quantity">{display} m³</p>
    <button onClick={onHistory}><Icon name="history" />View history</button>
    <button className="button-secondary" onClick={onCapture}><Icon name="mic" />Capture another</button>
  </section>;
}

export function Processing({ label }: { label: string }) {
  return <div className="processing" role="status"><span className="spinner" aria-hidden="true" /><strong>{label}</strong></div>;
}
