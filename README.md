# @viamrobotics/test-widgets

A library of Svelte components for interacting with Viam-powered machines. Each widget is a test interface for one method or control of a resource, such as an arm, base, camera, motor, or sensor. Users send commands, view live data, and control hardware from the browser.

## Documentation

Read the docs at <https://viamrobotics.github.io/test-widgets/>.

## Getting started

```bash
pnpm add @viamrobotics/test-widgets
```

See [Installation](https://viamrobotics.github.io/test-widgets/getting-started/#installation) for the stylesheet, peers, and providers. To upgrade from 0.20.0, read the [migration guide](https://viamrobotics.github.io/test-widgets/migrating/).

## Playground

The playground (`pnpm dev`) develops the test cards against prod robots with prod modules.

It helps when you need to validate the SDK against specific module behavior or replicate a bug from another robot. Developing directly against the robot with the bug beats replicating it locally.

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

## Development

```bash
pnpm dev          # start dev server
pnpm build        # vite build + svelte-package
pnpm check        # svelte-check --fail-on-warnings
pnpm lint         # eslint (check only)
pnpm format       # prettier --check
pnpm lint:fix     # eslint --fix
pnpm format:fix   # prettier --write
pnpm test         # vitest --run (browser mode)
pnpm test:e2e     # Playwright (configured, no specs yet)
```
