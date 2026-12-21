---
'@viamrobotics/test-widgets': minor
---

`MovementSensor.GetReadings` and `PowerSensor.GetReadings` take `startPaused`. With it, the widget reads once and waits for Resume, until the person picks Pause, Resume, or a rate of their own.
