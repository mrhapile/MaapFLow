# Error handling and edge cases

| Condition | Required behaviour |
|---|---|
| Missing thickness unit | Ask for unit; do not calculate or submit. |
| Ambiguous Hinglish phrase | Present candidate and transcript evidence for confirmation. |
| Parser/LLM conflict | Flag conflict; user resolves explicitly. |
| Speech failure | Preserve editable input and allow retry/manual typing. |
| Offline | Save account-scoped text or a pending correction in this browser's IndexedDB; show sync status and handle conflicts on reconnect. This storage is not encrypted by MaapFlow. |
| Duplicate retry | Reuse idempotency key; return original result. |
| Stale review | Reject if revision/status changed; reload. |
| Unauthorized URL/API access | Return 403 without leaking project data. |
| Provider timeout | Mark capture retryable; do not lose raw input. |
| Export with no approved rows | Return clear empty-result response; do not fabricate a file. |
