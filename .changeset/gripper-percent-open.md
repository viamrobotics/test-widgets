---
'@viamrobotics/test-widgets': minor
---

Add `Gripper.PercentOpen`, a slider that moves the gripper with `SetPercentOpen` from 0% closed to 100% open and reads the live opening from `GetPercentOpen`, plus `Gripper.SetPercentOpen`, `Gripper.GetPercentOpen`, and `Gripper.GetProperties`, registered for the gripper resource as `percentOpen`, `setPercentOpen`, `getPercentOpen`, and `getProperties`. The percent-open widgets render nothing unless the gripper's `GetProperties` reports `percentOpenSupported`, so a gripper without it, or a machine whose RDK has no gripper `GetProperties`, looks as it did before. `Gripper.Stop` drops a value the slider queued behind its call in flight. Needs an `@viamrobotics/sdk` with `GripperClient.setPercentOpen`, `getPercentOpen`, and `getProperties`.
