---
'@viamrobotics/test-widgets': major
---

Camera, vision, and point cloud widgets throw when no `WidgetsProvider` sits above them, as the other widgets do. They used to render without picture-in-picture. Wrap the page once in `WidgetsProvider`.
