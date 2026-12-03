import type { GloomPlugin, PaneDef, PaneTemplateContext, PaneTemplateCreateOptions, PaneTemplateDef } from "gloomberb/types/plugin";
import { OptionsPane } from "./pane";
import { OPTIONS_PANE_ID, OPTIONS_PLUGIN_ID } from "./types";

export const optionsPane = {
  id: OPTIONS_PANE_ID,
  name: "FishingForAlpha Options",
  icon: "F",
  component: OptionsPane,
  defaultPosition: "right",
  defaultMode: "floating",
  defaultFloatingSize: { width: 118, height: 38 },
  tickerFollower: true,
  tableExport: true,
} satisfies PaneDef;

function createOptionsInstance(context: PaneTemplateContext, options?: PaneTemplateCreateOptions) {
  const symbol = String(options?.symbol || context.activeTicker || "").trim().toUpperCase();
  return {
    title: symbol ? `${symbol} Options` : "Options Chain",
    ...(symbol ? { binding: { kind: "fixed" as const, symbol } } : {}),
  };
}

export const optionsTemplate: PaneTemplateDef = {
  id: "fishingforalpha-options-pane",
  paneId: OPTIONS_PANE_ID,
  label: "FishingForAlpha Options",
  description: "View a ThetaData options chain for the selected underlying.",
  keywords: ["options", "chain", "thetadata", "fishingforalpha", "calls", "puts"],
  shortcut: { prefix: "FFA", argPlaceholder: "ticker", argKind: "ticker" },
  createInstance: createOptionsInstance,
};

export const basePlugin: Omit<GloomPlugin, "setup"> = {
  id: OPTIONS_PLUGIN_ID,
  name: "FishingForAlpha Options",
  version: "0.1.0",
  description: "A Gloom workspace option-chain pane backed by the FishingForAlpha ThetaData API.",
  toggleable: true,
  targets: ["cli", "tui", "desktop", "web"],
  configSchema: [
    {
      key: "backendUrl",
      label: "Backend API base URL",
      type: "text",
      description: "Base URL of the local FishingForAlpha API, including /api.",
      placeholder: "http://127.0.0.1:8000/api",
      defaultValue: "http://127.0.0.1:8000/api",
      required: false,
    },
  ],
  panes: [optionsPane],
  paneTemplates: [optionsTemplate],
};
