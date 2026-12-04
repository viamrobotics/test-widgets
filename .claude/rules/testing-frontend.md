---
paths:
  - 'src/**/*.spec.ts'
  # The single browser-mode project documented below is configured here.
  - 'vite.config.ts'
---

# Frontend Testing: Repo Specifics

Generic testing practice (whether a test is worth writing, placement, structure, naming, what to mock in principle) lives in the kit rules `testing.md`, `testing-typescript.md`, `testing-svelte.md`, and `testing-3d.md`. This rule records only what is particular to this repo.

## One browser-mode project, deliberately

`vite.config.ts` defines a single Vitest project, `client`, that runs every `src/**/*.spec.ts` in headless Chromium through `@vitest/browser-playwright`. There is no jsdom and no client/ssr/server split. This deviates from the three-project recommendation in `testing-svelte.md` on purpose, so do not "fix" it. `ResizeObserver`, `canvas`, WebGL, and the rest of the DOM API are available in any spec with no opt-in.

A cold run can fail while Vite optimizes dependencies. Re-run once before investigating.

## Suffixes carry no runtime meaning

`*.spec.ts` and `*.svelte.spec.ts` both run in the browser. Use `.svelte.spec.ts` when the subject is a `.svelte` component or a `.svelte.ts` rune module, and plain `.spec.ts` otherwise. There are no `*.test.ts` files. Do not introduce that suffix.

## Config already handles teardown

`vite.config.ts` sets `mockReset`, `restoreMocks`, and `unstubGlobals`, so `vi.clearAllMocks()` in a `beforeEach` is redundant. `expect.requireAssertions` is on, so a test with no assertion fails. DOM cleanup between tests comes from the `svelteTesting()` plugin. jest-dom matchers such as `toBeInTheDocument` come from `@vitest/browser`, not from a setup file.

The same holds for `mockClear()`, `mockReset()` and `vi.restoreAllMocks()` in a `beforeEach` or `afterEach`. `localStorage` is not reset by the config and still needs its own clear.

## What to mock here

Where a spec needs SDK data, mock the SDK boundary rather than the widget: `vi.mock('@viamrobotics/svelte-sdk')` or `vi.mock('@viamrobotics/sdk')`, then `vi.mocked(createResourceQuery).mockReturnValue(...)` per test. Threlte scenes are tested with `render` and `cleanup` from `@threlte/test`, asserting on the returned `scene` and `camera` rather than on pixels (see `src/lib/components/widgets/Vision/__tests__/Scene.spec.ts`).

Mock `@viamrobotics/svelte-sdk` through one shared, typed fake in `__tests__/__fixtures__/` that honors `enabled` and `refetchInterval` and has its own spec. Read what a widget asked for through the fake, never `createResourceQuery.mock.calls.at(-1)?.[2]` and a `typeof options !== 'function'` guard. Until the fake exists, a read of the options a widget hands `createResourceQuery` is a boundary assertion.

## Shared components

`HeldBack`, `RefetchController`, `ApiSection`, `ReadoutRow` and `SupportRow` are tested in their own specs. A widget spec pins only its own decisions: the reason it holds a button back and when (`toBeDisabled()`, the reason as the accessible description, and `not.toHaveAttribute('disabled')` on its own button), one case that its query follows the poll control, and one error-indicator case whose accessible name carries the method. A static heading case goes once that case exists.

## Casts and readouts

No `as` cast, `as never`, or `!` in a spec. Type a mocked return through the shared fake, or narrow with a throw guard.

Find a readout through the `group` role `ReadoutRow` names by its label, never by `getByText(value)` or `parentElement.textContent`, so a value in the wrong row fails.

## Layout

Specs colocate under `__tests__/` beside the subject. Shared host components go in `__tests__/__fixtures__/`, for example `HeldBackHost.svelte`, which renders a `HeldBack` button with the reason the spec passes in. The `__screenshots__/` directories are leftovers from removed screenshot assertions, not a convention. Do not add new ones.

## Pane and layout cases

Never assert the pane's own width. `InPane.svelte` sets it inline, so the case cannot fail. Render a widget in a pane through one shared helper beside `InPane.svelte` that returns the pane and the widget root. A layout case renders the widest content the widget shows in that state, then measures the root.

A layout read waits for a signal the layout produces: `document.fonts.ready`, then the element the layout decision draws, or `expect.poll` over the measurement itself. A count of animation frames is a fixed wait.

A pixel literal in a layout assertion names its source in the `expect` message: a requirement (the 24 px target size), a pane class floor, or a constant imported from the unit. Never a utility's value copied by hand (`size-6`, `w-60`, `p-2`).

## Async subsystems

A case that reads from a subsystem that boots asynchronously awaits that subsystem's own readiness signal before it reads. The visualizer scene, a WebGL canvas, an audio worklet, and a media stream are such subsystems. The layout rule above is one instance of this one.

Never start a default-deadline `findBy*`, `expect.poll`, or `vi.waitFor` at `render` and let it cover the boot. Its 1 s deadline then includes the boot, which a loaded runner can spend alone. A longer `timeout` is a fixed wait, the same as a frame count, and never fixes the flake.

The existing signals:

- Visualizer scene: `sceneCreated`, `cloudSpawned`, `cloudRewritten`, and `captureEncoded` in `src/lib/components/widgets/PCD/__tests__/PCDWidget.svelte.spec.ts`.
- Fake microphone: `createOscillatorMicrophones` in `src/lib/components/widgets/AudioOutput/__tests__/__fixtures__/create-oscillator-microphones.ts` returns a stream only after its context runs and has rendered one quantum. `listenForHeardQuanta` in `listen-for-heard-quanta.ts` beside it resolves on the real `AudioWorkletNode` port, so the worklet path stays under test.

A new subsystem with no signal gets one in its fixture before its first case.

## Tooltips

Open a prime-ui `Tooltip` with `fireEvent.focusIn` on the control and close it with `fireEvent.focusOut`. Assert the description or the open content, never the portal leaving the DOM, which waits one animation frame.

## Playwright

`playwright.config.ts` matches `**/*.e2e.{ts,js}` and no such file exists. E2E is configured but unused. Do not add an e2e test because a kit rule or the Playwright MCP server suggests one. Browser-mode unit specs cover what e2e would here.

## Reading results

`Tests N passed` alone is not a green run. A spec that fails to import reports zero failures, so read the `Test Files` line too and check the count against what you expected to collect.
