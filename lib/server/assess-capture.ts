import { z } from "zod";
import type { Tables } from "@/lib/supabase/database.types";
import { parseMeasurementTranscript } from "@/lib/measurement/parser";
import { mergeProposals } from "@/lib/measurement/extract";
import { extractionProposalSchema } from "@/lib/providers/llm";

export function reviewedTranscript(row: Tables<"captures">) {
  if (row.source !== "speech") return undefined;
  const metadata = z.object({ reviewedTranscript: z.string().max(10_000).optional() }).safeParse(row.source_metadata);
  return metadata.success ? metadata.data.reviewedTranscript : undefined;
}

export function assessRow(row: Tables<"captures">) {
  const transcript = reviewedTranscript(row) ?? row.raw_transcript;
  const original = parseMeasurementTranscript(transcript);
  const extraction = z.object({ fields: z.array(z.unknown()), warnings: z.array(z.string()) }).safeParse(row.extraction);
  if (!extraction.success) return original;
  const candidates = extraction.data.fields.flatMap((field) => {
    if (!field || typeof field !== "object" || !("source" in field) || field.source !== "llm") return [];
    const { name, value, unit, evidence } = field as Record<string, unknown>;
    return [{ name, value, unit, evidence }];
  });
  const proposal = extractionProposalSchema.safeParse({ fields: candidates });
  const parsed = proposal.success ? mergeProposals(transcript, original, proposal.data) : original;
  parsed.warnings = [...new Set([...parsed.warnings, ...extraction.data.warnings])];
  return parsed;
}

