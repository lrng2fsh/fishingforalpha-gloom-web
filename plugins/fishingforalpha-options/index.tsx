import type { GloomPlugin } from "gloomberb/types/plugin";
import { createThetaDataCapability } from "./capability";
import { basePlugin } from "./plugin";

const plugin: GloomPlugin = {
  ...basePlugin,
  setup(context) {
    context.registerCapability(createThetaDataCapability(context));
  },
};

export default plugin;
