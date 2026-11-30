# User journeys

## Engineer: capture to submission

1. Sign in and select assigned project, location, and BOQ item.
2. Dictate with Wispr, record in-app audio, or type text.
3. Review transcript and extracted fields; answer required clarifications.
4. Inspect deterministic result, explicitly confirm, and submit.

## Reviewer: decision

1. Open a pending revision.
2. Compare source transcript, evidence phrases, values, units, and calculation.
3. Approve, or return with a required reason.
4. Returned work is edited as a new revision, then resubmitted.

## Failure path

On network loss, keep the draft locally, show unsynced status, and retry only with an idempotency key. Never treat a retry as a second submission.
