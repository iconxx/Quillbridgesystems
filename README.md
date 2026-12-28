# Nolune relay configuration

A tiny remote-configuration system for loading the Nolune application. It has
two parts:

- **`relay.json`** — the configuration. It lists one or more environments, each
  with a name, description and URL. This is the file you edit.
- **`loader.js`** — the code. It fetches `relay.json`, reads the selected
  environment's URL, validates it, and loads that application into an
  `<iframe>`. It contains no application URLs of its own.

The two are independent: change the URL in `relay.json`, publish, and every
page that includes `loader.js` picks up the new value. You never edit
`loader.js` to change where Nolune lives.

## How it works

1. `loader.js` fetches `relay.json` (treated as data — it is JSON-parsed, never
   executed).
2. It chooses an environment: the `?env=` query parameter if present, otherwise
   the `active` field, otherwise `production`.
3. It validates the environment's `url` (must be `https`, or `http` only for
   `localhost`).
4. It shows a loading state, loads the URL in an `<iframe>`, and reveals it once
   it loads. On any failure it shows an error with a **Try again** button. It
   never falls back to a different URL on its own.

## Configuring resources

Edit `relay.json`:

```json
{
  "active": "production",
  "environments": {
    "production": {
      "name": "Nolune",
      "description": "Live Nolune application.",
      "url": "https://lacyprien.xyz/"
    },
    "staging": {
      "name": "Nolune (staging)",
      "description": "Pre-release build for testing.",
      "url": "https://staging.example.com/"
    }
  }
}
```

- **Change the live URL:** edit `environments.production.url`.
- **Add an environment:** add another key under `environments`, then load the
  page with `?env=<key>` to use it.
- **Switch the default:** change `active`.

## Publishing updates

1. Commit the edited `relay.json` and push to the repository's `main` branch.
2. The repository must be **public** — jsDelivr and the other CDNs do not serve
   private repositories.
3. jsDelivr caches `@main` for up to a week. To make a change appear
   immediately, either purge the file once at
   `https://purge.jsdelivr.net/gh/iconxx/Quillbridgesystems@main/relay.json`,
   or pin a version tag (e.g. `@v2`) in your `data-relay` URL and bump it.

## Integrating with Nolune

Put this where you want Nolune to appear (for example, inside the in-page view
of your landing page):

```html
<div id="nolune-app"></div>
<script
  src="https://cdn.jsdelivr.net/gh/iconxx/Quillbridgesystems@main/loader.js"
  data-relay="https://cdn.jsdelivr.net/gh/iconxx/Quillbridgesystems@main/relay.json"
  data-mount="nolune-app"></script>
```

Attributes on the `<script>` tag:

- `data-relay` — where the configuration lives (defaults to the URL above).
- `data-mount` — the id of the element to load into (defaults to `nolune-app`).

### Note on embedding

The loader puts Nolune in an `<iframe>`. Nolune's main browser shell embeds
fine, but its game and emulator pages send `frame-ancestors 'self'`, so those
will not display inside another page — they need to open in a tab of their own.
That is a server-side policy on the Nolune host, not something the loader
controls.
