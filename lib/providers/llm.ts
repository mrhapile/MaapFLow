import { z } from "zod";

export const extractionProposalSchema = z.object({
  fields: z.array(z.object({
    name: z.enum(["length", "width", "thickness"]),
    value: z.string().regex(/^\d+(?:\.\d+)?$/),
    unit: z.enum(["m", "cm", "mm", "ft", "in"]).nullable(),
    evidence: z.string().min(1)
  }).strict()).max(3)
}).strict();
export type ExtractionProposal = z.infer<typeof extractionProposalSchema>;
export interface LlmExtractionAdapter {
  readonly enabled: boolean;
  propose(transcript: string): Promise<ExtractionProposal>;
}
export function createLlmExtractionAdapter(): LlmExtractionAdapter {
  // B03 is open. This factory deliberately never makes a network call.
  return { enabled: false, async propose() { throw new Error("LLM extraction is disabled until provider, model, data-handling, and budget decisions are approved."); } };
}
