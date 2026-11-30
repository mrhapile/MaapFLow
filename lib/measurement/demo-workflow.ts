import { approvedCsv } from "./csv";
import { assessDraft, type DraftAssessment } from "./intelligence";
import { parseMeasurementTranscript } from "./parser";

export const demoContext = { project: "Riverside Tower", location: "Level 2", boq: "S-101", boqName: "RCC Slab" };
export type DemoRole = "engineer" | "reviewer";
type Decision = { status: "approved" | "returned"; at: string; reason: string; actor: "reviewer" };
type Snapshot = {
  transcript: string;
  source: "typed";
  assessment: DraftAssessment;
};
export type DemoRevision = {
  id: string;
  number: number;
  submittedAt: string;
  submittedBy: "engineer";
  snapshot: Snapshot;
  decision?: Decision;
};
export type DemoMeasurement = { id: string; name: string; revisions: DemoRevision[] };

export function submitDemoRevision(measurement: DemoMeasurement, input: Snapshot, id: string, at: string, role: DemoRole) {
  const latest = measurement.revisions.at(-1);
  if (role !== "engineer" || !input.assessment.confirmed || !input.assessment.quantity ||
    (latest && latest.decision?.status !== "returned")) return measurement;

  const revision: DemoRevision = {
    id, number: (latest?.number ?? 0) + 1, submittedAt: at, submittedBy: role,
    snapshot: structuredClone(input)
  };
  return { ...measurement, revisions: [...measurement.revisions, revision] };
}

export function reviewDemoRevision(measurement: DemoMeasurement, id: string, status: Decision["status"], reason: string, at: string, role: DemoRole) {
  const latest = measurement.revisions.at(-1);
  const trimmed = reason.trim();
  if (role !== "reviewer" || !latest || latest.id !== id || latest.decision ||
    (status === "returned" && (!trimmed || trimmed.length > 1000))) return measurement;

  const decision: Decision = { status, at, reason: status === "returned" ? trimmed : "", actor: role };
  return { ...measurement, revisions: [...measurement.revisions.slice(0, -1), { ...latest, decision }] };
}

export function createDemoMeasurements(): DemoMeasurement[] {
  const submittedAt = "2026-11-27T09:00:00Z";
  const reviewedAt = "2026-11-27T10:00:00Z";
  const seeds = [
    { name: "Slab A", transcript: "Length 5 m, width 4 m, thickness 15 cm" },
    { name: "Slab B", transcript: "Length 6 m, width 3 m, thickness 12 cm" },
    { name: "Slab C", transcript: "Length 4 m, width 4 m, thickness 10 cm" }
  ];

  return seeds.map(({ name, transcript }, index) => {
    const id = `dc000000-0000-4000-8000-00000000000${index + 1}`;
    const assessment = assessDraft(parseMeasurementTranscript(transcript), [], true);
    const measurement = submitDemoRevision({ id, name, revisions: [] }, { transcript, source: "typed", assessment }, id, submittedAt, "engineer");
    if (index === 1) return reviewDemoRevision(measurement, id, "returned", "Verify the slab thickness.", reviewedAt, "reviewer");
    if (index === 2) return reviewDemoRevision(measurement, id, "approved", "", reviewedAt, "reviewer");
    return measurement;
  });
}

export function demoApprovedLines(measurements: DemoMeasurement[]) {
  return measurements.flatMap(({ revisions }) => revisions.flatMap((revision) => {
    const { assessment } = revision.snapshot;
    if (revision.decision?.status !== "approved" || !assessment.quantity) return [];
    return [{ id: revision.id, revision: revision.number, submitted_at: revision.submittedAt,
      approved_at: revision.decision.at, snapshot: { ...demoContext, exact: assessment.quantity.exact, ruleset: assessment.rulesetVersion } }];
  }));
}

export function exportDemoCsv(measurements: DemoMeasurement[]) {
  return approvedCsv(demoApprovedLines(measurements));
}
