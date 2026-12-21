---
'@viamrobotics/test-widgets': patch
---

`MovementSensor.GetPosition`, `GetOrientation`, `GetCompassHeading`, `GetLinearVelocity`, `GetAngularVelocity`, and `GetLinearAcceleration` read `getProperties` first and poll only a call the sensor supports. For a call it does not support, the widget says the sensor does not report that reading, where it polled the call every second and showed its error.
