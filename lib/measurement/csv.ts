import { z } from "zod";

export const exportLine = z.object({
  id: z.string().uuid(), revision: z.number().int(), submitted_at: z.string(), approved_at: z.string(),
  snapshot: z.object({ project: z.string(), location: z.string(), boq: z.string(), exact: z.string().regex(/^\d+(?:\.\d+)?$/), ruleset: z.string() })
});

function cell(value: string | number) {
  const text = String(value);
  const safe = /^[\t\r\n]|^\s*[=+\-@]/u.test(text) ? "'" + text : text;
  return '"' + safe.replaceAll('"', '""') + '"';
}

export function approvedCsv(lines: z.infer<typeof exportLine>[]) {
  return [
    "project,location,boq_code,revision_id,revision,quantity_m3,ruleset,submitted_at,approved_at",
    ...lines.map(({ id, revision, snapshot, submitted_at, approved_at }) =>
      [snapshot.project, snapshot.location, snapshot.boq, id, revision, snapshot.exact, snapshot.ruleset, submitted_at, approved_at].map(cell).join(","))
  ].join("\r\n") + "\r\n";
}
