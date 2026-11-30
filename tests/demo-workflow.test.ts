import { afterEach, describe, expect, it, vi } from "vitest";
import { createDemoMeasurements, demoApprovedLines, exportDemoCsv, reviewDemoRevision, submitDemoRevision } from "@/lib/measurement/demo-workflow";
import { isDemoAvailable } from "@/lib/supabase/demo-config";

const at = "2026-11-30T12:00:00Z";

describe("isolated demo workflow", () => {
  it("allows the demo alongside configured sign-in on the development server", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("MAAPFLOW_DEMO", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "public-placeholder");
    expect(isDemoAvailable()).toBe(true);
  });

  it("requires opt-in and absent Supabase configuration in a production build", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("MAAPFLOW_DEMO", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "");
    expect(isDemoAvailable()).toBe(false);
    vi.stubEnv("MAAPFLOW_DEMO", "1");
    expect(isDemoAvailable()).toBe(true);
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "public-placeholder");
    expect(isDemoAvailable()).toBe(false);
  });

  it("seeds all states and exports approved revisions only", () => {
    const measurements = createDemoMeasurements();
    const [pending, returned, approved] = measurements.map(({ revisions }) => revisions[0]);
    expect([pending, returned, approved].map(({ decision }) => decision?.status ?? "pending")).toEqual(["pending", "returned", "approved"]);
    const preview = demoApprovedLines(measurements);
    expect(preview).toHaveLength(1);
    expect(preview[0]).toMatchObject({ id: approved.id, revision: approved.number, snapshot: { exact: "1.6" } });
    const csv = exportDemoCsv(measurements);
    expect(csv).toContain(approved.id);
    expect(csv).not.toContain(pending.id);
    expect(csv).not.toContain(returned.id);
  });

  it("enforces distinct actors, preserves returned snapshots and accepts a new revision", () => {
    const [measurement] = createDemoMeasurements();
    const [revision] = measurement.revisions;
    expect(reviewDemoRevision(measurement, revision.id, "approved", "", at, "engineer")).toBe(measurement);
    expect(reviewDemoRevision(measurement, revision.id, "returned", "  ", at, "reviewer")).toBe(measurement);
    expect(submitDemoRevision(measurement, revision.snapshot, "next", at, "engineer")).toBe(measurement);

    const returned = reviewDemoRevision(measurement, revision.id, "returned", " Check width. ", at, "reviewer");
    const snapshot = structuredClone(revision.snapshot);
    expect(submitDemoRevision(returned, snapshot, "next", at, "reviewer")).toBe(returned);
    const resubmitted = submitDemoRevision(returned, snapshot, "next", at, "engineer");
    snapshot.assessment.fields[0].value = "999";
    expect(resubmitted.revisions[0].snapshot).toEqual(revision.snapshot);
    expect(resubmitted.revisions[0].decision?.reason).toBe("Check width.");
    expect(resubmitted.revisions[1].snapshot.assessment.fields[0].value).toBe("5");
    expect(resubmitted.revisions[1].number).toBe(2);
    expect(reviewDemoRevision(resubmitted, revision.id, "approved", "", at, "reviewer")).toBe(resubmitted);
    const approved = reviewDemoRevision(resubmitted, "next", "approved", "", at, "reviewer");
    expect(exportDemoCsv([approved])).toContain('"next","2","3"');
    expect(exportDemoCsv([approved])).not.toContain(revision.id);
  });
});

afterEach(() => vi.unstubAllEnvs());
