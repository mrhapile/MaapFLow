import { z } from "zod";
export const draftInputSchema = z.object({
  projectId: z.string().uuid(), locationId: z.string().uuid(), boqItemId: z.string().uuid(),
  source: z.enum(["typed", "wispr"]), transcript: z.string().trim().min(1).max(10000),
  idempotencyKey: z.string().uuid()
}).strict();
