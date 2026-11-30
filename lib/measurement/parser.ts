export const dimensionNames = ["length", "width", "thickness"] as const;
export const measurementUnits = ["m", "cm", "mm", "ft", "in"] as const;
export type DimensionName = (typeof dimensionNames)[number];
export type MeasurementUnit = (typeof measurementUnits)[number];
export interface CandidateField {
  name: DimensionName;
  value: string;
  unit: MeasurementUnit | null;
  evidence: string;
  start: number;
  end: number;
  source?: "llm";
}
export interface ParseResult {
  fields: CandidateField[];
  unresolved: DimensionName[];
  ambiguous: DimensionName[];
  warnings: string[];
}

export const unitPattern = "(?:mm|millimeters?|millimetres?|cm|centimeters?|centimetres?|m|meters?|metres?|ft|feet|foot|in|inches?)";
const numberPattern = "[+-]?\\d+(?:\\.\\d+)?";
const aliases: Record<string, MeasurementUnit> = { mm: "mm", millimeter: "mm", millimeters: "mm", millimetre: "mm", millimetres: "mm", cm: "cm", centimeter: "cm", centimeters: "cm", centimetre: "cm", centimetres: "cm", m: "m", meter: "m", meters: "m", metre: "m", metres: "m", ft: "ft", feet: "ft", foot: "ft", in: "in", inch: "in", inches: "in" };
const labels: Record<DimensionName, string> = {
  length: "(?:length|lambai|lamba)", width: "(?:width|chaudai|chowdai|choda)", thickness: "(?:thickness|depth|motai|mota)"
};
export function unitFrom(value?: string): MeasurementUnit | null {
  return value ? aliases[value.toLowerCase()] ?? null : null;
}

/** Extracts explicit dimension/value/unit phrases. It never supplies an absent unit. */
export function parseMeasurementTranscript(transcript: string): ParseResult {
  const fields: CandidateField[] = [];
  const warnings: string[] = [];
  const candidatesByName = new Map<DimensionName, CandidateField[]>();
  const component = "(" + numberPattern + ")(?![.,]\\d)(?:\\s*(" + unitPattern + ")\\b|(?![\\w.]))";
  function add(name: DimensionName, match: RegExpExecArray, offset = 0) {
    const start = offset + match.index;
    const field = { name, value: match[1], unit: unitFrom(match[2]), evidence: match[0], start, end: start + match[0].length };
    fields.push(field);
    const candidates = candidatesByName.get(name) ?? [];
    candidates.push(field);
    candidatesByName.set(name, candidates);
  }
  // A named list is only usable if all three values immediately follow in the given order.
  const ordered = /\b(?:length|lambai)\b\s*[,;]?\s*(?:and\s*)?(?:width|chaudai)\b\s*[,;]?\s*(?:and\s*)?(?:thickness|depth|motai)\b\s*(?:are\b|[:=])?\s*/i.exec(transcript);
  let listStart = -1;
  let listEnd = -1;
  if (ordered) {
    const offset = ordered.index + ordered[0].length;
    const list = new RegExp("^" + component + "(?:\\s*[,;×]\\s*|\\s+(?:and|by|x)\\s+)" +
      component + "(?:\\s*[,;×]\\s*|\\s+(?:and|by|x)\\s+)" + component, "i").exec(transcript.slice(offset));
    if (list) {
      const matches = [...list[0].matchAll(new RegExp(component, "ig"))];
      if (matches.length === 3) {
        matches.forEach((match, index) => add(dimensionNames[index], match, offset));
        listStart = ordered.index;
        listEnd = offset + list[0].length;
      }
    }
  }
  for (const name of dimensionNames) {
    const labelled = new RegExp("\\b" + labels[name] + "\\b\\s*(?:is\\b|of\\b|=|:)?\\s*" + component, "ig");
    const alternate = new RegExp("\\s*(?:\\b(?:or|ya)\\b|[–—])\\s*" + component, "iy");
    for (const match of transcript.matchAll(labelled)) {
      if (match.index >= listStart && match.index < listEnd) continue;
      add(name, match);
      alternate.lastIndex = match.index + match[0].length;
      let option: RegExpExecArray | null;
      while ((option = alternate.exec(transcript))) add(name, option);
    }
  }
  const ambiguous = (Object.keys(labels) as DimensionName[]).filter((name) => {
    const candidates = candidatesByName.get(name) ?? [];
    return new Set(candidates.map((field) => `${field.value}:${field.unit ?? "missing"}`)).size > 1;
  });
  for (const field of fields) if (!field.unit) warnings.push(`${field.name} has a value but no explicit unit.`);
  for (const name of ambiguous) warnings.push(`${name} has conflicting candidate values; resolve the ambiguity.`);
  const unresolved = dimensionNames.filter((name) => !candidatesByName.get(name)?.some((field) => field.unit) || ambiguous.includes(name));
  return { fields: fields.sort((a, b) => a.start - b.start), unresolved, ambiguous, warnings };
}
