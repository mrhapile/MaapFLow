import { describe, expect, it } from "vitest";
import { draftInputSchema } from "../lib/measurement/draft-schema";
const base = { projectId:"00000000-0000-4000-8000-000000000001", locationId:"00000000-0000-4000-8000-000000000002", boqItemId:"00000000-0000-4000-8000-000000000003", source:"wispr", transcript:"length 2 m", idempotencyKey:"00000000-0000-4000-8000-000000000004" };
describe("draftInputSchema",()=>{
  it("accepts validated Wispr text metadata",()=>expect(draftInputSchema.safeParse(base).success).toBe(true));
  it("keeps direct speech behind its dedicated audio endpoint",()=>expect(draftInputSchema.safeParse({...base,source:"speech"}).success).toBe(false));
  it("preserves original whitespace", () => expect(draftInputSchema.parse({...base,transcript:"  length 2 m\n"}).transcript).toBe("  length 2 m\n"));
  it("rejects empty or excessively long transcripts",()=>{
    expect(draftInputSchema.safeParse({...base,transcript:"  "}).success).toBe(false);
    expect(draftInputSchema.safeParse({...base,transcript:"x".repeat(10001)}).success).toBe(false);
  });
  it("rejects malformed IDs and unexpected fields",()=>{
    expect(draftInputSchema.safeParse({...base,projectId:"bad"}).success).toBe(false);
    expect(draftInputSchema.safeParse({...base,role:"engineer"}).success).toBe(false);
  });
});
