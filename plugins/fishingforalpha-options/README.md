# FishingForAlpha Options Pane

This pane is bundled into FishingForAlpha Web at build time. It follows the selected ticker and reads the option-chain snapshot from the existing FishingForAlpha backend.

The browser requests the configured API URL directly, so the backend must allow the web app's origin through CORS. A locally served web app can reach the local API; a browser page hosted on a public domain needs a public HTTPS API endpoint.
