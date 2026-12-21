---
'@viamrobotics/test-widgets': patch
---

`MovementSensor.PositionMap` runs no timer of its own for a read that `MovementSensor.GetPosition` or `MovementSensor.GetCompassHeading` polls for the same sensor. Pause on either widget now stops its readout, and the map adds no requests beside them. These three widgets now need a `WidgetsProvider` above them.
