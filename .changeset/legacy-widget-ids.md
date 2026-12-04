---
'@viamrobotics/test-widgets': minor
---

Add `widgetKeyFromLegacyId(api, id)` to the `/widgets` entry. It converts a widget id saved against 0.20.0, plus the resource's API triplet, to its catalog key, or `undefined` for a removed id or one 0.20.0 did not have on that triplet. Most ids only change case. The arm's `quick-move`, which jogged each joint, becomes `joints`, and its `manual-mode` becomes `manualMode`. `do-command` and `get-status` become the common keys for any triplet.

`widgetKeyFromLegacyId` is deprecated from the start, and will be removed in an upcoming release. Convert saved ids once and store the keys.
