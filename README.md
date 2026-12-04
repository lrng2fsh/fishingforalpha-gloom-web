# FishingForAlpha Web

FishingForAlpha Web is a browser-first trading and research workspace based on the open-source [Gloom](https://github.com/gloom-sh/gloomberb) application. It keeps Gloom's pane layout, keyboard-driven navigation, and market research tools, with a bundled FishingForAlpha ThetaData options-chain pane.

## Local development

This checkout is a standalone fork. It requires [Bun](https://bun.sh/) and Git for Windows.

```powershell
bun install
bun run web:build
bun x --bun wrangler dev
```

Open the local address printed by Wrangler. The app's **FFA** command opens the bundled options chain. Each options pane can switch between **ThetaData** and **Gloom** data sources. For live chain data, start the FishingForAlpha backend and ThetaData service, then set the pane's **Backend API base URL** if it is not `http://127.0.0.1:8000/api`.

When developing with Wrangler on its default `localhost:8787` address, the backend must allow that origin in its CORS settings. A browser hosted on a public domain also needs a public HTTPS API endpoint configured with matching CORS rules; browsers cannot reach a user's private localhost service from a remote site.

## Upstream and license

This project is a fork of [gloom-sh/gloomberb](https://github.com/gloom-sh/gloomberb). The upstream application is MIT licensed; the original [LICENSE](LICENSE) and copyright notice are preserved. This fork's custom web branding and FishingForAlpha plugin are maintained separately from upstream.

The initial source boundary is documented in [provider adapters](docs/provider-adapters.md).

To compare or sync upstream changes:

```powershell
git fetch upstream
```
