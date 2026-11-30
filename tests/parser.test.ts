import { describe, expect, it } from "vitest";
import { parseMeasurementTranscript } from "../lib/measurement/parser";

describe("parseMeasurementTranscript", () => {
  it("extracts explicitly labelled dimensions and preserves evidence", () => {
    const result = parseMeasurementTranscript("Slab length 14.5 metres, width 3 m, thickness 150 mm");
    expect(result.fields.map(({name,value,unit})=>({name,value,unit}))).toEqual([
      {name:"length",value:"14.5",unit:"m"},{name:"width",value:"3",unit:"m"},{name:"thickness",value:"150",unit:"mm"}
    ]);
    expect(result.fields[0].evidence).toContain("14.5 metres");
    expect(result.unresolved).toEqual([]);
  });
  it("recognizes common English and Hinglish labels", () => {
    const result = parseMeasurementTranscript("lambai 12 meter, chaudai 2 meter, motai 100 mm");
    expect(result.fields.map((field)=>field.name)).toEqual(["length","width","thickness"]);
    expect(result.unresolved).toEqual([]);
  });
  it("leaves missing units unresolved and does not infer them", () => {
    const result = parseMeasurementTranscript("length 10, width 2 m");
    expect(result.fields.find((field)=>field.name === "length")?.unit).toBeNull();
    expect(result.warnings).toContain("length has a value but no explicit unit.");
    expect(result.unresolved).toEqual(["length", "thickness"]);
  });
  it("marks conflicting repeated dimensions ambiguous and unresolved", () => {
    const result = parseMeasurementTranscript("length 10 m, length 12 m, width 2 m, thickness 100 mm");
    expect(result.ambiguous).toEqual(["length"]);
    expect(result.unresolved).toEqual(["length"]);
    expect(result.fields.filter((field) => field.name === "length")).toHaveLength(2);
  });
  it("keeps negative inputs intact and rejects malformed decimals", () => {
    const result = parseMeasurementTranscript("length -5 m, width 2.3.4 m, thickness 150mm");
    expect(result.fields.map((field) => [field.name, field.value])).toEqual([["length", "-5"], ["thickness", "150"]]);
    expect(result.unresolved).toEqual(["width"]);
  });
  it("detects alternatives and correctly assigns an explicit ordered list", () => {
    const result = parseMeasurementTranscript("length, width and thickness: 14.5 m, 3 m and 150 mm");
    expect(result.fields.map((field) => [field.name, field.value])).toEqual([["length","14.5"], ["width","3"], ["thickness","150"]]);
    expect(parseMeasurementTranscript("length 3 m or 4 m, width 2 m").ambiguous).toEqual(["length"]);
  });
  it("keeps absent and unrecognized dimensions unresolved", () => {
    const result = parseMeasurementTranscript("Slab is large, area is 20 square feet");
    expect(result.fields).toEqual([]);
    expect(result.ambiguous).toEqual([]);
    expect(result.unresolved).toEqual(["length","width","thickness"]);
  });
});
