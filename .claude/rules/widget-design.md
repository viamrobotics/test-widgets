---
paths:
  - 'src/lib/components/**/*.svelte'
---

# Widget Design

The layout and behavior every widget shares. Each line is a check on markup, with its reason. Tokens,
components, and button fills are in `frontend-aesthetics.md`. A design drawing that disagrees with this
file loses, because each of these was settled after the drawings. Change this file in the PR that
changes the behavior.

The aim behind most of these is one thing: **nothing moves**. A value, a message, or a loading cue
arrives without pushing the content around it.

## Heading

- The title is `font-mono`, for API methods and controls alike. Two fonts look odd when widgets sit side by side.
- A control's title is its plain name, such as "Quick move", with no method name and no docs link. The docs button marks an API widget.
- The error indicator comes right after the title. Icons beside it are 24 px `icon-button`s.
- `ApiSection` and `ControlSection` draw all of this. Do not build a heading by hand.

## Messages and errors

- An error from a call shows in the heading's indicator, never in the body.
- An invalid or drifted field shows its message through `FieldMessage`, never in a line under the field. Pass the same `state` to the field.
- A format note goes in the info icon by the label, through the field's `hint`.
- An untouched form shows no message. The held-back button gives the reason, through `HeldBack`.
- Invalid JSON turns the editor's border red. A press sends nothing and puts the parse error in the indicator. A hidden copy describes the editor to a screen reader.
- A line in the body may say that this machine does not support the widget. It never changes while the widget is open, and it explains a widget that looks broken.

## Status of an action

- A failed action says so: "<Action> failed", in a `StatusLine`. It never clears silently.
- A failed Stop is the exception. `StopRow` floats "Stop failed" under the button, because Stop sits in narrow cells where text in the row would move it. It stays until the next press, Escape, or a press elsewhere, and the heading keeps the error.
- The status line sits on its button's row. A row of its own is blank most of the time. Only a widget whose buttons fill the row keeps one for the status.
- Under input fields, the button is at the right and the status at its left. With no input fields, the button is at the left and the status at its right, unless a readout takes the left, as in `Gantry.Home`.
- With no input fields, `progress-dots` in the button show the call running, and the status line speaks only on failure. What the machine did is a reading's to say. The line gives a success only when nothing else can: `Button.Push` has no reading, and `StateMachine.SendEvent` shows what its reply says.
- Dots are silent to a screen reader. Pass the steps the line does not draw to `StatusLine` with `isSpokenOnly`, so each one is still announced.
- A widget that reads a shared query hides its own failure while the query fetches, since another widget can start the fetch.
- The message fits whole beside the button in a 320 px pane. Shorten one that does not. Never let it truncate.
- A status that says "failed" is red, whether the call failed or the press was refused for bad input. Progress and success stay gray. Set `isFailure` from the state that chose the text, never from its words.
- A button that shows its call running draws `progress-dots` in place of its icon, or before its label when it has none. It sets no `aria-busy`.

## Loading and empty

- Every row is drawn from the start and reads "-" until its value arrives. An empty reply reads "-" too.
- A list whose rows come with the reply starts as one "-" row.
- The loading bar is `Section.Body`'s, pinned under the heading and out of flow. Never put a `Progress` in the flow.
- A media box is drawn at its full size before the first frame. The buttons that need a frame are held back until there is one.

## Spacing

- 8 px (`gap-2`) under the heading, between the rows of a body, and between separate things: fields, groups, buttons.
- 4 px (`gap-1`) between the parts of one thing: the axes of a vector, the rows of a readout list.
- A widget never pads or centers itself. The host does that.

## Fields and readouts

- A label sits at the left of its value, 8 px away. Stacked rows share one label column through `field-grid`.
- A label lines up with the first line of a value that wraps.
- A vector has one group label above it, and each axis's own label inside its box. The unit goes in the group label in parentheses, as in "Position (mm)".
- Axis readouts sit three to a row where they fit. Theta joins the orientation row where "-179.99" fits.
- Pose fields stack one to a row until every field fits beside its reset button.
- A reset button joined to a number field shows the live value it goes back to. In a stack of fields, pass the longest live value as each one's `longestText`, so the buttons line up.
- A capability reads "Supported" or "Not supported", never "Yes" or "No", through `SupportRow`.
- A gray dot means off or idle. A red dot means a fault.
- Values stay whole. Check the longest one at 320 px.

## Buttons

- Every inline button is `button-compact`, as tall as a field. `button-xs` is not used.
- An action under input fields sits at the right, and its right edge meets the fields' right edge. With no input fields to line up with, it sits at the left. A `StopRow` button also stays pressable while it sends. A layout keeps Stop at the top right, in a row or a side rail. Two or more readings beside it share a wrapper of their own, so they wrap and Stop does not.
- A Stop that stops the machine is `StopButton`, in capitals. It is the only button in capitals. A Stop that ends a stream, a capture, or a reply is `button-danger button-outline button-compact`, in sentence case.
- The words for a press-and-hold button come before it and say what holding does, as in "Hold to move".
- An action that cannot work yet stays drawn, held back, with what is missing in its tooltip. Hiding it leaves people looking for it. A copy button is the exception, and shows once there is something to copy.
- A refresh button in a body carries the word "Refresh". In a heading or a polling row it is an icon with a tooltip. One refresh button reads everything the widget read once, so no Retry sits beside it.
- Copy JSON is an icon button with a tooltip, once per widget. The copy button that `CodeSnippet` draws is its own.
- A moving jog step keeps its readout box and changes only its color, so the number stays in place. `JogReadout` does this.
