---
'@viamrobotics/test-widgets': patch
---

`Gantry.QuickMove` jogs when `getLengths` fails. The lengths count as unknown, so a jog has no upper bound. A warning under the axes says so, and the section still shows the error with a Retry.
