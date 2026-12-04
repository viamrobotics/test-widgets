# @viamrobotics/test-widgets

A library of Svelte components for interacting with Viam-powered machines. Each widget provides a test interface for a specific resource type -- arms, bases, cameras, motors, sensors, and more -- allowing users to send commands, view live data, and control hardware directly from the browser.

Also includes reusable building blocks for visualizations, such as maps (MapLibre), SLAM mapping, 3D point clouds (Three.js), etc.

## Entry points

There is a root entry and a `/widgets` entry. Which you reach for depends on whether you name widgets **statically** or resolve them **dynamically** at runtime.

### Static use

Each resource has a namespace on the root, and each widget is a member of it. Wrap the page in one `WidgetsProvider`, then render the widgets you need:

```svelte
<script lang="ts">
	import { Arm, WidgetsProvider } from '@viamrobotics/test-widgets'

	const partID = 'my-part-id'
</script>

<WidgetsProvider>
	<Arm.Jog
		{partID}
		resourceName="arm-1"
	/>
</WidgetsProvider>
```

Mount one `WidgetsProvider` per page. Widgets for the same `partID` and `resourceName` find each other through it, which is how they share a conflict group. A widget with resource state throws without a provider above it. Arm, AudioOutput, Base, Board, Encoder, Gantry, Gripper, Motor, Servo, Slam, and Switch have resource state. A pure read of one RDK method, such as `Servo.GetPosition`, has none. Importing one widget from the root pulls in only that widget.

### Dynamic use

If you resolve widgets at runtime from a resource, import the catalog. A control panel that lists every widget of every resource on a scanned machine is the typical host.

```ts
import {
	commonWidgets,
	resolveResourceWidget,
	resourceWidgets,
	widgetKeyFromLegacyId,
	widgetsForResource,
} from '@viamrobotics/test-widgets/widgets'
```

- **`resourceWidgets`** is every resource's widgets, keyed by API triplet. A resource whose widgets are not single-purpose yet has an empty entry.
- **`widgetsForResource(resource)`** returns the entry for a `ResourceName`, or `undefined` for a resource with no widgets.
- **`commonWidgets`** holds `doCommand` and `getStatus`, the widgets for the methods every resource API shares. They apply to every resource, including generic components and services, pose trackers, data managers, and APIs a module defines, none of which has an entry.
- **`resolveResourceWidget(resource, key)`** returns the widget for a saved key. It checks the resource's own entry, then `commonWidgets`, so `doCommand` and `getStatus` resolve for any resource. It returns `undefined` when neither holds the key.
- **`widgetKeyFromLegacyId(api, id)`** converts an id saved against 0.20.0 to its key. It is deprecated and will be removed in an upcoming release. See [Keys and kinds](#keys-and-kinds).

An entry holds `widgets`, keyed by id. Each widget has a `component`, a `kind`, and a `size`:

```ts
widgetsForResource(armResourceName)?.widgets.jog
// { component: Arm.Jog, kind: 'control', size: { width: { min: 'xs', max: 'xs' }, height: 'md' } }
```

Render a `component` with the `partID` and `resourceName` props every widget takes, inside the same `WidgetsProvider`.

`commonWidgets.widgets.doCommand` also takes `initialInput`, the input text to start from, and `onInputChange`, called with the text on every edit, so a host can save the input with the widget. A resource whose client the UI does not hold, such as an ML model service or an API a module defines, draws a notice that the method is not supported in the UI.

```svelte
<script lang="ts">
	import { commonWidgets } from '@viamrobotics/test-widgets/widgets'

	interface Props {
		partID: string
		savedInput: string | undefined
		onsave: (input: string) => void
	}

	const { partID, savedInput, onsave }: Props = $props()

	const DoCommand = commonWidgets.widgets.doCommand.component
</script>

<DoCommand
	{partID}
	resourceName="generic-1"
	initialInput={savedInput}
	onInputChange={onsave}
/>
```

The catalog is a separate entry because it references every widget. Importing it pulls **all** widgets into your build. Keeping it out of the root is what lets the root stay tree-shakeable.

#### Keys and kinds

A widget's key is its namespace member in camelCase, such as `moveToJointPositions` for `Arm.MoveToJointPositions`. A key is safe to persist as a widget id. The keys list in declared order, which a menu can keep.

If you persisted the 0.20.0 kebab ids, convert each one once with `widgetKeyFromLegacyId(api, id)`. Most ids only change case, such as `move-to-joint-positions` to `moveToJointPositions`, but not all of them. The arm's `quick-move` jogged each joint, which the `joints` control does, and its `manual-mode` is the `manualMode` control. The function also converts `do-command` and `get-status` to the common keys for any triplet. It returns `undefined` for a removed id and for an id 0.20.0 did not have on that triplet.

`widgetKeyFromLegacyId` is deprecated and will be removed in an upcoming release. Convert your saved ids now and store the keys, so nothing depends on it.

```ts
widgetKeyFromLegacyId('rdk:component:arm', 'quick-move') // 'joints'
widgetKeyFromLegacyId('rdk:component:motor', 'set-rpm') // 'setRpm'
```

`kind` says what a widget is. An `api` widget renders one RDK method, and its key is that method's name in camelCase. A `control` widget is bound to no one method, such as `Base.QuickMove`.

### maplibre-gl

`maplibre-gl` is a required peer and by far the heaviest one. The map API on the root, such as `MapLibre`, its controls and markers, the projection functions, and the Three.js hooks, comes from `@viamrobotics/prime-map`, a dependency of this package that takes `maplibre-gl` as its own peer. It reaches your bundle through the `MovementSensor.PositionMap` widget and those map exports. The `/widgets` entry imports every widget, so it always pulls `maplibre-gl` in. From the root, it is tree-shaken out unless you import one of them.

## Embedding

### Stylesheet

The widgets are styled with Tailwind 4 utility classes, so your Tailwind build has to generate them. Import the stylesheets once, in this order:

```css
@import 'tailwindcss';
@import '@viamrobotics/prime-ui/styles.css';
@import '@viamrobotics/prime-controls/styles.css';
@import '@viamrobotics/visualization/styles.css';
@import '@viamrobotics/test-widgets/styles.css';
```

Each prime stylesheet imports `@viamrobotics/tailwind-config` and points Tailwind at its own compiled components. The package stylesheet points Tailwind at the compiled widgets and imports prime-map's stylesheet, so do not import `@viamrobotics/prime-map/styles.css` yourself.

### Peers

Install these in your app. The ranges come from this package's `peerDependencies`:

- `@sentry/svelte` `>=8`
- `@tanstack/svelte-query` `>=6`
- `@threlte/core` `>=8.6.1`
- `@threlte/extras` `>=9.22.3`
- `@viamrobotics/prime-controls` `>=0.7`
- `@viamrobotics/prime-editor` `>=0.2`
- `@viamrobotics/prime-ui` `>=0.7.1`
- `@viamrobotics/sdk` `>=0.79.2`
- `@viamrobotics/svelte-sdk` `>=1.5`
- `@viamrobotics/tailwind-config` `>=1.12.1`
- `@viamrobotics/visualization` `>=4`
- `lodash-es` `>=4`
- `maplibre-gl` `^6`
- `runed` `>=0.28`
- `svelte` `>=5`
- `three` `>=0.185`
- `threlte-uikit` `>=2`

### Providers

Mount these once, above any widget:

- `ViamProvider` from `@viamrobotics/svelte-sdk`, with `dialConfigs` for each part a widget talks to. A widget outside it throws.
- `WidgetsProvider` from `@viamrobotics/test-widgets`, once per page, below `ViamProvider`. A widget with resource state outside it throws. It also runs the page's Picture-in-picture player, and a media widget outside it hides that action.

Each widget takes the `partID` and `resourceName` of the resource it controls.

### Layouts

A widget does one job. To lay out several for one resource, such as a test card or a control interface, follow the recipe for that resource in the [hosted docs](https://viamrobotics.github.io/test-widgets/). The Recipes group in the sidebar has one page per resource.

### Config props

These widgets take optional props that a host fills from the resource's machine config. A given value is enforced or seeds a field. An absent or invalid value leaves the widget as it is without one. A servo angle outside 0 to 360, or a minimum not below the maximum, is invalid. A value the resource API reports is never a prop.

| Prop                    | Widgets                                         | Config key                                                                                          |
| ----------------------- | ----------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `minDegrees`            | `Servo.Move`, `Servo.MoveTo`, `Servo.QuickMove` | `min_angle_deg`. The minimum is 0 without one.                                                      |
| `maxDegrees`            | `Servo.Move`, `Servo.MoveTo`, `Servo.QuickMove` | `max_angle_deg`. The maximum is 180 without one. A given maximum removes the Max field of `MoveTo`. |
| `axisNames`             | `Gantry.QuickMove`                              | multi-axis `subaxes_list`, used when its length matches `GetLengths`                                |
| `defaultSpeedsMmPerSec` | `Gantry.QuickMove`                              | each axis's `gantry_mm_per_sec`. Speed starts at the smallest.                                      |
| `maxRpm`                | `Motor.Move`, `Motor.QuickMove`                 | gpio `max_rpm`                                                                                      |
| `minPowerPct`           | `Motor.QuickMove`                               | gpio `min_power_pct`, a fraction from 0 to 1                                                        |
| `maxPowerPct`           | `Motor.QuickMove`                               | gpio `max_power_pct`, a fraction from 0 to 1                                                        |
| `minimumConfidence`     | `Vision.OverlayFeed`                            | the mlmodel service's `default_minimum_confidence`, from 0 to 1                                     |
| `labelConfidences`      | `Vision.OverlayFeed`                            | the mlmodel service's `label_confidences`, each from 0 to 1                                         |

### Sizes

Every catalog entry carries a `size` of type `WidgetSize`. A host uses it to size, snap, or cap the box it renders a widget in. Each size is the widget's own box, without any header, padding, or border the host draws around it.

```ts
interface WidgetSize {
	width: { min: WidthClass; max: WidthClass | 'fill' }
	height: HeightBand
}
```

**Width.** A width class is named for Tailwind's container sizes. Most widgets switch layout at exactly these widths through `@xs:` and `@2xl:` container classes. `Base.QuickMove` switches at 448 px, and `Arm.ManualMode` at 584 px. `min` is the class floor, and a box narrower than it makes the widget overflow. `max` is the class past which the widget adds only empty space, and `fill` means it takes any width. `WIDTH_CLASS_PX` maps each class to px:

| Class | px  |
| ----- | --- |
| `xs`  | 320 |
| `2xl` | 672 |
| `4xl` | 896 |

**Height.** A height band is the band the widget's height falls in at its class floor. `HEIGHT_BAND_PX` maps each bounded band to its tallest height in px:

| Band | px                                               |
| ---- | ------------------------------------------------ |
| `sm` | 120                                              |
| `md` | 240                                              |
| `lg` | 480                                              |
| `xl` | no bound, scrolls inside the box a host gives it |

`WIDTH_CLASS_PX`, `HEIGHT_BAND_PX`, and the `WidgetSize`, `WidthClass`, and `HeightBand` types are root exports.

### In a pane

A widget renders its body only, so a host can draw the frame. Wrap a pane's header and body in one `Section.Scope`. The widget registers its method, loading state, and errors there, and drops its own heading row. A control that calls no single method, such as `Motor.QuickMove`, registers its title instead. Your header then draws the method or title, the docs link when there is a method, and the error indicator.

```svelte
<script lang="ts">
	import { Panes } from '@viamrobotics/prime-panes'
	import { Motor, Section } from '@viamrobotics/test-widgets'

	const { partID }: { partID: string } = $props()
</script>

{#snippet pane()}
	<Section.Scope>
		<Panes.DragTrigger>
			<header class="flex items-center gap-1">
				<h2>motor-1 › <Section.Method /></h2>
				<Section.Docs />
				<Section.Errors />
				<Panes.MoveTrigger aria-label="Move motor-1 SetPower" />
			</header>
		</Panes.DragTrigger>
		<Panes.PaneBody>
			<Section.Loading />
			<Motor.SetPower
				{partID}
				resourceName="motor-1"
			/>
		</Panes.PaneBody>
	</Section.Scope>
{/snippet}
```

Keep every field in the body. The whole header is the drag handle, and a press on a control there starts a drag after a 250 ms hold. A control with a gesture of its own, such as a scrubbing number field, takes `dragIgnore` from `@viamrobotics/prime-panes`, as in `<input {@attach dragIgnore} />`. A press inside that element never starts a pane drag. The playground's Panes view is a full example, with split, stacked, and floating panes beside a resource sidebar. `@viamrobotics/prime-panes` is the playground's choice, not a dependency of this package.

## Playground

The playground (`pnpm dev`) can be used to develop the test-cards against prod robots with prod modules.

This is useful if you need to validate the sdk against specific behavior of modules or need to replicate a bug from another robot (why replicate locally when you could just develop directly against the robot with the bug?).

The machine picker in the top bar lists your machines. The `?machine=<name>` search param picks which one the playground shows, and the first machine is the default.

The sidebar lists the machine's resources. The Card view shows the selected resource's recipes, the same files under `src/routes/recipes/` that the docs print, so an edit to a recipe shows in both. The Panes view lays the resource's widgets out in split, stacked, and floating panes. `?view=panes` picks the Panes view, and `?resource=<key>` picks the resource.

A `.env.local` in the test-widgets directory is optional. It seeds the list with the following format (no need to create two robots):

```json
VITE_PLAYGROUND_ROBOTS='
{
  "some prod robot": {
    "host": "fleet-rover-01-main.ve4ba7w5qr.viam.cloud",
    "partId": "<PART-ID>",
    "apiKeyId": "<API-KEY-ID>",
    "apiKeyValue": "<API-KEY-VALUE>",
    "signalingAddress": "https://app.viam.com:443"
  },
  "some staging robot name": {
    "host": "fleet-rover-02-main.ytobojb44p.viamstg.cloud",
    "partId": "<PART-ID>",
    "apiKeyId": "<API-KEY-ID>",
    "apiKeyValue": "<API-KEY-VALUE>",
    "signalingAddress": "https://app.viam.dev:443"
  },
  "local-machine (no fqdn)": {
    "host": "localhost:8080",
    "serviceHost": "http://localhost:8080",
    "partId": "local-machine (no fqdn)",
    "signalingAddress": ""
  },
  "local-machine (fqdn)": {
    "host": "something-unique",
    "serviceHost": "http://localhost:8080",
    "partId": "local-machine (fqdn)",
    "signalingAddress": ""
  }
}
'
```

You can also add machines with Add machine in the machine picker. Paste the code sample from a machine's CONNECT tab, one machine config with a `name`, or a whole `VITE_PLAYGROUND_ROBOTS` value, or fill in the fields by hand. Machines added this way are kept in your browser's localStorage, and you can remove them from the picker. Machines from `.env.local` cannot be removed there.

### Hosted playground and docs

Every push to `main` deploys the docs site to `https://viamrobotics.github.io/test-widgets/` and the playground to `https://viamrobotics.github.io/test-widgets/playground/`. The docs live in `docs/`, a separate Astro Starlight project. Run them with `pnpm docs:dev`, which serves the docs without the playground, so `/playground/` does not resolve there. Build them with the playground included using `pnpm docs:build`. Both read `DOCS_BASE`, the docs base path, which defaults to `/test-widgets/` and must end in a slash. The build serves the playground at `DOCS_BASE` plus `playground`.

### PR previews

Each pull request from a branch in this repo deploys the playground to `https://viamrobotics.github.io/test-widgets/pr-preview/pr-<N>/`, and a bot comment links it. The preview has no machines built in, so add one with Add machine. Closing the pull request removes the preview. Pull requests from forks and Dependabot get no preview.

On GitHub Pages, every `viamrobotics` site shares the `viamrobotics.github.io` origin. Those sites can read the keys stored in localStorage. Use keys for test machines only.
