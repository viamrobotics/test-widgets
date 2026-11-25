---
'@viamrobotics/test-widgets': patch
---

Draw the jog rows in the arm `Jog`, `Joints` and `MoveToJointPositions` widgets and the gantry and servo Quick move widgets like every other field. The row label takes the field label style and shares one label column with the fields beside it. The value shows in a readout box at the right of the slider, and a move in progress colors that box instead of a badge above the track. The rows lose their dividers and take the field spacing. In a narrow pane the slider moves to its own line below the step buttons, so it keeps a usable length.
