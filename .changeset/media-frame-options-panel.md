---
'@viamrobotics/test-widgets': minor
---

A media frame draws its controls in an options panel, where it drew them in rows under the media. An options button over a bottom corner of the media opens the panel, which holds the source, the actions, the fit, the checkboxes, the host's own controls, and the poll control. This changes `Camera.LiveFeed`, `Camera.GetImages`, `Camera.GetPointCloud`, `Vision.OverlayFeed`, `Vision.CaptureAllFromCamera`, `Vision.GetObjectPointClouds`, and the SLAM point cloud map. The Mode toggle of `Camera.LiveFeed` stays under the feed. `MediaFrame.Root` takes `optionsCorner`, which point cloud frames set to `bottom-left` to clear the view gizmo. The registry lists `liveFeed` as height `lg`, where it was `xl`, since the feed is shorter without its rows.
