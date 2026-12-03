import type { DataProvider } from "gloomberb/types/data-provider";
import type { ChainSnapshot, OptionQuote } from "./types";

export type OptionsProviderId = "thetadata" | "gloom";

/** The pane depends on this contract, not on a particular market-data backend. */
export interface OptionsChainProvider {
  readonly id: OptionsProviderId;
  readonly label: string;
  load(symbol: string, signal?: AbortSignal): Promise<ChainSnapshot>;
}

export type ThetaDataChainRequest = (symbol: string, signal?: AbortSignal) => Promise<ChainSnapshot>;

export function createThetaDataProvider(request: ThetaDataChainRequest): OptionsChainProvider {
  return {
    id: "thetadata",
    label: "ThetaData",
    async load(symbol, signal) {
      const snapshot = await request(symbol, signal);
      return { ...snapshot, sourceLabel: "ThetaData" };
    },
  };
}

/** Adapts Gloom's normalized asset-data API to the options pane's shared shape. */
export function createGloomProvider(data: Pick<DataProvider, "getOptionsChain" | "getQuote"> | null): OptionsChainProvider {
  return {
    id: "gloom",
    label: "Gloom",
    async load(symbol, signal) {
      if (!data?.getOptionsChain) throw new Error("Gloom options data is not available.");
      const context = { signal, cacheMode: "refresh" as const };
      const [chain, quote] = await Promise.all([
        data.getOptionsChain(symbol, undefined, undefined, context),
        data.getQuote(symbol, undefined, context),
      ]);
      const quoteRows = [...chain.calls.map((contract) => ({ contract, type: "C" })), ...chain.puts.map((contract) => ({ contract, type: "P" }))];
      const options_chain: OptionQuote[] = quoteRows.map(({ contract, type }) => {
        const expiry = new Date(contract.expiration * 1000).toISOString().slice(0, 10);
        const secondsToExpiry = contract.expiration - Date.now() / 1000;
        return {
          expiry,
          dte: Math.max(0, Math.floor(secondsToExpiry / 86_400)),
          type,
          strike: contract.strike,
          bid: Number.isFinite(contract.bid) ? contract.bid : null,
          ask: Number.isFinite(contract.ask) ? contract.ask : null,
          volume: Number.isFinite(contract.volume) ? contract.volume! : null,
          openInterest: Number.isFinite(contract.openInterest) ? contract.openInterest! : null,
          iv: Number.isFinite(contract.impliedVolatility) ? contract.impliedVolatility : null,
          delta: contract.mark?.delta ?? null,
          gamma: contract.mark?.gamma ?? null,
          theta: contract.mark?.theta ?? null,
          vega: contract.mark?.vega ?? null,
        };
      });
      const available_expirations = [...new Set(chain.expirationDates.map((timestamp) => new Date(timestamp * 1000).toISOString().slice(0, 10)))].sort();
      return {
        symbol: chain.underlyingSymbol || symbol,
        spot: Number.isFinite(quote.price) ? quote.price : 0,
        timestamp: chain.asOf || new Date().toISOString(),
        sourceLabel: "Gloom",
        available_expirations,
        options_chain,
      };
    },
  };
}
