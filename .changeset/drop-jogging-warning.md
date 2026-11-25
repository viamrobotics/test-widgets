---
'@viamrobotics/test-widgets': patch
---

Drop the "Jogging executes immediately on release" warning from the arm `MoveToJointPositions` jogging mode. It no longer matched the behavior, since steps and slider drags send once the presses stop, and no other jog widget shows one.
