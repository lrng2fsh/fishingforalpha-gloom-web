export const OPTIONS_PLUGIN_ID = "fishingforalpha-options";
export const OPTIONS_PANE_ID = "fishingforalpha-options";
export const OPTIONS_CAPABILITY_ID = "fishingforalpha.options";

export interface ChainRequest {
  symbol: string;
}

export interface OptionQuote {
  expiry: string;
  dte: number;
  type: string;
  strike: number;
  bid: number | null;
  ask: number | null;
  volume: number | null;
  openInterest: number | null;
  iv: number | null;
  delta: number | null;
  gamma: number | null;
  theta: number | null;
  vega: number | null;
}

export interface ChainSnapshot {
  symbol: string;
  spot: number;
  timestamp: string;
  sourceLabel?: string;
  available_expirations: string[];
  options_chain: OptionQuote[];
}

export interface StrikeRow {
  strike: number;
  call?: OptionQuote;
  put?: OptionQuote;
}
