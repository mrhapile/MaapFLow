# Voice and AI pipeline

Two inputs feed one pipeline:

- **Wispr Flow:** external dictation into the editable text field; it is not assumed to have a direct product API.
- **Direct speech API:** in-app microphone audio sent to a selected server-side provider adapter.

Pipeline: preserve raw input -> normalize text -> deterministic parser -> constrained LLM only for unresolved language/structure -> Zod validation -> evidence alignment -> clarification -> Decimal calculation -> human confirmation.

Parser/LLM disagreement is visible and requires resolution. LLM output never silently replaces a valid parser result. The LLM cannot approve, calculate, or authorize. Direct audio remains blocked until provider, consent, upload limits, retention, and supported language/format choices are resolved.
