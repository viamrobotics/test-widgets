---
'@viamrobotics/test-widgets': minor
---

Let a host save the DoCommand input. `ResourceDoCommandWidget`, the component `doCommand` resolves to, takes `initialInput`, the text to start from, and `onInputChange`, called with the text on every edit. Without them it keeps the input in local storage as before.
