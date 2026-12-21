---
'@viamrobotics/test-widgets': patch
---

`widgetKeyFromLegacyId` converts the arm's 0.20.0 `quick-move` to `moveToJointPositions`, where it returned `joints`. The old widget called the arm's `moveToJointPositions`, and `Arm.Joints` moves through the motion service, so it needs a frame and kinematics.
