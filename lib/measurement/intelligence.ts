import Decimal from "decimal.js";
import { z } from "zod";
import { dimensionNames, measurementUnits, parseMeasurementTranscript, type ParseResult } from "./parser";

const ExactDecimal = Decimal.clone({ precision: 80, rounding: Decimal.ROUND_HALF_UP });
const metreFactors = { m: "1", cm: "0.01", mm: "0.001", ft: "0.3048", in: "0.0254" };
const maxMetres = { length: "1000", width: "1000", thickness: "10" };
const rulesetVersion = "rcc-slab-v1";
const dimensionSchema = z.enum(dimensionNames);
const valueSchema = z.string().regex(/^\d{1,12}(?:\.\d{1,12})?$/);
const unitSchema = z.enum(measurementUnits);

const manualCorrection = z.object({ name: dimensionSchema, source: z.literal("manual"), value: valueSchema, unit: unitSchema }).strict();
const spokenCorrection = z.object({ name: dimensionSchema, source: z.literal("spoken"), transcript: z.string().min(1).max(1000) }).strict();
const correctionInput = z.discriminatedUnion("source", [manualCorrection, spokenCorrection]);
const correctionSchema = z.object({
  name: dimensionSchema, source: z.enum(["manual", "spoken"]), value: valueSchema, unit: unitSchema,
  evidence: z.string().min(1).max(1000)
}).strict();

export const draftMutationSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("correct"), version: z.number().int().nonnegative(), correction: correctionInput }).strict(),
  z.object({ action: z.literal("confirm"), version: z.number().int().nonnegative() }).strict()
]);

export function resolveCorrection(input: z.infer<typeof correctionInput>) {
  if (input.source === "manual") return { ...input, evidence: input.value + " " + input.unit };
  const labelled = parseMeasurementTranscript(input.transcript);
  if (labelled.fields.some((field) => field.name !== input.name)) return null;
  const valueOnly = /^\s*\d+(?:\.\d+)?\s*[a-z]+\s*[.!]?\s*$/i.test(input.transcript);
  const parsed = valueOnly ? parseMeasurementTranscript(input.name + " " + input.transcript) : labelled;
  const candidate = parsed.fields.find((field) => field.name === input.name);
  if (!candidate?.unit || !valueSchema.safeParse(candidate.value).success || parsed.ambiguous.includes(input.name)) return null;
  return { name: input.name, source: input.source, value: candidate.value, unit: candidate.unit, evidence: input.transcript };
}

export function readCorrections(value: unknown) {
  return z.array(correctionSchema).max(100).parse(value);
}

export function assessDraft(extraction: ParseResult, corrections: ReturnType<typeof readCorrections>, confirmationRequested: boolean) {
  const fields = dimensionNames.map((name) => {
    const correction = corrections.findLast((item) => item.name === name);
    const original = extraction.fields.find((field) => field.name === name);
    const selected = correction ?? original;
    const value = selected?.value ?? "";
    const unit = selected?.unit ?? null;
    let issue: string | null = null;
    let metres: Decimal | null = null;
    if (!correction && extraction.ambiguous.includes(name)) issue = "Which " + name + " is correct?";
    else if (!selected) issue = "What is the " + name + " and its unit?";
    else if (!unit) issue = "What unit is the " + name + " (" + value + ") in?";
    else if (!valueSchema.safeParse(value).success) issue = "Enter a valid " + name + ".";
    else {
      const converted = new ExactDecimal(value).times(metreFactors[unit]);
      if (converted.lte(0) || converted.gt(maxMetres[name])) {
        issue = "Enter a " + name + " greater than zero and at most " + maxMetres[name] + " m.";
      } else metres = converted;
    }
    const provenance = correction ?? (original && { ...original, source: original.source ?? "parser" });
    return { name, value, unit, issue, metres: metres?.toFixed() ?? null, provenance,
      candidates: extraction.fields.filter((field) => field.name === name) };
  });
  const ready = fields.every((field) => field.metres !== null);
  const volume = ready ? fields.reduce((total, field) => total.times(field.metres!), new ExactDecimal(1)) : null;
  return {
    fields, corrections, rulesetVersion, confirmed: ready && confirmationRequested,
    quantity: volume && { unit: "m³", exact: volume.toFixed(), display: volume.toDecimalPlaces(3).toFixed() }
  };
}

export type DraftAssessment = ReturnType<typeof assessDraft>;
export type FieldAssessment = DraftAssessment["fields"][number];
