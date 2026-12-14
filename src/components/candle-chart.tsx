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
import { compactButtonClassName } from "@/components/button";
import type { Candle } from "@/dashboard/binance-message";
import {
  CANDLE_INTERVAL_NAMES,
  formatPrice,
  formatPriceWith,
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
        // The history starts 24 hours ago, so there is nothing to scroll to
        // before it; pinning the edge also keeps the first time label
        // inside the axis rather than clipped.
        fixLeftEdge: true,
        // Room after the live Candle, so a time label that falls on it is
        // drawn whole rather than clipped by the price scale.
        rightOffsetPixels: 24,
      },
      // The chart's times are UTC; show them in the visitor's time zone.
      localization: { timeFormatter: crosshairTime },
      // A vertical swipe or wheel over the chart scrolls the page, never
      // the chart: on a phone the chart is most of the screen, and it must
      // not trap the visitor on their way to the grid. Horizontal drags,
      // horizontal wheel and pinch still explore the 24 hours.
      handleScroll: { vertTouchDrag: false },
      handleScale: { mouseWheel: false },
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
      // The price scale and crosshair read prices as the cards do, with
      // thousands separators (124,000.00, not 124000.00).
      chartRef.current?.applyOptions({
        localization: {
          priceFormatter: (price: number) => formatPriceWith(price, decimals),
        },
      });
      series.setData(candles.map(chartCandle));
      if (!drawn) chartRef.current?.timeScale().fitContent();
    }
    drawnRef.current = candles;
  }, [candles]);

  const current = candles.at(-1);
  return (
    <figure
      aria-label={`${coinName} Candle chart, last 24 hours, one Candle every ${CANDLE_INTERVAL_NAMES[interval]}`}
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
 * selected interval is on its way from our server, or when it failed to
 * load. One status region for both, so a load that fails is announced.
 * An unavailable chart offers to try again.
 */
export function ChartPlaceholder({
  state,
  onRetry,
}: {
  state: "loading" | "unavailable";
  onRetry: () => void;
}) {
  return (
    <div
      role="status"
      className="flex min-h-64 flex-1 flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-border px-4 text-center text-sm text-muted"
    >
      {state === "loading" ? (
        <p>Loading chart…</p>
      ) : (
        <>
          <p className="font-medium">Chart unavailable</p>
          <p className="max-w-sm text-balance">
            The Candle history couldn’t be loaded.
          </p>
          <button
            type="button"
            onClick={onRetry}
            className={`mt-3 ${compactButtonClassName}`}
          >
            Try again
          </button>
        </>
      )}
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
