# UI and UX specification

MaapFlow uses a warm off-white canvas, navy navigation and section headers, teal actions and success indicators, and amber warnings. The same construction-grid wordmark, outline icons, thin borders, and semantic CSS tokens appear in the signed-in and demo workflows. The split login screen uses the construction artwork from the supplied MaapFlow mockup. On phones, the form and wordmark take priority.

## Engineer workspace

1. **Work setup** presents project, location, and BOQ selectors with a rectangular slab overview. Capture becomes available only after an engineer has selected valid context. The selected project, location, and item remain visible in a compact context strip during capture and review.
2. **New measurement** presents typed text, Wispr dictation, and direct recording. The recording control shows elapsed time and requires consent before starting. Processing and retry states reflect the actual request. Typed and Wispr input can be saved locally when offline.
3. **Clarification and calculation** place the original transcript alongside the editable dimensions. Missing units open the relevant field editor and highlight matching source evidence when it is present in the original transcript. Field evidence, source, and unit conversion stay visible, with the deterministic formula, exact volume, rounded three-decimal display, and explicit confirmation.
4. **Submission** shows a pending-review receipt only after submission succeeds. The engineer can open history or capture another measurement. After a return, the reason and read-only snapshot are available alongside the editable draft for the next revision.
5. **Recovery** highlights unsynced work from device storage. Retry uses the existing sync path and preserves stale-version handling for corrections.

## Reviewer workspace

The desktop workspace uses navy navigation for Queue, History, and Export. The queue has project context, status selection, and a table of real revisions. Opening a row presents read-only source evidence and the structured calculation. Eligible reviewers can approve or open a keyboard-accessible return dialog with a required reason. History includes audit events and comparison of the two newest revisions on the selected history page, with older revisions accessible from the same page. Export shows approved rows and downloads the CSV from the reviewed snapshot. Queue and export tables scroll within their bounds on smaller screens.

## Responsive and demo states

Capture and review fields stack on phones, with 44px primary controls and visible focus indicators. Workflow status is communicated in text and color. Demo mode reuses the same presentation with its existing role switcher and in-memory data. The demo labels provider-dependent input as unavailable and only appears when the existing credential-free demo configuration enables it.
