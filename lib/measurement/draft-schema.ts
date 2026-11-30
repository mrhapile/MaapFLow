import { z } from "zod";
export const draftInputSchema = z.object({
  projectId: z.string().uuid(), locationId: z.string().uuid(), boqItemId: z.string().uuid(),
  source: z.enum(["typed", "wispr"]), transcript: z.string().max(10000).refine((text) => Boolean(text.trim()), "Enter a transcript."),
  allowAi: z.boolean().optional(),
  idempotencyKey: z.string().uuid()
}).strict();

export const speechDraftSchema = draftInputSchema.extend({ source: z.literal("speech") });
