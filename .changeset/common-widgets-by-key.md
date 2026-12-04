---
'@viamrobotics/test-widgets': minor
---

Resolve `doCommand` and `getStatus` by key for any resource. The `/widgets` entry exports `commonWidgets`, which holds the two as `api` widgets with a `size`, and `resolveResourceWidget(resource, key)`, which checks the resource's own entry and then `commonWidgets`. Generic components and services, pose trackers, data managers, and APIs a module defines have no entry in `resourceWidgets`, and both keys resolve for them too. `widgetsForResource` and each entry's key order are unchanged.
