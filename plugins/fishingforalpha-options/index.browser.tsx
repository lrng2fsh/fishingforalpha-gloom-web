import type { GloomPlugin } from "gloomberb/types/plugin";
import { createThetaDataCapability } from "./capability";
import { basePlugin } from "./plugin";

// This fork bundles the pane into its web build, so the browser can call the
// user's configured FishingForAlpha API directly (subject to API CORS rules).
const plugin: GloomPlugin = {
  ...basePlugin,
  setup(context) {
    context.registerCapability(createThetaDataCapability(context));
  },
};

export default plugin;
