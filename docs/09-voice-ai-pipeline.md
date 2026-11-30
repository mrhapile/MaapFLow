# Voice and AI pipeline

Two inputs feed one pipeline:

- **Wispr Flow:** external dictation into the editable text field; it is not assumed to have a direct product API.
- **Direct speech API:** in-app microphone audio sent to a selected server-side provider adapter.

Pipeline: preserve raw input -> normalize text -> deterministic parser -> constrained LLM only for unresolved language/structure -> Zod validation -> evidence alignment -> clarification -> Decimal calculation -> human confirmation.

Parser/LLM disagreement is visible and requires resolution. LLM output never silently replaces a valid parser result. The LLM cannot approve, calculate, or authorize. Direct audio remains blocked until provider, consent, upload limits, retention, and supported language/format choices are resolved.

## Current Phase 1 behavior

The UI provides an editable transcript field for typed text and Wispr/device dictation; it stores source as `typed` or `wispr` and preserves the entered transcript. Deterministic extraction returns candidate fields with evidence spans, explicit units only, and duplicate-value ambiguity flags. The LLM adapter validates a constrained proposal schema but is disabled and makes no network requests. The direct speech adapter is likewise disabled and does not accept/upload/store audio until B01–B02 are resolved.
