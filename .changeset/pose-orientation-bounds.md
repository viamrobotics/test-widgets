---
'@viamrobotics/test-widgets': patch
---

Bound the pose editor's orientation fields. OX, OY, and OZ step within ±1, and θ within ±180° or ±π rad. Typing outside the bounds still works. With the shorter values, the four orientation fields share one row in a 389 px container in either unit.
