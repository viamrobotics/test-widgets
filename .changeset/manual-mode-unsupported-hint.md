---
'@viamrobotics/test-widgets': patch
---

`Arm.ManualMode` always draws its section. For an arm that does not report manual mode in `getProperties`, it says "This arm does not support manual mode." While the properties load it shows the loading bar, and a failed `getProperties` shows in the error indicator. It rendered nothing in all three cases, which left an empty space where a host placed it and hid the failure.
