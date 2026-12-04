---
'@viamrobotics/test-widgets': patch
---

Line up held-back fields with the other fields in their widget. A field that cannot take a change right now, such as GetAudio's fields during a capture or the servo slider during another move, no longer sits inside a tooltip wrapper. It still reads as disabled and keeps focus, and a screen reader still hears the reason, but the reason no longer shows in a tooltip on hover or focus. Buttons keep their tooltips.
