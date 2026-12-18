---
'@viamrobotics/test-widgets': patch
---

`Arm.Jog` and `Arm.MoveToPosition` read the frame system once instead of every 5 seconds. The machine watcher already refetches it when the config changes, and each widget on the page ran its own timer, so an arm card fetched a large frame system twice per interval.
