# @viamrobotics/test-widgets

## 1.6.2

### Patch Changes

- 293241c: Arm, gantry, gripper, servo and motion moves hold back while the position read fails, so no old position is sent.
- e4960a7: Fix a live update dropping the selection in a focused number field. Requires `@viamrobotics/prime-controls` 0.14.2 as a peer.
- 293241c: Jog sliders always finish a drag, so one let go while held back is never added to the next step.
- 293241c: Motion.Move reads the current pose every 500 ms, so fields you have not edited follow the component.
- 293241c: Arm.MoveToPosition says how far Move arm will take the arm, and how far it turns, before you press it.

## 1.6.1

### Patch Changes

- b2ba898: Widgets with an action and no input fields put the button at the left and show progress inside it.
- 0ef4307: Fix `Slam.Map` ignoring clicks. A click on the map sets the destination that `Slam.MoveOnMap` moves to.

## 1.6.0

### Minor Changes

- 9cb9720: The error indicator opens a panel that lists every error with a copy button.
- 62831a9: Deprecates the `api` prop of `Section.Method` in favor of `Section.Docs`.
- 78de770: `CustomControlWidget` takes an optional `model` prop that names its heading.
- 9cb9720: Requires `@viamrobotics/prime-controls` 0.14, `@viamrobotics/prime-ui` 0.12, and `@viamrobotics/tailwind-config` 1.17 as peers.
- 78de770: `Discovery.ResourcePreview` has a button that copies every chosen config.
- 9cb9720: Every pose editor field has a reset button that shows its live value.

### Patch Changes

- a4c7ba8: The fetch buttons in `Camera.GetImages`, `Camera.GetPointCloud`, and `Slam.GetPointCloudMap` sit at the right.
- 7008ced: Movement sensor velocity and acceleration show X, Y, and Z on one row, with the unit in the label.
- 1700f9e: `Arm.Joints` always shows Home, held back until a home position is set.
- a75e8e9: Stop buttons sit at the right of their widget and say when a stop fails.
- 633d581: The Motor zero buttons read "Set as zero", as in Encoder.
- 7635a38: `Slam.GetPosition` shows each vector on one row, with dashes until the first reply.
- 861e2a3: `Arm.GetEndPosition` and the `Arm.Jog` world position show X, Y, and Z on one row, with the unit in the label.
- 9cb9720: Inline buttons share one compact size.
- 7008ced: `MovementSensor.GetReadings` offers no copy button when there are no readings.
- f5947eb: `AudioInput.GetAudio` and the `AudioOutput` play widgets show progress and failures beside the button.
- a75e8e9: The `Board.PowerMode` confirm button names the Offline deep duration.
- f4060d4: Base input messages open in a tooltip below the field.
- a4c7ba8: Camera widgets and `Slam.GetPointCloudMap` leave 8 px between their parts.
- 9cb9720: Refresh icons have a tooltip.
- 6fae3ed: `ChatModel.Chat` and `ChatModel.Adapters` show their status beside the buttons.
- ce09122: `InputController.TriggerEvent` input messages open in tooltips, one for each field.
- 1fce118: `Gantry.QuickMove` marks each axis when its length is unknown, and one Refresh button reads positions and lengths.
- a75e8e9: Pose reset buttons take the width of the longest live value in their group.
- fd95795: Servo widgets use the same spacing as the other widgets.
- 827c857: The lines in `PowerSensor.ReadingHistory` start at the same point.
- 5c1fa1e: The `Gripper.GoToInputs` reset buttons show the live value.
- 1fce118: The `Gantry.MoveToPosition` reset buttons show the live position.
- a4c7ba8: `Camera.GetPointCloud` and `Slam.GetPointCloudMap` no longer offer picture-in-picture.
- 1fce118: Gantry input messages open in a tooltip below the field.
- ce09122: The web gamepad badge has a "Gamepad" label.
- 5cff03a: A failed copy or paste shows a red clipboard icon, also on the copy button of an inline error line.
- 13a07c8: Invalid JSON in `DoCommand`, `Task.Run`, and `Motion.Move` shows in the error indicator.
- 9cb9720: Control headings show a plain title with no docs link.
- b1d8625: `AudioInput.GetAudio` no longer lists every returned chunk, and its totals have a "Capture" heading.
- ce09122: `InputController.GetEvents` values fill the row and keep their width.
- 78de770: The loading bars in `Discovery.ResourcePreview` no longer move the content.
- 1edcebd: `Slam.MoveOnMap` and `Slam.GetInternalState` show progress and failures beside the button.
- d1b9da1: `MLModel.Infer` input messages open in tooltips, and format notes sit in info icons.
- e24a69d: `Gantry.MoveToPosition` says when a move fails.
- b1d8625: `AudioInput.GetAudio`, `AudioOutput.Play`, `AudioOutput.PlayStream`, and `AudioOutput.PlayFile` show input errors in tooltips.
- 080b158: Reset fields in `Gantry.MoveToPosition` replaces Set fields to current and also resets speeds.
- c9dbab0: Units in labels are in parentheses, as in "Linear (mm/s)".
- 1fce118: `Gantry.GetPosition` and `Gantry.GetLengths` show an empty first row until the first reply.
- 861e2a3: The Move arm button sits at the right.
- a4c7ba8: `Camera.GetPointCloud` and `Slam.GetPointCloudMap` show an empty viewer before the first point cloud.
- d1b9da1: `MLModel.Infer` shows its status beside Execute.
- 6fae3ed: The operations and sessions header keeps its height when the first round trip arrives.
- fd95795: Servo input messages open in a tooltip below the field.
- 85333fb: Board control headings are plural: Pins, Analog readers, and Digital interrupts.
- b1d8625: `AudioInput.GetAudio` fields are 8 px apart.
- 827c857: Encoder resets show their status beside the button.
- 7635a38: `Slam.Map` shows only a Retry button in the map when its properties fail to load.
- d1b9da1: ML model labels line up with the first line of a wrapping value.
- d1b9da1: `MLModel.Metadata` shows "-" for inputs and outputs until they arrive.
- 13a07c8: `Motion.Move` has its Refresh frames button in the heading.
- 57a59f3: `Vision.GetClassifications`, `Vision.GetClassificationsFromCamera`, and `Vision.GetDetections` show input errors in tooltips.
- 861e2a3: The `Arm.Joints` Zero and Home buttons start with the words "Hold to move to".
- aaa73ec: `Gantry.QuickMove` reads the position before each move, so a jog no longer sends another axis to an old position.
- 7008ced: Movement sensor widgets use the same spacing as the other widgets.
- 080b158: `Gantry.MoveToPosition` follows the live position, so its Refresh button is gone.
- 9cb9720: Empty readings show a dash in place of a message.
- 7008ced: The movement sensor map has a smaller panel that closes, without the latitude, longitude, and Center controls.
- 5a72b3f: An input message is centered under the input, not under its label and input together.
- f4060d4: Base widgets use the same spacing as the other widgets.
- a75e8e9: Arm, Board, Button, Gantry, Gripper, StateMachine, and Task widgets show their status on the row of the button.
- 861e2a3: Arm widgets use the same spacing as the other widgets.
- 57a59f3: The vision legend lines its counts up at the right edge.
- 7635a38: `Slam.GetProperties` and `Slam.Map` leave 8 px under their headings.
- cbd8459: The motor hold buttons start with the words "Hold to move".
- 1fce118: Gantry widgets use the same spacing as the other widgets.
- 668fdcd: Vision widgets with a Capture, Execute, or fetch button show progress and failures beside it.
- 1d65d44: The catalog sizes for `Arm.MoveToPosition` and `Motion.Move` now allow any width.
- 78de770: `Discovery.DiscoverResources` shows its status beside the button, with progress dots while it runs.
- 57a59f3: Camera, Return, and Count in the vision widgets fill the width and share one label column.
- b1d8625: `AudioInput.GetAudio` and `AudioOutput.PlayStream` draw Stop in red.
- f4060d4: `Base.SetVelocity` keeps X, Y, and Z on one row at every width, with the unit in the label.
- 827c857: `Sensor.GetReadings` shows "-" until its first readings arrive.
- cbd8459: Motor input messages open in a tooltip below the field.
- ce09122: `InputController.GetEvents` shows the time of each event at the right edge.
- b1d8625: `AudioOutput.PlayStream` no longer prints what the form still needs under its fields.
- 6fae3ed: Stop in `ChatModel.Chat` is red.
- 85333fb: Board input messages open in a tooltip below the field.
- 861e2a3: `Arm.Joints` and `Arm.MoveToPosition` say when a move failed.
- 861e2a3: `Arm.GetJointPositions` shows an empty first row until the first reply.
- 0888986: `Camera.GetImages`, `Camera.GetPointCloud`, and `Slam.GetPointCloudMap` show fetch progress and failures beside the button.
- 5cff03a: A jog dropped because another move was running says "Not sent" under its own row, not as a failure.
- cbd8459: `Motor.GetProperties` reads "Supported" or "Not supported", not "Yes" or "No".
- 7635a38: `Slam.MoveOnMap` puts Execute and STOP at the right and fills the width with its fields.
- 861e2a3: `Arm.GetProperties` reads "Supported" or "Not supported", not "Yes" or "No".
- 13a07c8: Task and Motion widgets use the same spacing as the other widgets.
- 5a72b3f: An open input message stays open when the field is clicked.
- fd95795: `Servo.Move` shows progress dots on Execute while the move is in flight.
- 861e2a3: `Arm.MoveToPosition` says that motion planning attempts to avoid obstacles.
- cbd8459: A motor that is not powered shows a gray dot, not a red one.
- ca79b44: The Gripper Open and Grab buttons have open and closed gripper icons.
- 9cb9720: Buttons with a tooltip line up with the field beside them.
- c0f1d49: The `Servo.Move` field is labeled "Angle", which leaves more room for its value.
- 9cb9720: The Stop button is compact and no longer uses a monospace font.
- 827c857: Encoder and PowerSensor widgets use the same spacing as the other widgets.
- 85333fb: Board readouts show the label beside the value.
- 13a07c8: `DoCommand`, `Task.Run`, and `Motion.Move` show their status beside the button.
- 85333fb: Board control headings sit closer to their fields.
- 861e2a3: Arm input messages open in a tooltip below the field.
- a4c7ba8: `Camera.GetProperties` lists intrinsics and named distortion parameters one per row.
- b1d8625: The `AudioOutput` Play and Start stream buttons sit at the right, in line with the fields.
- b1d8625: `AudioInput.GetAudio` shows "ns" as the unit of Previous timestamp.
- 85333fb: `Board.StreamTicks` shows a red outline Stop button, and its buttons sit at the right.
- 9cb9720: API widget headings show a plain method name with a separate docs icon.
- 5c1fa1e: Gripper, Switch, and Button widgets use the same spacing as the other widgets.
- 78de770: `Discovery.DiscoverResources` has one Copy JSON button for all configs.
- cbd8459: Motor widgets use the same spacing as the other widgets.
- f4060d4: The `Base.QuickMove` pad starts with the words "Hold to drive".
- 6fae3ed: `ChatModel.Chat` and `ChatModel.Adapters` say when an action fails.
- 7008ced: `MovementSensor.GetCompassHeading` draws an arrow that points along the heading.
- d1b9da1: `MLModel.Metadata` lists associated files with their descriptions.
- 9f11332: Motor Move shows its status beside its buttons, as "Moving" and "Moved".
- 9cb9720: Status lines turn red when a call fails.
- 68f1404: An empty field in Base Spin or MoveStraight says what to enter.
- 7008ced: `MovementSensor.GetAccuracy` shows Fix quality as a readout.
- 7008ced: Movement sensor widgets draw every row from the start, with a dash until the first value.
- 85333fb: Analog reader and digital interrupt entries show their value beside the name.
- fd95795: The `Servo.Move` reset button shows the live angle.
- 57a59f3: Vision geometry values have their axis label inside the box and the unit in the group label.
- efcc26f: The tooltip of a copy or paste button stays open after a click and says how it went.
- fd95795: The `Servo.Move` field no longer turns red before the first read.
- 6fae3ed: The operations and sessions panel shows one loading bar, under its heading.
- 9cb9720: Pose, joint, and gripper input messages open in a tooltip below the field, including on a tap.
- 7abc483: The Encoder zero control is titled "Set zero position", and the zero buttons read "Set as zero".
- a75e8e9: Each pin, analog reader, and digital interrupt in the Board lists shows its own status.

## 1.5.2

### Patch Changes

- 73dc659: `Motion.Move` defaults its destination frame to `world`, where it used the component's parent frame.

## 1.5.1

### Patch Changes

- fd14a7e: Task.Status draws its progress below the pill and keeps that line's height, so nothing moves when progress appears.

## 1.5.0

### Minor Changes

- 0e1219c: `GetProperties` widgets read once and draw a Refresh button instead of polling. The registry lists the arm and encoder ones as height `sm` and the movement sensor one as `md`.
- 0e1219c: Add `Task.Status`, a phase and progress pill, registered as `status`. `Task.GetTaskStatus` now needs a `WidgetsProvider`.
- 0e1219c: Status widgets such as `IsMoving` and `IsPowered` poll every 500 ms and no longer draw the poll control.

### Patch Changes

- 0e1219c: Fix eight widgets, such as `AudioInput.Listen` and `Encoder.ZeroPosition`, padding themselves instead of drawing flush.

## 1.4.2

### Patch Changes

- 2901c79: Require `@viamrobotics/svelte-sdk` 1.6.2, which sends Stop and other commands while the browser reports itself offline.
- 2901c79: Fix camera stream resolution options and changes being held until reconnect while the browser reports itself offline.
- 2901c79: Fix a nested `WidgetsProvider` keeping separate resource state, which let queued jogs outlive Stop.
- 2901c79: Fix widgets that read two queries, such as `Gantry.QuickMove`, staying in their loading or error state after both answered.
- 2901c79: Fix `Arm.MoveToJointPositions` sending a queued jog after `Arm.Stop` is pressed.
- 2901c79: Draw a widget's loading bar under its heading, or under the host's header in a pane, not over the title.
- 2901c79: Fix `Camera.GetPointCloud`, `Camera.GetImages`, and `Vision.GetObjectPointClouds` sharing results, errors, and loading with live views of the same camera.

## 1.4.1

### Patch Changes

- 1600faf: `Arm.ManualMode` always draws its section. For an arm that does not report manual mode in `getProperties`, it says "This arm does not support manual mode." While the properties load it shows the loading bar, and a failed `getProperties` shows in the error indicator. It rendered nothing in all three cases, which left an empty space where a host placed it and hid the failure.

## 1.4.0

### Minor Changes

- 429c7ed: A host form passed to `createAddImageToDatasetContext` gets the capture's `partID` in its props, and `onconfirm` gets the capture's `partID`, `resourceName`, and `methodName` as its second argument. `DatasetFormProps` and `DatasetCaptureSource` type them.
- 429c7ed: `CameraStream` plays one camera's live stream in a `<video>` and draws nothing else. It takes `partID`, `resourceName`, `class`, and `onerror`, needs no `WidgetsProvider`, and is exported from the package root, so the widget catalog gets no new key.
- 429c7ed: `VIAM_DEPTH_MIME_TYPE` and `encodeViamDepthBlob`, which turns a depth frame into a PNG blob, are exported from the package root.
- 429c7ed: `MovementSensor.GetReadings` and `PowerSensor.GetReadings` take `startPaused`. With it, the widget reads once and waits for Resume, until the person picks Pause, Resume, or a rate of their own.
- 429c7ed: A media frame draws its controls in an options panel, where it drew them in rows under the media. An options button over a bottom corner of the media opens the panel, which holds the source, the actions, the fit, the checkboxes, the host's own controls, and the poll control. This changes `Camera.LiveFeed`, `Camera.GetImages`, `Camera.GetPointCloud`, `Vision.OverlayFeed`, `Vision.CaptureAllFromCamera`, `Vision.GetObjectPointClouds`, and the SLAM point cloud map. The Mode toggle of `Camera.LiveFeed` stays under the feed. `MediaFrame.Root` takes `optionsCorner`, which point cloud frames set to `bottom-left` to clear the view gizmo. The registry lists `liveFeed` as height `lg`, where it was `xl`, since the feed is shorter without its rows.

### Patch Changes

- 429c7ed: `widgetKeyFromLegacyId` converts the arm's 0.20.0 `quick-move` to `moveToJointPositions`, where it returned `joints`. The old widget called the arm's `moveToJointPositions`, and `Arm.Joints` moves through the motion service, so it needs a frame and kinematics.
- 429c7ed: `Gantry.QuickMove` jogs when `getLengths` fails. The lengths count as unknown, so a jog has no upper bound. A warning under the axes says so, and the section still shows the error with a Retry.
- 429c7ed: `MovementSensor.GetPosition`, `GetOrientation`, `GetCompassHeading`, `GetLinearVelocity`, `GetAngularVelocity`, and `GetLinearAcceleration` read `getProperties` first and poll only a call the sensor supports. For a call it does not support, the widget says the sensor does not report that reading, where it polled the call every second and showed its error.
- 429c7ed: `MovementSensor.PositionMap` runs no timer of its own for a read that `MovementSensor.GetPosition` or `MovementSensor.GetCompassHeading` polls for the same sensor. Pause on either widget now stops its readout, and the map adds no requests beside them. These three widgets now need a `WidgetsProvider` above them.

## 1.3.0

### Minor Changes

- 06dd7fd: `Motion.Move` takes `componentName`, the frame its Component menu starts on. A host that shows the widget on one component's card passes that component, so the form no longer opens on the first movable frame of the machine.
- cab8131: Requires `@viamrobotics/svelte-sdk` 1.6.1.

### Patch Changes

- 06dd7fd: `Arm.Jog` and `Arm.MoveToPosition` read the frame system once instead of every 5 seconds. The machine watcher already refetches it when the config changes, and each widget on the page ran its own timer, so an arm card fetched a large frame system twice per interval.
- cab8131: The camera card's Live feed shares one stream with other views of the same camera, so opening a second view no longer fails after 5 seconds.
- 06dd7fd: `Vision.CaptureAllFromCamera`, `Vision.GetDetectionsFromCamera` and `Vision.GetObjectPointClouds` no longer throw `Cannot access before initialization` on mount when the query library reads a query's arguments as the query is created.

## 1.2.0

### Minor Changes

- effbf2a: Add the `ChatModel` namespace for the `rdk:service:chat_model` API: `ChatModel.Chat` streams replies from `chat` with model choice, system prompt, temperature, token limit, tool calls, and token usage; `ChatModel.ListModels` lists served models and adapters; `ChatModel.Adapters` loads a LoRA adapter from a path or URL and unloads it. They are registered as `chat`, `listModels`, and `adapters`. Needs the `@viamrobotics/sdk` release that adds `ChatModelClient`.
- 01812de: Add the `StateMachine` and `Task` widget namespaces for the `rdk:service:state_machine` and `rdk:service:task` APIs, with test card recipes and docs pages. `ResourceTriplets` and the client map now know both APIs, so DoCommand and GetStatus work for them too.

## 1.1.2

### Patch Changes

- 8f96470: Sensor, power sensor and movement sensor `GetReadings` draw Copy JSON at the end of the heading row, where it took a row of its own above the readings. Under a host's `Section.Scope` header it keeps its own row.

## 1.1.1

### Patch Changes

- 889cdc6: Move camera control mode toggles below image

## 1.1.0

### Minor Changes

- 4e38671: Add `Gripper.PercentOpen`, steppers and a slider that move the gripper with `SetPercentOpen` from 0% closed to 100% open, sent once the row goes quiet, and read the live opening from `GetPercentOpen`, plus `Gripper.SetPercentOpen`, `Gripper.GetPercentOpen`, and `Gripper.GetProperties`, registered for the gripper resource as `percentOpen`, `setPercentOpen`, `getPercentOpen`, and `getProperties`. `Gripper.PercentOpen` renders nothing unless the gripper's `GetProperties` reports `percentOpenSupported`, and `Gripper.SetPercentOpen` and `Gripper.GetPercentOpen` are held back with a hint, so a gripper without it, or a machine whose RDK has no gripper `GetProperties`, moves as it did before. `Gripper.Stop` drops a `Gripper.PercentOpen` target not yet sent, and now throws without a `WidgetsProvider` above it. Needs `@viamrobotics/sdk` 0.80.1 or later, which adds `GripperClient.setPercentOpen`, `getPercentOpen`, and `getProperties`.

### Patch Changes

- ba15fbf: Every non-Motor widget and both common widgets now have an `@component` doc block, shown on editor hover.
- ba15fbf: Every `Motor` widget now has an `@component` doc block, shown on editor hover. It says what the widget does, the RDK method it calls, its conflict group, and the config props it takes.
- 5da86a8: Fix arm api widget kind

## 1.0.1

### Patch Changes

- c7c6d1a: The package root now exports `useSectionScope` and its `SectionScope` type, so a host can read the nearest `Section.Scope`'s errors, method, and docs link.

## 1.0.0

### Major Changes

- 8069f7d: Motor widgets export as the `Motor` namespace, such as `Motor.SetPower`. `MotorWidget` and the flat `Motor*Widget` exports are removed.
- 8e0d762: The gripper widgets export under the `Gripper` namespace, such as `Gripper.OpenGrab`. `GripperWidget` and the flat `Gripper*Widget` exports are removed.
- d34e685: The switch widgets export under the `Switch` namespace: `Switch.SetPosition`. `SwitchWidget` and `SwitchPositionWidget` are removed.
- 6ba0f05: The base widgets export under the `Base` namespace, such as `Base.QuickMove`. `BaseWidget` and the flat `Base*Widget` exports are removed.
- 0ebba0f: The audio input widgets export under the `AudioInput` namespace, such as `AudioInput.Listen`. `AudioInputWidget` and `AudioInputGetPropertiesWidget` are removed.
- 03a7e67: New required peer `@viamrobotics/visualization` 4: import its stylesheet and dedupe `three` in Vite. Peers rise to `three>=0.185`, `@threlte/core>=8.6.1`, `@threlte/extras>=9.22.3`.
- 5e04c3f: Map Satellite and Follow controls are checkboxes, and `LngLatInput` fields are labeled Lat and Lng.
- d3145f9: Requires `@viamrobotics/prime-editor` 0.2 as a peer.
- dd8d89d: `clientForResource` is renamed `findResourceClient`. Import `findResourceClient` instead.
- dd8d89d: `getResourceAPI` is renamed `formatResourceAPI`. Import `formatResourceAPI` instead.
- 30057b9: The discovery widgets export as `Discovery.ResourcePreview`, which takes `onaddcomponent` and `componentPreview`, and `Discovery.DiscoverResources`. `DiscoveryWidget` is removed.
- 5e04c3f: `FollowControls` drops `onChange` for `bind:following`, and `GeoPose` and `Waypoint` are removed.
- d38c292: The SLAM widgets export under the `Slam` namespace, such as `Slam.Map`. `SlamWidget` and `SlamGetPositionWidget` are removed.
- ad4dc57: The audio output widgets export under the `AudioOutput` namespace, such as `AudioOutput.PlayStream`. `AudioOutputWidget` and `AudioOutputGetPropertiesWidget` are removed.
- 4686af5: The input controller widget exports as `InputController.WebGamepad`, which forwards only while "Forward gamepad" is on. `InputControllerWidget` is removed.
- 5e04c3f: Remove navigation widgets, `NavigationMap`, `NavigationTab`, and every type they exported until SDK 0.78's API is supported.
- 69e5384: The servo widgets export under the `Servo` namespace, such as `Servo.Move`. `ServoWidget` and the flat `Servo*Widget` exports are removed.
- af67cf4: The movement sensor widgets export under the `MovementSensor` namespace, such as `MovementSensor.GetPosition`. `MovementSensorWidget` and the flat `MovementSensor*Widget` exports are removed.
- c7689cc: The board widgets export under the `Board` namespace, such as `Board.GetGpio`. `BoardWidget` and `BoardReadWritePinsWidget` are removed.
- 2d8cc98: `@viamrobotics/prime-core` is no longer a peer dependency, and `svelte-tweakpane-ui` is no longer a dependency. No widget uses either.
- a819a8d: Replace `./registry` with `./widgets`: `resourceWidgets` and `widgetsForResource`. Widget ids move from kebab-case to camelCase keys. `ResourceAPIWidget` is removed.
- eb65431: Requires `@viamrobotics/prime-controls` 0.12, `@viamrobotics/prime-ui` 0.10, and `@viamrobotics/tailwind-config` 1.16, the versions `@viamrobotics/prime-map` 0.3 depends on.
- 58dba5b: Requires `@viamrobotics/prime-controls` 0.11.1, `@viamrobotics/prime-ui` 0.9, `@viamrobotics/tailwind-config` 1.15, and `@tanstack/svelte-query` 6 as peers.
- 221c31e: `WidgetsProvider` runs the page's Picture-in-picture player, for cameras on any part. `providePip` and `usePip` are removed. Delete the `providePip` call. A media widget outside a `WidgetsProvider` hides its Picture-in-picture action.
- 063b3b2: The power sensor widgets export under the `PowerSensor` namespace: `PowerSensor.GetVoltage`, `PowerSensor.GetCurrent`, and `PowerSensor.GetPower`. `PowerSensorWidget`, `PowerSensorGetVoltageWidget`, `PowerSensorGetCurrentWidget`, and `PowerSensorGetPowerWidget` are removed.
- d3145f9: The motion Move widget exports as `Motion.Move`. `MotionServiceWidget` and `MotionMoveWidget` are removed.
- 97a8ab7: The encoder widgets export under the `Encoder` namespace: `Encoder.GetPosition`. `EncoderWidget` and `EncoderGetPositionWidget` are removed.
- 9acef4e: The vision widgets export under the `Vision` namespace, such as `Vision.OverlayFeed`. `VisionServiceWidget`, `labelToColor`, `getImageSize`, and `Size` are removed.
- b89f023: The ML model widgets export under the `MLModel` namespace: `MLModel.Metadata` and `MLModel.Infer`. `MLModelServiceWidget` and `MLModelServiceMetadataWidget` are removed.
- dd8d89d: `SlamMap2D` takes `onclick` in place of `onClick`. Component events are lowercase, like DOM events.
- 5e04c3f: `useMapLibre` and its hooks return plain reactive values instead of stores.
- 5d0cf20: Arm widgets export as the `Arm` namespace. `ArmWidget`, the flat `Arm*Widget` exports, and the `quick-move` widget are removed.
- 292c487: The sensor widget exports under the `Sensor` namespace: `Sensor.GetReadings`. `SensorWidget` is removed.
- 221076a: The gantry widgets export under the `Gantry` namespace, such as `Gantry.Home`. `GantryWidget` and the flat `Gantry*Widget` exports are removed.
- 5e04c3f: `CenterControls` remembers the map view only when given a `storageKey`.
- 6aadafd: The button widget exports under the `Button` namespace: `Button.Push`. `ButtonWidget` and `ButtonPushWidget` are removed.
- 5e04c3f: Root `MapLibre` and the map exports now come from `@viamrobotics/prime-map`. `MapLibre` drops `onCreate`, `onMove`, and `onResize`.
- 2d8cc98: The deprecated `hasWidget` export is removed. Use `isKnownResource`.
- f9f21bf: Camera, vision, and point cloud widgets throw when no `WidgetsProvider` sits above them, as the other widgets do. They used to render without picture-in-picture. Wrap the page once in `WidgetsProvider`.
- 4ed53b4: The camera widgets export under the `Camera` namespace: `Camera.LiveFeed`. `CameraWidget` and `LiveOrPollingVideo` are removed.
- 58dba5b: Widgets no longer pad themselves. A widget draws flush to its own box, so camera, point cloud, and map media fill the widget's width. The host adds the space around each widget, for example `p-2` on the element that holds it. A widget's `size` still measures its own box, without that padding. Without their own padding, 40 widgets list one height band lower in `resourceWidgets`, such as the arm `Jog` at `md`, every `IsMoving` at `sm`, and the gantry `MoveToPosition` at `lg`.

### Minor Changes

- 221076a: Add `Gantry.GetLengths`, `Gantry.Stop`, and `Gantry.HomingStatus`, registered for the gantry resource as `getLengths`, `stop`, and `homingStatus`.
- 063b3b2: Add `PowerSensor.GetBatteryPercent`, with the charging state when reported, `PowerSensor.GetReadings`, and `PowerSensor.ReadingHistory`, a line of recent samples.
- d34e685: Add `Switch.GetPosition` and `Switch.GetNumberOfPositions`.
- 8069f7d: `RefetchController` becomes a poll control: a Pause/Resume toggle, then the rate picker or Refresh. Adds 500 ms, drops "Manual refresh".
- 4ed53b4: Add `Camera.GetImages`, `Camera.GetPointCloud`, and `Camera.GetProperties`. `GetImages` takes any list of source names and draws one frame per returned image.
- ab90aa5: Resolve `doCommand` and `getStatus` by key for any resource. The `/widgets` entry exports `commonWidgets`, which holds the two as `api` widgets with a `size`, and `resolveResourceWidget(resource, key)`, which checks the resource's own entry and then `commonWidgets`. Generic components and services, pose trackers, data managers, and APIs a module defines have no entry in `resourceWidgets`, and both keys resolve for them too. `widgetsForResource` and each entry's key order are unchanged.
- ab90aa5: Let a host save the DoCommand input. `ResourceDoCommandWidget`, the component `doCommand` resolves to, takes a bindable `input`, the command text. Bind it with `bind:input`, or `bind:input={get, set}` to save each edit. Without a binding it keeps the input in local storage as before.
- 8069f7d: Line up the label column in every widget that stacks labeled readouts or fields. The column is as wide as the widest label, up to 40% of the widget, so a short label no longer leaves room unused and a readout such as `GetPower`'s no longer truncates beside a fixed 124 px label.
- 8e0d762: Rebuild the gripper widgets on `@viamrobotics/prime-controls`.
- 58dba5b: Section error indicators are named for their method, such as "Stop: 1 error, copy to clipboard".
- ab90aa5: Add a GetStatus widget, exported as `ResourceGetStatusWidget`. It reads the resource's `getStatus` and shows the result as read-only JSON, with Pause, Refresh, and a rate picker. Inside a host's `Section.Scope` it registers its method, loading state, and errors there. A resource whose client the UI does not hold, such as an ML model service, shows a notice that GetStatus is not supported in the UI.
- 58dba5b: Export `./styles.css`, a Tailwind entry that generates the widgets' classes and loads prime-map's stylesheet in a host app.
- 30057b9: `Discovery.ResourcePreview` groups variants per resource with an attribute picker. `Discovery.DiscoverResources` runs on press, and each result copies its config.
- d3145f9: Rebuild the motion Move widget on `@viamrobotics/prime-controls`, with its extra arguments in a JSON editor.
- 69e5384: Add `Servo.MoveTo`, registered for the servo resource as `moveTo`.
- 8e0d762: Add `Gripper.Status`, `Gripper.GetCurrentInputs` and `Gripper.GoToInputs`.
- 97a8ab7: The polling encoder widgets can be paused, refreshed by hand, and set to a slower or faster rate.
- ab90aa5: Add `widgetKeyFromLegacyId(api, id)` to the `/widgets` entry. It converts a widget id saved against 0.20.0, plus the resource's API triplet, to its catalog key, or `undefined` for a removed id or one 0.20.0 did not have on that triplet. Most ids only change case. The arm's `quick-move`, which jogged each joint, becomes `joints`, and its `manual-mode` becomes `manualMode`. `do-command` and `get-status` become the common keys for any triplet.

  `widgetKeyFromLegacyId` is deprecated from the start, and will be removed in an upcoming release. Convert saved ids once and store the keys.

- 03a7e67: The point cloud view gains measure, Fit scene in view, Reset camera, and orthographic. "Camera up vector" becomes "Up axis".
- a819a8d: Add `WidgetsProvider`, required once per page above any widget that shares state for one resource.
- 5d0cf20: Rebuild the arm widgets on `@viamrobotics/prime-controls`, and add Jog, Joints, GetEndPosition, SetManualMode, GetManualMode, and GetProperties.
- 4686af5: Add `InputController.GetEvents`, the last event of each control with a poll control, and `InputController.TriggerEvent`, which sends any event.
- 84d73a2: `DoCommandWidget` edits in prime-editor's `CodeEditor`, shows JSON errors under it, and reads "Execute failed" when a command fails.
- 97a8ab7: Add `Encoder.GetProperties`, `Encoder.ResetPosition`, and `Encoder.ZeroPosition`, a readout of each supported position type with a confirmed reset.
- 221c31e: `createAddImageToDatasetContext` accepts a host form, `{ form, onconfirm }`, and `useAddToDatasetAction` reads it for a media frame.
- 221076a: Rebuild the gantry widgets on `@viamrobotics/prime-controls`.
- 5d0cf20: Join each field's reset button to its frame with the `NumberField` and `Point` `action` prop, in the servo, gripper, gantry, and arm pose editors. The button now stays drawn and dims while the field is unedited, instead of hiding.
- 9acef4e: `Vision.OverlayFeed` draws every object over the camera's point cloud, and each listed object opens in a Preview scene.
- c7689cc: Add one `Board` widget per API method, and the `Board.Pin`, `Board.AnalogReader`, `Board.DigitalInterrupt` and `Board.PowerMode` controls.
- 9d99e7b: Every `resourceWidgets` widget carries a `size` of type `WidgetSize`. `WIDTH_CLASS_PX` and `HEIGHT_BAND_PX` give its classes and bands in px.
- 84d73a2: The operations and sessions panel can pause, refresh, and pick its polling rate. A failed Kill reads "Kill failed".
- 6ba0f05: Rebuild the base widgets on `@viamrobotics/prime-controls`.
- 4ed53b4: The point cloud frames of `Camera.GetPointCloud` and `Camera.LiveFeed` gain Add to dataset when the host provides a dataset form.
- 69e5384: Rebuild the servo widgets on `@viamrobotics/prime-controls`.
- af67cf4: Add `MovementSensor.GetLinearVelocity`, `GetAngularVelocity`, `GetLinearAcceleration`, `GetProperties`, `GetReadings`, and `PositionMap`, a position and heading map. `@viamrobotics/prime-map` is now a dependency.
- 8069f7d: Rebuild the motor widgets on `@viamrobotics/prime-controls`, and add Move, ResetZeroPosition, GetPosition, GetProperties, Stop, and IsPowered.
- 97a8ab7: `Encoder.GetPosition` gains a Position type field for ticks or degrees, starting on a type the encoder supports.
- 063b3b2: The polling power sensor widgets can be paused, refreshed by hand, and set to a slower or faster rate.
- 9acef4e: `Vision.CaptureAllFromCamera` can ask for 3D detections and shows them with the response's `extra`. `Vision.GetProperties` shows whether 3D detections are supported.
- d38c292: `Slam.GetPosition` shows the pose as returned, in millimeters, and copies it unconverted. It draws the poll control.
- 58dba5b: Export `Section`, whose `Section.Scope` lets a host draw the frame around a widget.
- b89f023: `MLModel.Infer` sends typed input tensors seeded from metadata, checks data against shape, and shows each output's type, shape, and values.
- 6ba0f05: Add `Base.GetProperties`, registered for the base resource as `getProperties`.
- c7689cc: Rebuild the board widgets on `@viamrobotics/prime-controls`.
- 69e5384: `Servo.Move` takes `minDegrees` and `maxDegrees` and holds Execute back outside them. `Servo.Stop` needs a `WidgetsProvider` above it.
- 84d73a2: `CustomControlWidget` sizes its frame from guest layout reports, with no viewport cap, and takes a bounded `onlayout` prop.

### Patch Changes

- 84d73a2: `CustomControlWidget` shows prime's progress bar while loading and stops it at the first guest message.
- 5d0cf20: Draw the arm Jog control's "Position in world" values as readout boxes, with the axis label inside each box and the unit at its right edge, matching the movement sensor readouts. The boxes stack one per line until three fit side by side without cutting a value short.
- 5d0cf20: Shorten the arm `MoveToPosition` banner copy so it fits on one line at card width. When the arm has no frame, the banner shows the title "No obstacle avoidance" with the reason below it.
- 221c31e: A dataset context made without a handler no longer offers Add to dataset.
- 4ed53b4: The camera feed reports the pixel under the cursor once a frame is drawn, instead of reading 0x0.
- 8069f7d: Put the fields of the base `Spin`, `MoveStraight`, `SetPower` and `SetVelocity` widgets and the motor `SetPower`, `SetRPM`, `GoFor`, `GoTo` and Quick move widgets below their heading, as in every other widget. In a wide container they sat beside the heading instead.
- 8069f7d: Buttons that call the machine, such as Execute, Get, Move, and Retry, now draw dark. Buttons that only change the form, such as Set fields, Add tensor, Cancel, and Copy, stay light. Press-and-hold and on/off buttons stay light at rest.
- 5d0cf20: Drop the "Jogging executes immediately on release" warning from the arm `MoveToJointPositions` jogging mode. It no longer matched the behavior, since steps and slider drags send once the presses stop, and no other jog widget shows one.
- 221076a: Give the gantry Quick move's Step field a real label, styled like Speed's, with its hint button beside the label. Step and Speed now share one label column, so their controls line up.
- 8e0d762: Drop the state icon inside the gripper `GoToInputs` fields. A field with an invalid number or a drift warning shows it through its frame color and the message below, as every other field does.
- 221c31e: Line up held-back fields with the other fields in their widget. A field that cannot take a change right now, such as GetAudio's fields during a capture or the servo slider during another move, no longer sits inside a tooltip wrapper. It still reads as disabled and keeps focus, and a screen reader still hears the reason, but the reason no longer shows in a tooltip on hover or focus. Buttons keep their tooltips.
- 2d8cc98: Test fixtures no longer ship in `dist`.
- 5d0cf20: Draw the jog rows in the arm `Jog`, `Joints` and `MoveToJointPositions` widgets and the gantry and servo Quick move widgets like every other field. The row label takes the field label style and shares one label column with the fields beside it. The value shows in a readout box at the right of the slider, and a move in progress colors that box instead of a badge above the track. The rows lose their dividers and take the field spacing. In a narrow pane the slider moves to its own line below the step buttons, so it keeps a usable length.
- 5e04c3f: The `maplibre-gl` peer range is `^6`, matching prime-map.
- 58dba5b: Draw a control's title in the same monospace face as a method name, so control and API widget headings match.
- af67cf4: Draw the movement sensor velocity, acceleration, and orientation readouts with the axis label inside each box at its left, as a `Point` field draws it. The labels no longer sit on their own line above the values. The boxes stack one per line until the widget is wide enough to show every value side by side without cutting it short.
- 5d0cf20: Bound the pose editor's orientation fields. OX, OY, and OZ step within ±1, and θ within ±180° or ±π rad. Typing outside the bounds still works. With the shorter values, the four orientation fields share one row in a 389 px container in either unit.
- 1169ebd: The pose editor's axes share one row from 424 px and Position sits beside Orientation from 856 px, and the base velocity axes share one row from 448 px, so these layouts no longer shift with platform or font.
- 5d0cf20: Put the pose editor's θ field in one row with OX, OY and OZ, as the fourth Orientation axis, with its label inside the field like theirs. The orientation fields drop their per-field reset buttons so the four fit at card width. "Set fields to current" still resets them, and the position fields keep theirs.
- 3487d42: The board Set PWM and Set PWM frequency widgets put Pin beside the value from 360 px and stack them below it.
- 58dba5b: Widgets no longer draw an information icon beside their heading. Its text restated the method's docs, which the method name in the heading links to.
- dd8d89d: The Cloud SLAM notice drops the stray period after its "Learn more" link.
- 221c31e: Keep a feed running after Start feed. With "Start feed automatically" off, the camera point cloud, the camera image feed, and the vision service image and object point clouds went back to their start splash within a second of pressing Start, whenever the machine refreshed.

## 0.20.0

### Minor Changes

- 7a1a2c8: Show the charging state in the `PowerSensorWidget` battery section. It appears as `(charging)` or `(not charging)` after the percent when the sensor's `GetProperties` reports `isChargingSupported`. Raise the `@viamrobotics/sdk` peer range to `>=0.79.2`, where `getBatteryPercent` resolves to `[percent, isCharging]`.

### Patch Changes

- 28467fe: Update `@viamrobotics/post-message-sdk` to 0.4.1, reading the custom control guest's height from its new size report.

## 0.19.0

### Minor Changes

- 34e148e: Show the battery charge in `PowerSensorWidget`. A `GetBatteryPercent` section appears beside current, voltage, and power when the sensor's `GetProperties` reports `isBatteryPercentSupported`. A sensor without a battery, or a machine whose RDK has no `GetProperties`, looks as it did before.
- 00491af: Bump `@viamrobotics/sdk` to 0.79.1 and raise the peer range to `>=0.78.0`.

  SDK 0.78 replaced the navigation service API. Waypoints, obstacles, and modes are gone, and saved locations, routes, zones, and goals take their place. The navigation widget keeps its layout and is ported as a stopgap until it is rebuilt in the next major version:
  - A waypoint is now a saved location with a GPS position. A map click saves one, and the legend deletes one.
  - The Waypoint mode starts a route through every saved location, and Manual cancels the current goal.
  - The Obstacles tab is gone, and the legend lists waypoints only. Zones replaced obstacles, and the widget does not read zones yet. A map click now always adds a waypoint.
  - A navigation service on a local map shows no robot marker and no waypoints.

  A machine on an RDK older than the navigation refactor no longer works with this widget.

## 0.18.0

### Minor Changes

- 67d6304: ML model service Metadata renders in a headed section, exported as `MLModelServiceMetadataWidget`.
- fc47e60: Add `ArmStopWidget` and a `stop` API widget entry for the arm.
- b453948: Gripper Open and Grab widgets render full API sections, joined by `GripperOpenGrabWidget` and `GripperStopWidget`.
- 257bfc3: Servo Move and Quick move widgets render headed sections, joined by `ServoGetPositionWidget` and `ServoStopWidget`.
- cca6cd8: Add `BaseStopWidget` and a `stop` API widget entry for the base.

### Patch Changes

- 6fcde3f: Fix widget error boundaries hiding the error message in Firefox and Safari.
- 4a92190: Request errors in the camera, gantry, movement sensor, operations and sessions, switch, and vision service widgets show on a section error indicator instead of an inline message. The gantry, switch, and vision service widgets gain section headings, and movement sensor units move to a subheading.
- 6fcde3f: Announce new section errors to screen readers without moving focus.

## 0.17.4

### Patch Changes

- 434d90a: Fix the Satellite button on Google Maps maps, including the navigation and movement sensor widgets. `MapLibre` now passes `mapProviderKey` to the map context as `apiKey`. Style reloads keep the current satellite setting and `maxZoom`.

## 0.17.3

### Patch Changes

- ea44e51: Wrap long error messages in the section error tooltip instead of letting them overflow past the tooltip edge

## 0.17.2

### Patch Changes

- 13a756b: Bump `@viamrobotics/post-message-sdk`.

## 0.17.1

### Patch Changes

- 95c51b1: `CustomControlWidget` now names its resource in the bridge handshake, so a control's default `createResourceClient()` targets the resource the card was rendered for instead of staying disconnected.

## 0.17.0

### Minor Changes

- 77c9ee6: Add `CustomControlWidget`, which renders a prebuilt control artifact in a sandboxed iframe (`allow-scripts` only) and hosts it on the part's `RobotClient` through `@viamrobotics/post-message-sdk`, scoped to its own resource. The widget injects a Content Security Policy into every artifact so a control can reach nothing but the bridge, sizes the frame from the guest's reports within `min-h-px max-h-[80vh]`, and contains a failing control in a `<svelte:boundary>` whose `error` snippet receives `{ failure, reset }`. Add `loadCustomControl`, which fetches a resource's artifact over `doCommand({ command: 'get-custom-control' })`, and `prepareArtifact` plus `CUSTOM_CONTROL_CSP`.
- 002ef3c: Sections can keep their content on screen during the first load, with placeholders that pulse while data loads and read "—" when it is missing.
- af691d2: Sections show mutation errors, including those from forms inside them, in a heading indicator that copies them, instead of an error line below their content. Query errors move to the indicator in a later release.
- 8ae43b3: Standalone base and motor method widgets show their method name as a heading linked to its docs, like every other API section.

### Patch Changes

- 7dae4ef: Widget sections show query errors in their heading indicator, and a section's first-load progress follows the queries it reads. Query errors no longer render as a line inside the section.
- 8ae43b3: Widget sections are no longer named landmarks, so screen readers stop listing each API section as a region. Loading bars are announced as "Loading".

## 0.16.0

### Minor Changes

- af23f81: `SectionTitle` and `apiDocsHref` are no longer exported. Both are internal to the widgets.
- 663bc9d: `ConnectionStatus` drops its `connectingClass` and `disconnectedClass` props. To style the connecting or offline state, pass the `connecting` or `disconnected` snippet instead.
- 4ea3fe7: ApiSection and MutationSection wrap their content in an error boundary, so a failing API section shows its error in place instead of taking down the whole resource widget. ConnectionStatus keeps an outer boundary as a last resort. The shared StopWidget renders its own Stop section and requires an api prop.
- 442e80c: `ConnectionStatus` requires its `connected` snippet and drops the `status` prop, which only tests used. It renders a view for every machine connection status, with optional `dialing`, `reconnecting`, `reconnectionFailed` and `disconnecting` snippets beside `connecting` and `disconnected`. A view that crashed recovers when the status changes.

### Patch Changes

- a2effa7: Camera error and loading overlays now scroll with the video feed.
- 284457a: MapLibre renders its children inside the map's own positioned, isolated box, so overlay controls no longer paint over host page elements such as toolbars and popups.
- 8aad9d8: The vision service widget now ships its detection label font inside the package. It no longer needs the host app to serve `/static/fonts/public-sans.json`.
- 663bc9d: Internal section and form components take Svelte `ClassValue` class props and snippet content props, and no longer merge classes with `tailwind-merge`.
- d4a760f: Arm move editors show current values, keep edits while the arm moves, and flag drift.
- 663a82b: Fix the AudioIn and AudioOut section headings linking to missing docs pages.

## 0.15.1

### Patch Changes

- e7c6680: Reduce Arm's ManualMode widget's "Enable after" to 5 seconds

## 0.15.0

### Minor Changes

- 68758f1: The arm MoveToPosition control now uses the arm's `GetProperties` to lock the control-mode toggle to the motion service when the arm reports it cannot take direct cartesian commands.
- 6b9f7dc: Add manual mode controls to the arm widget. Requires `@viamrobotics/sdk` >= 0.75.1 for the arm manual mode API.
- 2588d50: Require maplibre-gl v6 or later as a non-optional peer dependency.

## 0.14.0

### Minor Changes

- 2e9154b: The camera widget accepts an `autoplay` prop. A host passes it when the user expands a collapsed card so the feed starts even though "Start feed automatically" is off; the saved preference itself is left as is.

## 0.13.0

### Minor Changes

- 3df988e: The camera GetImages widget now gives the whole width to the image. The Screenshot, Add to dataset, and Picture-in-picture buttons sit in a wrapping row under the stream instead of a column beside it.
- 9410738: Arm Jogging mode replaces Quick move with selectable jog amounts and hold-to-queue moves.

### Patch Changes

- e9ffbb2: Arm MoveToPosition polls the world-frame pose so Current position stays live.
- e9ffbb2: Arm MoveToPosition offers motion planning only for arms with a frame.
- e9ffbb2: Arm MoveToPosition reseeds its pose editor when the control mode changes.

## 0.12.0

### Minor Changes

- 70ec413: The arm MoveToPosition widget can now route moves through a motion service Move call for planned, obstacle-aware movement. When the machine has a motion service, motion mode is the default with an info banner, and direct arm control sits behind a toggle with a danger warning. With more than one motion service, a select chooses which service handles the move, defaulting to builtin. With no motion service the widget keeps the direct path and shows the danger banner.
- 813d5f4: Source resource lists from machine status, so a resource going unhealthy no longer drops out of the list.

## 0.11.3

### Patch Changes

- e301ca9: SLAM, navigation, and movement-sensor widgets stack their controls above the map in narrow cards, with the map keeping an explicit height, using container queries
- dd37db9: Arm widget switches between Joint Positions and Quick Move with visible toggle buttons.

## 0.11.2

### Patch Changes

- b6b24b3: Arm, encoder, and power-sensor widgets collapse to one column in narrow cards via container queries; input-controller, ML model, and camera header rows wrap; operations and sessions tables scroll horizontally inside their box instead of truncating

## 0.11.1

### Patch Changes

- 1df117f: Motor, base, and gantry widgets stack their Stop/IsMoving sidebar below the controls and wrap their input rows when the card is narrow, using container queries like the servo and gripper widgets

## 0.11.0

### Minor Changes

- c412787: Responsive design pass

### Patch Changes

- 94cb1e1: Fix whitespace in <pre/>

## 0.10.2

### Patch Changes

- 5202b79: Dedupe errors in `Queries` so widgets passing multiple queries against one client no longer crash with `each_key_duplicate` when those queries fail identically

## 0.10.1

### Patch Changes

- 02ed7e0: Export `supportsDoCommand` utility, helpful for building dynamic APIs with the registry
- b622997: Add `ResourceDoCommandWidget`, a registry-conforming DoCommand widget that takes `{ partID, resourceName }` and resolves the full `ResourceName` internally, so it can be dropped into the resource widget registry alongside the other `ResourceWidget`s.

## 0.10.0

### Minor Changes

- 14aa9d9: Auto-show the camera feed by default and add an opt-in "Wait to start feed" toggle persisted per part and component

### Patch Changes

- 99e9828: Reset destination to parent frame on frame select in motion widget
- 9c0912d: Consolidate components into reusable units and bug fix events on the pcd widget

## 0.9.2

### Patch Changes

- d0d6746: deps: remove `@viamrobotics/three` dependency

## 0.9.1

### Patch Changes

- 52a1016: Update motion service widget to have separate `Move` widget and full card with frame and parent select.

## 0.9.0

### Minor Changes

- 6148810: Add optional controlled `input` and `onInputChange` props to `DoCommandWidget` so callers can set the editor value without going through the header snippet
- 09dc32c: Move the registry lookups (`apiWidgetsForResource`, `widgetForResource`, `availableAPIWidgets`) to a new `/registry` entry point so the package root stays tree-shakeable, and declare `maplibre-gl` and `@viamrobotics/three` as optional peer dependencies.
- f9ffc76: Add motion service move widget

## 0.8.0

### Minor Changes

- bebbe29: Deprecate `hasWidget` for `isKnownResource`
- 97c3e3f: Add `widgetForResource` and `apiWidgetsForResource` lookups and export granular widgets.
- 3d9e3c8: Display units of measurement in arm and motor test cards for clarity

### Patch Changes

- 6e1a1ea: Add warning tooltip to move-to-position arm widget about motion service and frame system
- 9260b41: Fix arm joint position sliders erroring for URDF/XML kinematics files
- c41481b: APP-17127: scope base quick-move WASD keys to capture phase
- ae37ee1: Fix "Is remote?" toggle on the vision service test card so its click target no longer spans the full card width
- eb52cdb: Fix content overflow in motor, gripper, and is-moving test cards by removing fixed-height query content constraints
- eea1966: fix: re-use camera stream when available for pip

## 0.7.0

### Minor Changes

- bb329c0: Render resource API-method headers (GetPosition, MoveToPosition, etc.) as monospace links to the docs API reference. Adds a shared `SectionTitle` component and an `apiDocsHref(api, method)` helper, both exported from the package. `ApiSection`/`MutationSection` take an optional `api` prop (e.g. `"rdk:component:camera"`); the method name is derived from the title and the docs URL is built internally, so callers only pass `api`.

### Patch Changes

- a6a56c6: fix: bump svelte to fix vision test card hang
- 13153b4: Add click highlighting for vision service detection instances.

## 0.6.1

### Patch Changes

- fd9d0cf: Add support for gpano cameras

## 0.6.0

### Minor Changes

- faf0e41: Add an optional `header` snippet prop to `DoCommandWidget`, rendered above the input/output editor row. It receives `{ input, setInput }` so callers can read the current editor input and replace it (useful for "save as favorite" / "apply favorite" flows).

## 0.5.0

### Minor Changes

- 3317d24: feat: allow pasting for moveToPositions and moveToPose widgets"
- 34dedf6: support 360 camera images with special XMP metadata
- 744bd55: feat: display joint limits before executing moveToJointPositions

### Patch Changes

- ea7611d: Fix camera source selection and handle Viam depth mimetype
- 716e21b: fix: make base card quick move section expand to fill space

## 0.4.0

### Minor Changes

- 3f8110c: Add `IsHoldingSomething` widget

### Patch Changes

- 3f8110c: Fix circular imports

## 0.3.1

### Patch Changes

- 75f49be: Fix circular dependency in resource.ts

## 0.3.0

### Minor Changes

- f0b054f: Export `widgetForResource`, `showResourceWidget`, `hasWidget`, `getResourceAPI`, and `clientForResource`.

## 0.2.0

### Minor Changes

- 8ec8a0e: Add `AudioInputWidget` and `AudioOutputWidget` components for audio in/out resources

### Patch Changes

- ebfdd5d: Add copy button to error display and prevent re-rendering unchanged errors during query polling
- 5e64fef: Remove `prime-editor` dependency, use code editor from `prime-core`

## 0.1.11

### Patch Changes

- 05cd71c: Add play button to camera widget to start the feed on demand
- c5e89cd: Update vision service widget to use "Default camera" (empty string) camera name option

## 0.1.10

### Patch Changes

- 9641fbb: Show slow loading indicator for vision service widget
- 0568d73: Add source dropdown to camera widget

## 0.1.9

### Patch Changes

- 2e3da38: Add Claude workflows and auto-bump workflow for `app`
- 4906f00: Fix: incorrect sizing for bounding boxes in vision service card

## 0.1.8

### Patch Changes

- 094a81f: Fix stale joint positions in GetJointPositions by using a stable `index` key in the `#each` block

## 0.1.7

### Patch Changes

- 8eee8e6: Fix joint position key

## 0.1.6

### Patch Changes

- a79f186: [APP-15834] Keep picture-in-picture active across resource switches

## 0.1.5

### Patch Changes

- 36d2ebe: Fix table style exports

## 0.1.4

### Patch Changes

- 965d9fa: Fix live or polling video effect cleanup

## 0.1.3

### Patch Changes

- 59630a3: Set correct peer dependencies

## 0.1.2

### Patch Changes

- 51fb9f6: Switched switch widget to SDK-level optimistic updates
- 51fb9f6: Removed Bounding Box Labeler / Image Annotations
- 51fb9f6: Fixed DoCommand to clear output and error before executing
- 51fb9f6: Fixed vision service detections mutation

## 0.1.1

### Patch Changes

- cdb8479: Fix gantry exports

## 0.1.0

### Minor Changes

- c48b97b: Initial release
