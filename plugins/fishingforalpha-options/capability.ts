import type { CapabilitySchema, PluginCapability } from "gloomberb/capabilities";
import type { GloomPluginContext } from "gloomberb/types/plugin";
import { normalizeChainSnapshot, parseChainRequest } from "./client";
import { OPTIONS_CAPABILITY_ID } from "./types";
import type { ChainRequest, ChainSnapshot } from "./types";

const chainRequestSchema: CapabilitySchema<ChainRequest> = { parse: parseChainRequest };

export function createThetaDataCapability(pluginContext: GloomPluginContext): PluginCapability {
  return {
    id: OPTIONS_CAPABILITY_ID,
    kind: "plugin-service",
    name: "FishingForAlpha ThetaData",
    operations: {
      chain: {
        kind: "query",
        rendererSafe: true,
        input: chainRequestSchema,
        handler: async (input: ChainRequest, context): Promise<ChainSnapshot> => {
          const configuredUrl = pluginContext.configState.get<string>("backendUrl");
          const baseUrl = (configuredUrl || "http://127.0.0.1:8000/api").trim().replace(/\/+$/, "");
          const url = new URL(`${baseUrl}/chains`);
          url.searchParams.set("symbol", input.symbol);
          url.searchParams.set("snapshot_only", "true");

          const response = await fetch(url, { signal: context.signal });
          const payload = await response.json().catch(() => ({}));
          if (!response.ok) {
            const detail = payload && typeof payload === "object" && "detail" in payload
              ? String((payload as { detail: unknown }).detail)
              : `HTTP ${response.status}`;
            throw new Error(detail || `Options service returned HTTP ${response.status}.`);
          }
          return normalizeChainSnapshot(payload, input.symbol);
        },
      },
    },
  };
}
