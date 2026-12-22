---
'@viamrobotics/test-widgets': patch
---

Fix a nested `WidgetsProvider` keeping separate resource state, which let queued jogs outlive Stop.
