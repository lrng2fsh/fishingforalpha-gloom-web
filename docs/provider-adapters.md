# Provider adapters

Provider-specific responses stay behind small interfaces. The bundled options pane consumes `OptionsChainProvider` from `plugins/fishingforalpha-options/providers.ts`; it does not know how either backend represents a chain.

- `createGloomProvider` adapts Gloom's normalized `AssetDataProvider` methods into the pane's chain snapshot.
- `createThetaDataProvider` adapts the FishingForAlpha capability response into the same snapshot.
- The selected adapter is stored in pane state, so each options pane can switch source without changing the ticker, workspace layout, or other panes.

This is the first provider boundary. To add another options source, implement `OptionsChainProvider` and select it in the pane. Broader services such as quotes, historical prices, news, login, and workspace sync should get their own adapter boundaries rather than being folded into an options-specific interface.
