---
'@viamrobotics/test-widgets': patch
---

`Vision.CaptureAllFromCamera`, `Vision.GetDetectionsFromCamera` and `Vision.GetObjectPointClouds` no longer throw `Cannot access before initialization` on mount when the query library reads a query's arguments as the query is created.
