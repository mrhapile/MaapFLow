# Functional requirements

| ID | Requirement | Phase |
|---|---|---|
| FR-01 | Authenticate engineer and reviewer; derive role from membership. | 1 |
| FR-02 | Select permitted project, location, and BOQ item. | 1 |
| FR-03 | Accept Wispr/typed text and direct audio capture. | 1 |
| FR-04 | Extract candidate dimensions with source evidence. | 1 |
| FR-05 | Require clarification for missing or ambiguous critical fields. | 2 |
| FR-06 | Calculate using validated Decimal values and normalized units. | 2 |
| FR-07 | Allow manual and spoken corrections without losing original evidence. | 2 |
| FR-08 | Submit an explicitly confirmed immutable revision. | 3 |
| FR-09 | Let an independent reviewer approve or return with a reason. | 3 |
| FR-10 | Record revision and audit history. | 3 |
| FR-11 | Export only approved revisions to CSV. | 4 |
| FR-12 | Recover locally saved drafts after connectivity loss. | 4 |

Acceptance: every requirement requires server validation, permission checks, meaningful errors, and tests.
