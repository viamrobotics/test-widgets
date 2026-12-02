---
'@viamrobotics/test-widgets': minor
---

Add a GetStatus widget, exported as `ResourceGetStatusWidget`. It reads the resource's `getStatus` and shows the result as read-only JSON, with Pause, Refresh, and a rate picker. Inside a host's `Section.Scope` it registers its method, loading state, and errors there. A resource whose client the UI does not hold, such as an ML model service, shows a notice that GetStatus is not supported in the UI.
