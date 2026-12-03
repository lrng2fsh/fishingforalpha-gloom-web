import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  DataTableView,
  EmptyState,
  PaneStatusBody,
  Tabs,
  usePaneFooter,
  usePaneHeaderTabs,
  type DataTableCell,
  type DataTableColumn,
} from "gloomberb/components";
import { useAssetData, useCapabilityInvoker, usePaneTickerIdentity, usePluginPaneState } from "gloomberb/react";
import { blendHex, colors } from "gloomberb/theme";
import type { PaneProps } from "gloomberb/types/plugin";
import { Box, Text } from "gloomberb/ui";
import { formatIv, formatPrice, mark, rowsForExpiration } from "./client";
import { createGloomProvider, createThetaDataProvider, type OptionsProviderId } from "./providers";
import { OPTIONS_CAPABILITY_ID, OPTIONS_PANE_ID, type ChainSnapshot, type StrikeRow } from "./types";

type OptionColumn = DataTableColumn & {
  id: "callOI" | "callVol" | "callIV" | "callDelta" | "callMark" | "callAsk" | "callBid"
    | "strike"
    | "putBid" | "putAsk" | "putMark" | "putDelta" | "putIV" | "putVol" | "putOI";
};

const CHAIN_COLUMNS: OptionColumn[] = [
  { id: "callOI", label: "OI", width: 6, align: "right" },
  { id: "callVol", label: "VOL", width: 6, align: "right" },
  { id: "callIV", label: "IV", width: 7, align: "right" },
  { id: "callDelta", label: "Δ", width: 7, align: "right" },
  { id: "callMark", label: "MARK", width: 7, align: "right" },
  { id: "callAsk", label: "ASK", width: 7, align: "right" },
  { id: "callBid", label: "BID", width: 7, align: "right" },
  { id: "strike", label: "STRIKE", width: 11, align: "right", identifiesRow: true },
  { id: "putBid", label: "BID", width: 7, align: "right" },
  { id: "putAsk", label: "ASK", width: 7, align: "right" },
  { id: "putMark", label: "MARK", width: 7, align: "right" },
  { id: "putDelta", label: "Δ", width: 7, align: "right" },
  { id: "putIV", label: "IV", width: 7, align: "right" },
  { id: "putVol", label: "VOL", width: 6, align: "right" },
  { id: "putOI", label: "OI", width: 6, align: "right" },
];

function expiryTabLabel(expiry: string, snapshot: ChainSnapshot | null): string {
  const quote = snapshot?.options_chain.find((row) => row.expiry === expiry);
  const date = expiry.slice(5).replace("-", "/");
  return quote ? `${date} · ${Math.floor(Math.max(0, Number(quote.dte) || 0))}D` : date;
}

function renderChainCell(row: StrikeRow, column: OptionColumn, spot: number, atmStrike: number): DataTableCell {
  if (column.id === "strike") {
    return {
      text: `${row.strike.toLocaleString("en-US", { maximumFractionDigits: 2 })}${row.strike === atmStrike ? " ·" : ""}`,
      color: row.strike === atmStrike ? colors.warning : colors.textBright,
      backgroundColor: colors.panel,
      value: row.strike,
    };
  }

  const isCall = column.id.startsWith("call");
  const quote = isCall ? row.call : row.put;
  const inMoney = isCall ? spot > row.strike : row.strike > spot;
  const backgroundColor = inMoney
    ? blendHex(colors.panel, isCall ? colors.positive : colors.negative, 0.055)
    : undefined;

  let value: number | null = null;
  let text = "—";
  if (column.id.endsWith("Bid")) value = quote?.bid ?? null;
  else if (column.id.endsWith("Ask")) value = quote?.ask ?? null;
  else if (column.id.endsWith("Mark")) value = mark(quote);
  else if (column.id.endsWith("Delta")) value = quote?.delta ?? null;
  else if (column.id.endsWith("IV")) value = quote?.iv ?? null;
  else if (column.id.endsWith("Vol")) value = quote?.volume ?? null;
  else if (column.id.endsWith("OI")) value = quote?.openInterest ?? null;

  if (column.id.endsWith("Delta")) text = value == null ? "—" : Number(value).toFixed(2);
  else if (column.id.endsWith("IV")) text = formatIv(value);
  else if (column.id.endsWith("OI") || column.id.endsWith("Vol")) text = value == null ? "—" : formatCount(value);
  else text = formatPrice(value);

  return {
    text,
    ...(backgroundColor ? { backgroundColor } : {}),
    ...(inMoney && value != null ? { color: isCall ? colors.positive : colors.negative } : {}),
    ...(value == null ? {} : { value }),
  };
}

function formatCount(value: number): string {
  const number = Math.max(0, Number(value) || 0);
  if (number >= 1_000_000) return `${(number / 1_000_000).toFixed(1)}m`;
  if (number >= 10_000) return `${(number / 1_000).toFixed(0)}k`;
  if (number >= 1_000) return `${(number / 1_000).toFixed(1)}k`;
  return Math.round(number).toLocaleString("en-US");
}

export function OptionsPane({ focused, width, height }: PaneProps) {
  const { symbol } = usePaneTickerIdentity();
  const ticker = symbol?.trim().toUpperCase() ?? "";
  const capability = useCapabilityInvoker();
  const assetData = useAssetData();
  const [snapshot, setSnapshot] = useState<ChainSnapshot | null>(null);
  const [selectedExpiry, setSelectedExpiry] = usePluginPaneState<string>("expiry", "");
  const [selectedSource, setSelectedSource] = usePluginPaneState<OptionsProviderId>("source", "thetadata");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const requestRef = useRef<AbortController | null>(null);

  const source = selectedSource === "gloom" ? "gloom" : "thetadata";
  const provider = useMemo(() => source === "gloom"
    ? createGloomProvider(assetData)
    : createThetaDataProvider(async (symbol, signal) => capability.invokeCapability<ChainSnapshot>(
      OPTIONS_CAPABILITY_ID,
      "chain",
      { symbol },
      { signal },
    )), [assetData, capability, source]);

  const refresh = useCallback(async () => {
    if (!ticker) return;
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    setLoading(true);
    setError(null);
    try {
      const data = await provider.load(ticker, controller.signal);
      if (controller.signal.aborted) return;
      setSnapshot(data);
      setUpdatedAt(Date.now());
    } catch (failure) {
      if (controller.signal.aborted) return;
      setError(failure instanceof Error ? failure.message : String(failure));
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [provider, ticker]);

  useEffect(() => {
    setSnapshot(null);
    setSelectedExpiry("");
    void refresh();
    return () => requestRef.current?.abort();
  }, [refresh, setSelectedExpiry]);

  const expirations = snapshot?.available_expirations ?? [];
  const activeExpiry = expirations.includes(selectedExpiry) ? selectedExpiry : (expirations[0] ?? "");
  useEffect(() => {
    if (activeExpiry && selectedExpiry !== activeExpiry) setSelectedExpiry(activeExpiry);
  }, [activeExpiry, selectedExpiry, setSelectedExpiry]);

  const tabs = useMemo(
    () => expirations.map((expiry) => ({ label: expiryTabLabel(expiry, snapshot), value: expiry })),
    [expirations, snapshot],
  );
  const sourceTabs = useMemo(() => [
    { label: "ThetaData", value: "thetadata" },
    { label: "Gloom", value: "gloom" },
  ], []);
  const onSelectSource = useCallback((value: string) => setSelectedSource(value === "gloom" ? "gloom" : "thetadata"), [setSelectedSource]);
  const onSelectExpiry = useCallback((value: string) => setSelectedExpiry(value), [setSelectedExpiry]);
  const expiryTabsInHeader = usePaneHeaderTabs({ tabs, activeValue: activeExpiry, onSelect: onSelectExpiry, focused });
  const rows = useMemo(() => rowsForExpiration(snapshot, activeExpiry), [snapshot, activeExpiry]);
  const atmStrike = useMemo(() => {
    if (!rows.length || !snapshot?.spot) return Number.NaN;
    return rows.reduce((closest, row) => Math.abs(row.strike - snapshot.spot) < Math.abs(closest - snapshot.spot) ? row.strike : closest, rows[0]!.strike);
  }, [rows, snapshot?.spot]);

  usePaneFooter(OPTIONS_PANE_ID, () => ({
    info: [
      ...(loading ? [{ id: "loading", parts: [{ text: "loading options", tone: "muted" as const }] }] : []),
      ...(error ? [{ id: "error", parts: [{ text: error, tone: "warning" as const }] }] : []),
      ...(updatedAt && !loading ? [{ id: "updated", parts: [{ text: `updated ${new Date(updatedAt).toLocaleTimeString()}`, tone: "muted" as const }] }] : []),
    ],
    hints: [{ id: "refresh", key: "r", label: "Refresh chain", onPress: () => void refresh() }],
  }), [error, loading, refresh, updatedAt]);

  if (!ticker) return <EmptyState title="Choose an underlying ticker." hint="Link this pane to a ticker pane from the pane menu, or open FFA with a ticker." />;

  const tabRowCount = 1 + (expiryTabsInHeader || tabs.length === 0 ? 0 : 1);
  const headerRowCount = 1;
  return (
    <Box flexDirection="column" width={width} height={height}>
      <Tabs tabs={sourceTabs} activeValue={source} onSelect={onSelectSource} focused={focused} variant="underline" dense />
      {!expiryTabsInHeader && tabs.length > 0 ? <Tabs tabs={tabs} activeValue={activeExpiry} onSelect={onSelectExpiry} focused={focused} variant="underline" dense /> : null}
      <Box flexDirection="row" height={1} gap={2}>
        <Text fg={colors.textBright}>{ticker}</Text>
        <Text fg={snapshot?.spot ? colors.text : colors.textMuted}>{snapshot?.spot ? `$${snapshot.spot.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "Option chain"}</Text>
        <Text fg={colors.textMuted}>{snapshot ? `${rows.length} strikes · ${snapshot.sourceLabel || provider.label}` : provider.label}</Text>
      </Box>
      <PaneStatusBody
        align="center"
        loading={!snapshot && loading}
        error={!snapshot && error ? "Check the local ThetaData backend and refresh." : null}
        errorTitle={error || "Options chain unavailable."}
      >
        {snapshot && activeExpiry ? (
          <DataTableView<StrikeRow, OptionColumn>
            columns={CHAIN_COLUMNS}
            columnReorder={false}
            items={rows}
            getItemKey={(row) => String(row.strike)}
            selection={{ kind: "none" }}
            focused={focused}
            rootWidth={width}
            rootHeight={Math.max(1, height - headerRowCount - tabRowCount)}
            sortColumnId={null}
            sortDirection="asc"
            emptyStateTitle="No strikes for this expiration."
            renderCell={(row, column) => renderChainCell(row, column, snapshot.spot, atmStrike)}
          />
        ) : <EmptyState title={loading ? "Loading option chain…" : "No option chain loaded."} hint={loading ? "Requesting a ThetaData snapshot." : "Refresh to request a new snapshot."} />}
      </PaneStatusBody>
    </Box>
  );
}
