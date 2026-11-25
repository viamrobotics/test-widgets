---
'@viamrobotics/test-widgets': major
---

Widgets no longer pad themselves. A widget draws flush to its own box, so camera, point cloud, and map media fill the widget's width. The host adds the space around each widget, for example `p-2` on the element that holds it. A widget's `size` still measures its own box, without that padding. Without their own padding, 40 widgets list one height band lower in `resourceWidgets`, such as the arm `Jog` at `md`, every `IsMoving` at `sm`, and the gantry `MoveToPosition` at `lg`.
