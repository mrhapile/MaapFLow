import { describe, expect, it } from "vitest";
import { createCaptureDraft, type CaptureStore, type StoredCapture } from "../lib/measurement/capture-service";
import { draftInputSchema } from "../lib/measurement/draft-schema";

const input = draftInputSchema.parse({
  projectId:"00000000-0000-4000-8000-000000000001", locationId:"00000000-0000-4000-8000-000000000002",
  boqItemId:"00000000-0000-4000-8000-000000000003", source:"wispr", transcript:"length 12 m, width 2 m", idempotencyKey:"00000000-0000-4000-8000-000000000004"
});
function fakeStore(role="engineer", context=true): CaptureStore & { records: StoredCapture[] } {
  const records: StoredCapture[] = [];
  const store: CaptureStore & { records: StoredCapture[] } = {
    records,
    async getRole() { return role; },
    async isAllowedContext() { return context; },
    async getByKey(userId, key) { return records.find((r)=>r.user_id===userId && r.idempotency_key===key) ?? null; },
    async insertCapture(record) {
      const data: StoredCapture = {...record,id:"capture-1",created_at:"2026-11-30T00:00:00.000Z"};
      records.push(data);
      return {data};
    }
  };
  return store;
}
describe("capture draft persistence",()=>{
  it("stores the original transcript, source, and candidate evidence",async()=>{
    const store=fakeStore();
    const result=await createCaptureDraft("user-1",input,store);
    expect(result.status).toBe(201);
    expect(store.records[0].raw_transcript).toBe(input.transcript);
    expect(store.records[0].source).toBe("wispr");
    expect(store.records[0].extraction.fields[0].evidence).toContain("12 m");
  });
  it("stores the raw speech transcript and extracts from an explicitly reviewed copy", async () => {
    const store = fakeStore();
    const original = { ...input, source: "speech" as const, transcript: "motai fifteen mm" };
    const metadata = { audioHash: "a".repeat(64), reviewedTranscript: "motai 150 mm" };
    expect((await createCaptureDraft("user-1", original, store, { metadata })).status).toBe(201);
    expect(store.records[0]).toMatchObject({
      raw_transcript: "motai fifteen mm",
      source_metadata: { reviewedTranscript: "motai 150 mm" },
      extraction: { fields: [{ value: "150", evidence: "motai 150 mm" }] }
    });
    expect((await createCaptureDraft("user-1", original, store, { metadata })).status).toBe(200);
    expect((await createCaptureDraft("user-1", original, store, {
      metadata: { ...metadata, reviewedTranscript: "motai 15 mm" }
    })).status).toBe(409);
  });
  it("denies reviewer capture and invalid project context",async()=>{
    expect((await createCaptureDraft("user-1",input,fakeStore("reviewer"))).status).toBe(403);
    expect((await createCaptureDraft("user-1",input,fakeStore("engineer",false))).status).toBe(422);
  });
  it("returns the existing record for an identical retry, and conflicts on changed content",async()=>{
    const store=fakeStore();
    const first=await createCaptureDraft("user-1",input,store);
    const retry=await createCaptureDraft("user-1",input,store);
    const conflict=await createCaptureDraft("user-1",{...input,transcript:"length 20 m"},store);
    expect(first.status).toBe(201); expect(retry.status).toBe(200); expect(conflict.status).toBe(409);
    expect(store.records).toHaveLength(1);
  });
});
