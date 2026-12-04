---
paths:
  - '**/*.svelte'
  - '**/*.css'
---

# Frontend Aesthetics

Every widget change should look intentional and match the rest of the Viam product. The failure mode to avoid is "AI slop": hardcoded hex instead of tokens, inconsistent spacing and density, re-inventing components the Viam libraries already ship, missing interaction states, and weak hierarchy. Do not add new fonts, color schemes, gradients, or "creative" layouts.

**Source of truth: https://design.viam.com**, implemented as `@viamrobotics/tailwind-config` (tokens and utilities) and `@viamrobotics/prime-controls` and `@viamrobotics/prime-ui` (components). `viam-context.md` covers how and when to fetch design.viam.com. Generic token, scale, and contrast mechanics live in the kit's `design.md`, and `node .claude/scripts/design.mjs` answers value questions from this repo's Tailwind theme. Svelte conventions live in `svelte.md` and accessibility in `accessibility-svelte.md`. Do not duplicate them here.

## Components first

Prefer library components over hand-rolled ones. Reach for `@viamrobotics/prime-controls` first: `NumberField`, `Point`, `Slider`, `Select`, `ToggleButtons`, `TextField`, `FileField`, `Folder`, `Panel`, `Tabs`, `Hint`. Use `@viamrobotics/prime-ui` only where prime-controls has no match: `Icon`, `Tooltip`, `Checkbox`, `Label`, `Field`, `Banner`, `Breadcrumbs`, `Progress`, `StatusDot`, `Dialog`. Native elements take the `@viamrobotics/tailwind-config` utilities `button`, `button-*`, `icon-button`, `badge`, `badge-*`, `readout`, `status-dot`, and `input`. Before building a control, check design.viam.com. If a library has it, use it and extend the library rather than replacing it.

- Numeric fields and sliders use the prime-controls `NumberField` and `Slider`. Do not restyle them ad hoc.
- The checkbox is the only boolean control.
- Icons: prime-ui `Icon` with an `@mdi/js` path. Decorative icons get `aria-hidden="true"`.

## Color and tokens

Use the semantic Tailwind tokens from `@viamrobotics/tailwind-config`, which the prime-ui and prime-controls stylesheets import. Never hardcode hex for UI chrome.

- Text: `text-heading`, `text-default`, `text-subtle-1`, `text-subtle-2`, `text-disabled`, `text-link`.
- Surfaces: `bg-extralight`, `bg-light`, `bg-medium`, `bg-dark`. Hover fills `ghost-light` and `ghost-medium`.
- Borders: `border-light`, `border-medium`, `border-dark`.
- Status: `danger`, `warning`, `success`, `info`, each with `-dark`, `-medium`, `-light`. Use for meaning, not decoration.

WebGL and canvas drawing (shaders, Three.js materials, `<canvas>` fills, MapLibre markers and layers) cannot take a class. Read the token there with `themeColor('--color-<name>')`, imported from `@viamrobotics/tailwind-config/theme-color`, with the whole variable name written as a literal, because Tailwind emits a theme variable only when a scanned source names it in full. A literal hex is legitimate only where no tailwind-config token has that value.

Tailwind v4's default border color is `currentcolor`, and `src/app.css` carries no compatibility block for the v3 gray. Every element that draws a border or a `divide-*` rule sets an explicit color class such as `border-light`.

## Typography

Fonts are loaded by the demo app only: `src/routes/+layout.svelte` imports `@viamrobotics/tailwind-config/fonts`. Library consumers supply their own, so a component must not assume a family is loaded. Apply the role classes and let the host decide: `font-space-grotesk` for display, `font-public-sans` for body and UI, `font-roboto-mono` for numeric and data (poses, readings, IDs). Build hierarchy with weight, size, and color tokens, not invented type scales.

## Spacing, layout, density

Use Tailwind's spacing scale consistently. Match the density of neighboring widgets. This is a dense tooling UI, not a marketing page. Reuse the existing layout idioms in `src/lib/components/` (`api-section`, the `section/` parts, `readings-list`) rather than inventing a new layout per widget.

## Component states and interaction

A control is not done until every state is handled. Missing states is the most common slop tell.

- hover, focus-visible, active, and disabled on every interactive element.
- loading and empty states for any async or list view (a placeholder, not a blank box). Async loading and errors belong to the section: pass queries to `ApiSection` as `queries` (and mutations as `mutations`), or to a `Section` control's `useSectionErrors` call with `Section.Body` taking `isLoading`. Children guard only what they read, e.g. `{#if query.data}`.
- Prefer `aria-disabled` over `disabled` when the element must stay focusable.
- Lean on library components for correct states instead of re-deriving them.

### Button variants

The fill tells a user whether a button does something to the machine.

- A button that runs a query or a mutation takes `button-dark`. Execute, Get, Move, and Retry are examples.
- A press-and-hold or on/off button takes plain `button` at rest, even though it calls the machine. Jog steppers, hold-to-move arrows, Hold to talk, Listen, and Keyboard control are examples. One that shows its held or on state adds `button-dark` only while held or on. A dense row of dark steppers reads heavier than the controls around it.
- A button that only changes the form takes plain `button`. Setting fields, adding or removing a draft row, Cancel, copy, paste, and a download of data already loaded are examples.
- A stop or a confirmed destructive action keeps `button-danger`.
- `icon-button` keeps its own fill. Header controls such as Refresh and Pause stay `icon-button`.

## Motion

Restrained and purposeful. CSS-only transitions on hover, focus, and expand. Respect `prefers-reduced-motion`.

## Self-check before finishing any UI change

- [ ] Used a library component where one exists.
- [ ] Semantic tokens only. No hardcoded hex for chrome.
- [ ] Correct font role class. No assumption that a font is loaded.
- [ ] Spacing and density consistent with neighboring widgets.
- [ ] hover, focus-visible, active, and disabled handled. loading and empty for async views.
- [ ] Matches design.viam.com and looks intentional, not generic.
