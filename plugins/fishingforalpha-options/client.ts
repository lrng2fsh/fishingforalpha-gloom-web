import type { ChainRequest, ChainSnapshot, OptionQuote, StrikeRow } from "./types";

export function parseChainRequest(value: unknown): ChainRequest {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("A ticker symbol is required.");
  }
  const symbol = String((value as Record<string, unknown>).symbol ?? "").trim().toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9._:-]{0,19}$/.test(symbol)) {
    throw new Error("Enter a valid ticker symbol.");
  }
  return { symbol };
}

export function normalizeChainSnapshot(value: unknown, requestedSymbol: string): ChainSnapshot {
  if (!value || typeof value !== "object") throw new Error("The options service returned an invalid response.");
  const payload = value as Partial<ChainSnapshot>;
  if (!Array.isArray(payload.options_chain) || !Array.isArray(payload.available_expirations)) {
    throw new Error("The ThetaData response is missing option-chain fields.");
  }

  const quotes = payload.options_chain.filter((quote): quote is OptionQuote =>
    Boolean(quote)
      && Number.isFinite(Number(quote.strike))
      && typeof quote.expiry === "string"
      && typeof quote.type === "string",
  );

  return {
    symbol: String(payload.symbol || requestedSymbol).toUpperCase(),
    spot: Number.isFinite(Number(payload.spot)) ? Number(payload.spot) : 0,
    timestamp: String(payload.timestamp || ""),
    available_expirations: payload.available_expirations.filter((expiry): expiry is string => typeof expiry === "string"),
    options_chain: quotes,
  };
}

export function rowsForExpiration(snapshot: ChainSnapshot | null, expiry: string): StrikeRow[] {
  if (!snapshot) return [];
  const byStrike = new Map<number, StrikeRow>();
  for (const quote of snapshot.options_chain) {
    if (quote.expiry !== expiry) continue;
    const strike = Number(quote.strike);
    if (!Number.isFinite(strike)) continue;
    const row = byStrike.get(strike) ?? { strike };
    if (quote.type.toUpperCase().startsWith("C")) row.call = quote;
    if (quote.type.toUpperCase().startsWith("P")) row.put = quote;
    byStrike.set(strike, row);
  }
  return [...byStrike.values()].sort((a, b) => a.strike - b.strike);
}

export function formatPrice(value: number | null | undefined): string {
  return value == null || !Number.isFinite(Number(value)) ? "—" : Number(value).toFixed(2);
}

export function formatIv(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(Number(value))) return "—";
  const iv = Number(value);
  return `${(Math.abs(iv) <= 3 ? iv * 100 : iv).toFixed(1)}%`;
}

export function mark(quote?: OptionQuote): number | null {
  if (!quote) return null;
  const bid = Number(quote.bid);
  const ask = Number(quote.ask);
  if (!Number.isFinite(bid) || !Number.isFinite(ask) || bid < 0 || ask < 0) return null;
  return (bid + ask) / 2;
}
