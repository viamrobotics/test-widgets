---
'@viamrobotics/test-widgets': patch
---

`Gantry.QuickMove` reads the position before each move, so a jog no longer sends another axis to an old position.
