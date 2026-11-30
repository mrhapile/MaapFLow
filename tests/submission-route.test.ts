import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "../app/api/v1/measurements/[id]/submit/route";

const mocks = vi.hoisted(() => ({
  workflowSession: vi.fn(), projectRole: vi.fn(), change: vi.fn(), maybeSingle: vi.fn()
}));

vi.mock("@/lib/server/workflow", async (importOriginal) => ({
  ...await importOriginal<typeof import("../lib/server/workflow")>(), ...mocks
}));

const id = "d4444444-4444-4444-8444-444444444444";
const key = "a1111111-1111-4111-8111-111111111111";
const engineer = "b2222222-2222-4222-8222-222222222222";

function submit(body: Record<string, unknown>) {
  return POST(new Request("http://localhost/submit", { method: "POST", body: JSON.stringify(body) }), {
    params: Promise.resolve({ id })
  });
}

describe("submit endpoint", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.workflowSession.mockResolvedValue({
      user: { id: engineer }, supabase: { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: mocks.maybeSingle }) }) }) }
    });
    mocks.projectRole.mockResolvedValue("engineer");
    mocks.change.mockImplementation(() => Response.json({ id }));
    mocks.maybeSingle.mockResolvedValue({
      data: { id, user_id: engineer, project_id: key, source: "wispr",
        raw_transcript: "Length 14.5 m, width 3 m, thickness 150 mm", extraction: {},
        corrections: [], draft_version: 1, confirmation_requested: true }
    });
  });

  it("passes the exact calculated quantity into the versioned transaction", async () => {
    expect((await submit({ version: 1, key })).status).toBe(200);
    expect(mocks.change).toHaveBeenCalledWith(expect.anything(), "submit", { id, version: 1, key, exact: "6.525" });
  });

  it("rejects client-calculated quantities and engineer impersonation", async () => {
    expect((await submit({ version: 1, key, exact: "999" })).status).toBe(422);
    mocks.projectRole.mockResolvedValue("reviewer");
    expect((await submit({ version: 1, key })).status).toBe(403);
    expect(mocks.change).not.toHaveBeenCalled();
  });

  it("lets the transaction distinguish a stale request from an idempotent retry", async () => {
    await submit({ version: 0, key });
    expect(mocks.change).toHaveBeenCalledWith(expect.anything(), "submit", { id, version: 0, key, exact: null });
  });
});
