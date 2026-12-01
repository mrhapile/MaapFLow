# Product requirements

## Objective

Reduce transcription, missing-unit, and arithmetic errors when a site engineer records an RCC rectangular-slab measurement. Turn source words into a reviewable billing-support record with visible evidence and a human decision. This does not certify a bill or prove what was physically built.

## Example outcome

An engineer enters `Length 4 m, width 5 m, thickness 15`. MaapFlow retains the text and asks for the thickness unit. If the engineer confirms `cm`, the validated inputs become `4 m × 5 m × 0.15 m = 3.000 m³`. The engineer confirms and submits; an assigned, independent reviewer can return or approve the immutable revision. Only an approved revision can be exported.

## Users

| User | Need |
|---|---|
| Site engineer | Capture and correct measurements quickly on mobile. |
| Reviewer | Independently verify, approve, or return a submitted revision. |

## Success condition

An authorised engineer captures a measurement, resolves ambiguity, confirms the server-calculated volume, and submits it. An authorised independent reviewer approves it for CSV export. Missing units, stale edits, and unauthorised actions must stop the flow with a clear explanation.

## Non-negotiable rules

Original input is retained; corrections are traceable; no unit is inferred; human confirmation precedes submission; approval is independent; only approved revisions export.
