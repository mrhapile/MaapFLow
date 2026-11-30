import { describe, expect, it, vi } from "vitest";
import { extractDraft } from "../lib/measurement/extract";
import type { LlmExtractionAdapter } from "../lib/providers/llm";

describe("hybrid measurement extraction", () => {
  const propose = vi.fn<LlmExtractionAdapter["propose"]>();
  const adapter = { enabled: true, propose };

  it("calls the model only for an unresolved parse and accepts grounded explicit values", async () => {
    propose.mockClear().mockResolvedValue({ fields: [{ name: "thickness", value: "150", unit: "mm", evidence: "150 mm thick" }] });
    const complete = await extractDraft("length 14.5 m, width 3 m, thickness 150 mm", adapter);
    expect(complete.unresolved).toEqual([]);
    expect(propose).not.toHaveBeenCalled();
    const partial = await extractDraft("length 14.5 m, width 3 m and slab is 150 mm thick", adapter);
    expect(partial.fields[2]).toMatchObject({ name: "thickness", source: "llm", evidence: "150 mm thick" });
    expect(partial.unresolved).toEqual([]);
  });

  it("rejects invented units, fabricated evidence and evidence from a different field", async () => {
    propose.mockResolvedValue({ fields: [
      { name: "thickness", value: "150", unit: "mm", evidence: "thickness 150" },
      { name: "thickness", value: "2", unit: "m", evidence: "width 2 m" },
      { name: "length", value: "5", unit: "m", evidence: "length 5 m" }
    ] });
    const result = await extractDraft("width 2 m, thickness 150", adapter);
    expect(result.fields.map((field) => field.source)).toEqual([undefined, undefined]);
    expect(result.unresolved).toEqual(["length", "thickness"]);
  });

  it("shows disagreement and falls back if the provider fails", async () => {
    propose.mockResolvedValue({ fields: [{ name: "length", value: "4", unit: "m", evidence: "4 m long" }] });
    const result = await extractDraft("length 3 m, 4 m long, width 2 m", adapter);
    expect(result.ambiguous).toEqual(["length"]);
    expect(result.fields.filter((field) => field.name === "length")).toHaveLength(2);
    propose.mockRejectedValue(new Error("provider failed"));
    expect((await extractDraft("length 3 m", adapter)).warnings[0]).toContain("AI extraction was unavailable");
  });
});
