"use client";

import {
  CandlestickSeries,
  ColorType,
  createChart,
  TickMarkType,
  type CandlestickData,
  type IChartApi,
  type ISeriesApi,
  type Time,
  type UTCTimestamp,
} from "lightweight-charts";
import { useEffect, useRef } from "react";
import type { Candle } from "@/dashboard/binance-message";
import {
  formatPrice,
  priceDecimals,
  type CandleInterval,
} from "@/dashboard/dashboard-model";
import { QUOTE_ASSET } from "@/tracked-coins";

/**
 * Canvas colours, which can't read CSS variables; they match the theme in
 * globals.css.
 */
const colors = {
  text: "#8a93a6",
  grid: "#262c38",
  up: "#3dd68c",
  down: "#ff6370",
};

/**
 * The Featured Card's Candle chart, drawn with TradingView Lightweight
 * Charts. The server renders its box at full size, so it takes its place on
 * first paint; the Candles are drawn once the page hydrates.
 *
 * Its key should be the Featured Coin and the Candle interval: a new coin
 * or interval starts a new chart, fitted to its 24 hours.
 */
export function CandleChart({
  coinName,
  interval,
  candles,
}: {
  coinName: string;
  interval: CandleInterval;
  /** The last 24 hours of Candles, oldest first; the last one is current. */
  candles: readonly Candle[];
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<"Candlestick"> | null>(null);
  /** The Candles the series holds now. */
  const drawnRef = useRef<readonly Candle[] | null>(null);

  useEffect(() => {
    const container = containerRef.current!;
    const chart = createChart(container, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: "transparent" },
        textColor: colors.text,
        // The canvas can't inherit the page's font, so it is named.
        fontFamily: getComputedStyle(container).fontFamily,
        // TradingView's logo and link: the licence requires the attribution.
        attributionLogo: true,
      },
      grid: {
        vertLines: { color: colors.grid },
        horzLines: { color: colors.grid },
      },
      rightPriceScale: { borderColor: colors.grid },
      timeScale: {
        borderColor: colors.grid,
        timeVisible: true,
        tickMarkFormatter: tickMark,
        // Resizing keeps the 24 hours in view rather than each Candle's width.
        lockVisibleTimeRangeOnResize: true,
      },
      // The chart's times are UTC; show them in the visitor's time zone.
      localization: { timeFormatter: crosshairTime },
    });
    chartRef.current = chart;
    seriesRef.current = chart.addSeries(CandlestickSeries, {
      upColor: colors.up,
      downColor: colors.down,
      wickUpColor: colors.up,
      wickDownColor: colors.down,
      borderVisible: false,
    });
    return () => {
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
      drawnRef.current = null;
    };
  }, []);

  useEffect(() => {
    const series = seriesRef.current;
    const drawn = drawnRef.current;
    const current = candles.at(-1);
    if (!series || !current) return;
    if (
      drawn &&
      drawn.length === candles.length &&
      drawn[0] === candles[0] &&
      drawn.at(-1)?.openTime === current.openTime
    ) {
      // Only the current Candle moved: the live update.
      series.update(chartCandle(current));
    } else {
      const decimals = priceDecimals(current.close);
      series.applyOptions({
        priceFormat: { type: "price", precision: decimals, minMove: 10 ** -decimals },
      });
      series.setData(candles.map(chartCandle));
      if (!drawn) chartRef.current?.timeScale().fitContent();
    }
    drawnRef.current = candles;
  }, [candles]);

  const current = candles.at(-1);
  return (
    <figure
      aria-label={`${coinName} Candle chart, last 24 hours of ${interval} Candles`}
      data-candle-count={candles.length}
      className="relative min-h-64 flex-1"
    >
      <div ref={containerRef} className="absolute inset-0" />
      {current && (
        <figcaption className="sr-only">
          Current Candle: open {formatPrice(current.open)}, high{" "}
          {formatPrice(current.high)}, low {formatPrice(current.low)}, close{" "}
          {formatPrice(current.close)} {QUOTE_ASSET}
        </figcaption>
      )}
    </figure>
  );
}

/**
 * The space a Candle chart takes while the Candle history of a newly
 * selected interval is on its way from our server.
 */
export function ChartLoading() {
  return (
    <div
      role="status"
      className="flex min-h-64 flex-1 items-center justify-center rounded-xl border border-dashed border-border"
    >
      <p className="text-sm text-muted">Loading chart…</p>
    </div>
  );
}

/** The space a Candle chart takes when its Candle history failed to load. */
export function ChartUnavailable() {
  return (
    <div className="flex min-h-64 flex-1 items-center justify-center rounded-xl border border-dashed border-border">
      <p className="text-sm text-muted">Chart unavailable</p>
    </div>
  );
}

/** A Candle as the chart takes it: its open time in UTC seconds. */
function chartCandle(candle: Candle): CandlestickData<UTCTimestamp> {
  return {
    time: (candle.openTime / 1000) as UTCTimestamp,
    open: candle.open,
    high: candle.high,
    low: candle.low,
    close: candle.close,
  };
}

function localDate(time: Time): Date {
  return new Date((time as UTCTimestamp) * 1000);
}

const hourMinute = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
const dayMonth = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
});

function tickMark(time: Time, type: TickMarkType): string {
  return type === TickMarkType.Time || type === TickMarkType.TimeWithSeconds
    ? hourMinute.format(localDate(time))
    : dayMonth.format(localDate(time));
}

function crosshairTime(time: Time): string {
  const date = localDate(time);
  return `${dayMonth.format(date)} ${hourMinute.format(date)}`;
}
