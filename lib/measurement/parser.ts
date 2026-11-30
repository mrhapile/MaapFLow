export type DimensionName = "length" | "width" | "thickness";
export type MeasurementUnit = "m" | "cm" | "mm" | "ft" | "in";
export interface CandidateField {
  name: DimensionName;
  value: string;
  unit: MeasurementUnit | null;
  evidence: string;
  start: number;
  end: number;
}
export interface ParseResult {
  fields: CandidateField[];
  unresolved: DimensionName[];
  ambiguous: DimensionName[];
  warnings: string[];
}

const unitPattern = "(?:mm|millimeters?|millimetres?|cm|centimeters?|centimetres?|m|meters?|metres?|ft|feet|foot|in|inches?)";
const numberPattern = "\\d+(?:\\.\\d+)?";
const aliases: Record<string, MeasurementUnit> = { mm: "mm", millimeter: "mm", millimeters: "mm", millimetre: "mm", millimetres: "mm", cm: "cm", centimeter: "cm", centimeters: "cm", centimetre: "cm", centimetres: "cm", m: "m", meter: "m", meters: "m", metre: "m", metres: "m", ft: "ft", feet: "ft", foot: "ft", in: "in", inch: "in", inches: "in" };
const labels: Record<DimensionName, string> = {
  length: "(?:length|lambai|lamba)", width: "(?:width|chaudai|chowdai|choda)", thickness: "(?:thickness|depth|motai|mota)"
};
function unitFrom(value?: string): MeasurementUnit | null {
  return value ? aliases[value.toLowerCase()] ?? null : null;
}

/** Extracts explicit dimension/value/unit phrases. It never supplies an absent unit. */
export function parseMeasurementTranscript(transcript: string): ParseResult {
  const fields: CandidateField[] = [];
  const warnings: string[] = [];
  const candidatesByName = new Map<DimensionName, CandidateField[]>();
  const labelsByName = new Set<DimensionName>();
  for (const name of Object.keys(labels) as DimensionName[]) {
    const labelled = new RegExp(`\\b${labels[name]}\\b\\s*(?:is|of|=|:)?\\s*(${numberPattern})\\s*(${unitPattern})?\\b`, "ig");
    let match: RegExpExecArray | null;
    while ((match = labelled.exec(transcript)) !== null) {
      labelsByName.add(name);
      const field = { name, value: match[1], unit: unitFrom(match[2]), evidence: match[0], start: match.index, end: match.index + match[0].length };
      fields.push(field);
      candidatesByName.set(name, [...(candidatesByName.get(name) ?? []), field]);
    }
  }
  // Ordered dimension lists are accepted only when the transcript explicitly names the sequence.
  const ordered = /\b(?:length|lambai)\b\s*[,;]?(?:and\s*)?(?:width|chaudai)\b\s*[,;]?(?:and\s*)?(?:thickness|depth|motai)\b/i.exec(transcript);
  if (ordered) {
    const tail = transcript.slice(ordered.index + ordered[0].length);
    const valueUnit = new RegExp(`(${numberPattern})\\s*(${unitPattern})?`, "ig");
    let match: RegExpExecArray | null;
    let cursor = 0;
    const names: DimensionName[] = ["length", "width", "thickness"];
    while ((match = valueUnit.exec(tail)) && cursor < names.length) {
      const name = names[cursor++];
      if (labelsByName.has(name)) continue;
      const start = ordered.index + ordered[0].length + match.index;
      const field = { name, value: match[1], unit: unitFrom(match[2]), evidence: match[0], start, end: start + match[0].length };
      fields.push(field);
      candidatesByName.set(name, [...(candidatesByName.get(name) ?? []), field]);
    }
  }
  const ambiguous = (Object.keys(labels) as DimensionName[]).filter((name) => {
    const candidates = candidatesByName.get(name) ?? [];
    return new Set(candidates.map((field) => `${field.value}:${field.unit ?? "missing"}`)).size > 1;
  });
  for (const field of fields) if (!field.unit) warnings.push(`${field.name} has a value but no explicit unit.`);
  for (const name of ambiguous) warnings.push(`${name} has conflicting candidate values; resolve the ambiguity.`);
  const unresolved = (Object.keys(labels) as DimensionName[]).filter((name) => !candidatesByName.has(name) || ambiguous.includes(name));
  return { fields: fields.sort((a, b) => a.start - b.start), unresolved, ambiguous, warnings };
}
