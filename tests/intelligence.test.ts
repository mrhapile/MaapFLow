import { describe, expect, it } from "vitest";
import { assessDraft, draftMutationSchema, readCorrections, resolveCorrection } from "../lib/measurement/intelligence";
import { parseMeasurementTranscript } from "../lib/measurement/parser";

describe("measurement draft intelligence", () => {
  it("asks for the missing unit and blocks volume and confirmation", () => {
    const result = assessDraft(parseMeasurementTranscript("length 14.5 m, width 3 m, thickness 150"), [], true);
    expect(result.fields[2].issue).toBe("What unit is the thickness (150) in?");
    expect(result.quantity).toBeNull();
    expect(result.confirmed).toBe(false);
  });

  it("keeps corrections separate and derives the exact quantity before confirmation", () => {
    const original = parseMeasurementTranscript("length 14.5 m, width 3 m, thickness 150");
    const correction = resolveCorrection({ name: "thickness", source: "spoken", transcript: "150 millimetres" });
    const changes = readCorrections([correction]);
    const result = assessDraft(original, changes, false);
    expect(result.fields[2].provenance).toMatchObject({ source: "spoken", evidence: "150 millimetres" });
    expect(original.fields[2]).toMatchObject({ unit: null, evidence: "thickness 150" });
    expect(result.quantity).toEqual({ exact: "6.525", display: "6.525", unit: "m³" });
    expect(result.confirmed).toBe(false);
    expect(assessDraft(original, changes, true).confirmed).toBe(true);
  });

  it("converts imperial and metric inputs without binary float rounding", () => {
    const result = assessDraft(parseMeasurementTranscript("length 1 ft, width 1 in, thickness 1 cm"), [], false);
    expect(result.fields.map((field) => field.metres)).toEqual(["0.3048", "0.0254", "0.01"]);
    expect(result.quantity).toMatchObject({ exact: "0.0000774192", display: "0" });
    const rounded = assessDraft(parseMeasurementTranscript("length 1 m, width 1 m, thickness 12.5 mm"), [], false);
    expect(rounded.quantity).toMatchObject({ exact: "0.0125", display: "0.013" });
  });

  it.each(["0 mm", "-1 mm", "11 m"])("rejects thickness %s", (value) => {
    const result = assessDraft(parseMeasurementTranscript("length 14.5 m, width 3 m, thickness " + value), [], true);
    expect(result.quantity).toBeNull();
    expect(result.confirmed).toBe(false);
  });

  it("flags conflicts and accepts only a correction for the selected dimension", () => {
    const parsed = parseMeasurementTranscript("length 14.5 m, width 3 m or 4 m, thickness 150 mm");
    expect(assessDraft(parsed, [], false).fields[1].issue).toBe("Which width is correct?");
    for (const transcript of ["thickness 150 mm", "width 3 m or 4 m", "width 4", "4 bananas"]) {
      expect(resolveCorrection({ name: "width", source: "spoken", transcript })).toBeNull();
    }
    const correction = resolveCorrection({ name: "width", source: "manual", value: "4", unit: "m" });
    expect(assessDraft(parsed, readCorrections([correction]), false).quantity?.exact).toBe("8.7");
  });

  it("does not accept client-calculated quantities or confirmation authority fields", () => {
    expect(draftMutationSchema.safeParse({ action: "confirm", version: 3, quantity: "1" }).success).toBe(false);
    expect(draftMutationSchema.safeParse({ action: "confirm", version: -1 }).success).toBe(false);
  });
});
