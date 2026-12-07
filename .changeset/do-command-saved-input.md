---
'@viamrobotics/test-widgets': minor
---

Let a host save the DoCommand input. `ResourceDoCommandWidget`, the component `doCommand` resolves to, takes a bindable `input`, the command text. Bind it with `bind:input`, or `bind:input={get, set}` to save each edit. Without a binding it keeps the input in local storage as before.
