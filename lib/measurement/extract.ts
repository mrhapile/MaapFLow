import type { ExtractionProposal, LlmExtractionAdapter } from "../providers/llm";
import { parseMeasurementTranscript, unitFrom, unitPattern, type ParseResult } from "./parser";

export function mergeProposals(transcript: string, parsed: ParseResult, proposal: ExtractionProposal): ParseResult {
  const fields = [...parsed.fields];
  const ambiguous = new Set(parsed.ambiguous);
  const warnings = [...parsed.warnings];
  for (const candidate of proposal.fields) {
    const start = transcript.indexOf(candidate.evidence);
    if (start < 0 || transcript.indexOf(candidate.evidence, start + 1) >= 0) continue;
    const valueUnit = new RegExp("(?<![\\d.+-])([0-9]+(?:\\.[0-9]+)?)(?![\\d.])\\s*(" + unitPattern + "\\b)?", "ig");
    const mentions = [...candidate.evidence.matchAll(valueUnit)];
    if (mentions.length !== 1 || mentions[0][1] !== candidate.value || unitFrom(mentions[0][2]) !== candidate.unit) continue;
    const overlapsOther = parsed.fields.some((field) => field.name !== candidate.name &&
      field.start < start + candidate.evidence.length && field.end > start);
    if (overlapsOther) continue;
    const existing = fields.filter((field) => field.name === candidate.name);
    if (existing.some((field) => field.value === candidate.value && field.unit === candidate.unit)) continue;
    if (existing.length) {
      ambiguous.add(candidate.name);
      warnings.push("The extraction sources disagree on " + candidate.name + ".");
    }
    fields.push({ ...candidate, start, end: start + candidate.evidence.length, source: "llm" });
  }
  return {
    fields: fields.sort((a, b) => a.start - b.start), ambiguous: [...ambiguous], warnings,
    unresolved: parsed.unresolved.filter((name) => !fields.some((field) => field.name === name && field.unit))
      .concat([...ambiguous].filter((name) => fields.some((field) => field.name === name && field.unit)))
  };
}

export async function extractDraft(transcript: string, adapter?: LlmExtractionAdapter): Promise<ParseResult> {
  const parsed = parseMeasurementTranscript(transcript);
  if (!adapter?.enabled || !parsed.unresolved.length) return parsed;
  try {
    return mergeProposals(transcript, parsed, await adapter.propose(transcript));
  } catch {
    return { ...parsed, warnings: [...parsed.warnings, "AI extraction was unavailable. Resolve the fields manually."] };
  }
}
