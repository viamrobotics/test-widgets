---
'@viamrobotics/test-widgets': minor
---

Add `Gripper.PercentOpen`, steppers and a slider that move the gripper with `SetPercentOpen` from 0% closed to 100% open, sent once the row goes quiet, and read the live opening from `GetPercentOpen`, plus `Gripper.SetPercentOpen`, `Gripper.GetPercentOpen`, and `Gripper.GetProperties`, registered for the gripper resource as `percentOpen`, `setPercentOpen`, `getPercentOpen`, and `getProperties`. `Gripper.PercentOpen` renders nothing unless the gripper's `GetProperties` reports `percentOpenSupported`, and `Gripper.SetPercentOpen` and `Gripper.GetPercentOpen` are held back with a hint, so a gripper without it, or a machine whose RDK has no gripper `GetProperties`, moves as it did before. `Gripper.Stop` drops a `Gripper.PercentOpen` target not yet sent, and now throws without a `WidgetsProvider` above it. Needs `@viamrobotics/sdk` 0.80.1 or later, which adds `GripperClient.setPercentOpen`, `getPercentOpen`, and `getProperties`.
