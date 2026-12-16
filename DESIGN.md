---
name: crypto-dash
description: A quiet, dark, honest instrument for the live Binance Spot market.
colors:
  midnight-ink: "#0b0d12"
  graphite-panel: "#141821"
  lifted-slate: "#1c212c"
  hairline-steel: "#262c38"
  paper-white: "#e8eaef"
  fog-gray: "#8a93a6"
  signal-mint: "#3dd68c"
  signal-coral: "#ff6370"
  featured-orchid: "#e879f9"
typography:
  display:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 600
    lineHeight: 1.111
    letterSpacing: "-0.025em"
    fontFeature: "tnum"
  headline:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: 1.333
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 500
    lineHeight: 1.4
    fontFeature: "tnum"
  wordmark:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.556
    letterSpacing: "-0.025em"
  body:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.429
    fontFeature: "tnum"
  label:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.333
  label-strong:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.333
    letterSpacing: "0.025em"
  ticker:
    fontFamily: "Geist Mono, ui-monospace, monospace"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.333
rounded:
  sm: "4px"
  md: "6px"
  lg: "8px"
  xl: "12px"
  2xl: "16px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "20px"
  2xl: "24px"
  3xl: "40px"
components:
  coin-card:
    backgroundColor: "{colors.graphite-panel}"
    textColor: "{colors.paper-white}"
    rounded: "{rounded.xl}"
    padding: "16px"
  featured-card:
    backgroundColor: "{colors.graphite-panel}"
    textColor: "{colors.paper-white}"
    rounded: "{rounded.2xl}"
    padding: "24px"
  featured-badge:
    backgroundColor: "{colors.lifted-slate}"
    textColor: "{colors.featured-orchid}"
    typography: "{typography.label-strong}"
    rounded: "{rounded.full}"
    padding: "0 8px"
    border: "2px linear-gradient(90deg, #ff4d4d, #ffd84d, #4dff88, #4da6ff, #b84dff)"
  connection-badge-live:
    backgroundColor: "#3dd68c1a"
    textColor: "{colors.signal-mint}"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    padding: "4px 12px"
  connection-badge-disconnected:
    backgroundColor: "#ff63701a"
    textColor: "{colors.signal-coral}"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    padding: "4px 12px"
  connection-badge-neutral:
    backgroundColor: "{colors.graphite-panel}"
    textColor: "{colors.fog-gray}"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    padding: "4px 12px"
  control:
    backgroundColor: "{colors.graphite-panel}"
    textColor: "{colors.paper-white}"
    typography: "{typography.body}"
    rounded: "{rounded.lg}"
    height: "40px"
    padding: "0 12px"
  button-secondary:
    backgroundColor: "{colors.graphite-panel}"
    textColor: "{colors.paper-white}"
    typography: "{typography.body}"
    rounded: "{rounded.lg}"
    height: "40px"
    padding: "0 16px"
  button-secondary-hover:
    backgroundColor: "{colors.lifted-slate}"
  segmented-control:
    backgroundColor: "{colors.graphite-panel}"
    rounded: "{rounded.lg}"
    padding: "2px"
  segmented-option:
    textColor: "{colors.fog-gray}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "6px 12px"
  segmented-option-selected:
    backgroundColor: "{colors.lifted-slate}"
    textColor: "{colors.paper-white}"
  absent-notice:
    textColor: "{colors.fog-gray}"
    typography: "{typography.body}"
    rounded: "{rounded.xl}"
    padding: "40px 16px"
  toast-reconnecting:
    backgroundColor: "{colors.lifted-slate}"
    textColor: "{colors.paper-white}"
    rounded: "{rounded.full}"
    width: "13rem"
---

# Design System: crypto-dash

## Overview

**Creative North Star: "The Honest Instrument"**

crypto-dash is built like a precision instrument that never lies about its reading. The case is dark and quiet, so the numbers are the brightest thing on screen. Only two colors carry meaning, up and down, and the instrument shows plainly when its reading can't be trusted: the whole face dims when the feed is not Live. Nothing on the surface is ornamental. Each border, tone shift and transition marks a state, a boundary or a change in the data.

The tone is **quiet, technical, confident**. One element is the centrepiece: the Featured Card is full width, has the largest type on the page and carries the only chart. The grid of Coin Cards below it works as a reference. The grid is fairly dense but never a spreadsheet: each coin keeps its own card with a logo, a name and a small hierarchy of stats. Motion is used sparingly and only to keep the reader oriented: cards glide to new places, the Featured Card crossfades when the Featured Coin changes, and loading slots breathe gently.

The one confirmed visual rejection is the dense table. The dashboard must never collapse into rows and columns of figures.

**Key Characteristics:**
- Dark only. Depth comes from three tonal layers plus 1px hairline borders, never from shadows at rest.
- Color is data: mint means up or Live, coral means down or Disconnected. The only other chroma is the Featured badge, which marks the one centrepiece.
- Every number uses tabular figures in a slot with a fixed line height, so live updates never shift the layout.
- Absence is drawn as a dashed outline. Staleness is drawn as dimming.
- One centrepiece (the Featured Card), then a quiet grid of equals.

## Colors

The palette is cool blue-black and graphite, with exactly two signal colors that only ever mean direction.

### Primary
- **Signal Mint** (#3dd68c): a positive 24h Change, rising candles and the Live Connection Status badge (text, a 10% fill and a 30% border). It is the color of "good and current".
- **Signal Coral** (#ff6370): a negative 24h Change, falling candles and the Disconnected badge (text, a 10% fill and a 30% border). It is the color of "falling or not trustworthy".

### Accent
- **Featured Orchid** (#e879f9): the Featured badge's text, and nothing else. Its contrast is 6.55:1 on Lifted Slate. In code it is `--color-featured`.
- **Featured ring**: the Featured badge's static 2px border, a horizontal gradient from red #ff4d4d through yellow #ffd84d, green #4dff88 and blue #4da6ff to violet #b84dff. It is decorative, has no contrast requirement and never animates. In code it is the `featured-ring` utility.

### Neutral
- **Midnight Ink** (#0b0d12): the page background and the browser theme color. In code it is `--color-background`.
- **Graphite Panel** (#141821): the surface of every card, control and neutral badge. In code it is `--color-surface`.
- **Lifted Slate** (#1c212c): one step up inside a panel. Used for the selected interval segment, the Featured badge, skeleton placeholders, the hover state of secondary buttons and the Reconnecting toast. In code it is `--color-surface-raised`.
- **Hairline Steel** (#262c38): every 1px border, the header rule, the dashed absent-state outlines and the chart's grid lines. In code it is `--color-border`.
- **Paper White** (#e8eaef): primary text and every value. In code it is `--color-foreground`.
- **Fog Gray** (#8a93a6): stat labels, tickers, the USDT unit, placeholders, flat (0%) change, the chart's axis text and the icons in controls. It also serves as the hover and focus border color. Its contrast is 5.7:1 on Graphite Panel. In code it is `--color-muted`.

### Named Rules
**The Chroma Is Data Rule.** Signal Mint and Signal Coral are the only chromatic colors, and they encode direction (up/down) or trust (Live/Disconnected). Never use them for buttons, links, emphasis or decoration. The one exception to "only" is the Featured badge (Featured Orchid and the Featured ring), which says why the centrepiece is there; no other element borrows its colors.

**The Sign Travels With The Color Rule.** A 24h Change is always signed (+2.41%, −1.08%), so direction never depends on color alone.

**The Dim Is The Truth Rule.** When the feed is not Live, only the values dim: each stat value drops to 60% opacity (75% while first Connecting), still 6:1 on its card. The 24h Change dims no further than 85%, the least at which Signal Coral (4.7:1) and a flat Fog Gray change (4.5:1) still pass. Labels, the USDT unit and the “—” of a missing stat stay whole, since Fog Gray at 60% would fall to 2.9:1; so do controls and the chart. Staleness is expressed through opacity, never by recoloring values.

## Typography

**Display Font:** Geist (with ui-sans-serif, system-ui)
**Body Font:** Geist (with ui-sans-serif, system-ui)
**Label/Mono Font:** Geist Mono (with ui-monospace), for tickers only

**Character:** A single neo-grotesque family does every job, the way an instrument face uses one typeface. Hierarchy comes from size and weight steps, tight tracking on large sizes and the difference between Paper White and Fog Gray, never from a second display face.

### Hierarchy
- **Display** (600, 2.25rem, line height 2.5rem, −0.025em, tabular): the Featured Card's price. It is the largest thing on the page, and it is a number.
- **Headline** (600, 1.5rem, −0.025em): the Featured Coin's name.
- **Title** (500, 1.25rem, line height 1.75rem, tabular): a Coin Card's price. The size follows the card's content width (a container query), never the price's length, so every card in a row matches: 1rem under 13rem, 1.125rem from 13rem, and the full 1.25rem from 14rem, where a 100,000.00 price still fits beside its 24h Change.
- **Wordmark** (600, 1.125rem, −0.025em): "crypto-dash" in the header.
- **Body** (400–500, 0.875rem, line height 1.25rem, tabular): stat values, control text, notices. A Coin Card's name uses the same family at 1rem/500.
- **Label** (400, 0.75rem, Fog Gray): stat labels ("24h High"), the USDT unit, "Biggest 24h gain as of", the connection notes. In 500 weight it is used for the Connection Status badge and the interval segments.
- **Label Strong** (600, 0.75rem, 0.025em, uppercase): only the "Featured" badge.
- **Ticker** (Geist Mono 400, 0.75rem in a Coin Card and 0.875rem in the Featured Card, Fog Gray): coin tickers, set after the name.

### Named Rules
**The Tabular Rule.** Every live number is set in tabular figures inside a box with a fixed height and line height (for example a 20px line in a 20px box), so a ticking price never nudges its neighbors. Formats hold their width too: a 24h Change is signed with "+" or a typographic minus "−" (U+2212), never a hyphen, and a compact volume keeps one decimal (1.0B, not 1B).

**The Quiet Unit Rule.** The Quote Asset follows a value as a 0.75rem Fog Gray "USDT", never as `$` or "USD", and never at the size of the number.

## Layout

The page is a single centered column up to 1536px wide, with 16px gutters (24px from 640px up) and 24px of vertical padding. A header bar sits on a Hairline Steel bottom rule, with the wordmark on the left and the Connection Status badge on the right.

The content stacks the Featured Card, then the grid section, with 24px between them. Inside the grid section the toolbar sits 16px above the grid, so it clearly belongs to the grid. The Featured Card is noticeably taller than a Coin Card: at least 28rem from 640px up and 36rem from 1024px up. Its chart fills whatever height remains, with a floor of 16rem.

The Coin Card grid has 1 column, then 2 from 640px, 3 from 768px and 5 from 1024px, with a 12px gap. At five columns the 15 non-featured cards fill three tidy rows. Inside a card the spacing steps are 4px (label to value), 12px (stat rows) and 16px (header to stats, and the card padding). The Featured Card opens its stat row to 24px gaps, and 40px from 1024px up.

The toolbar wraps on small screens: search takes the full width, then sort and direction share a row. From 640px up the search is 288px wide on the left and the sort controls sit on the right.

### Named Rules
**The One Centrepiece Rule.** On the dashboard only the Featured Card spans the full width, uses Display type or carries a chart. Coin Cards are deliberately equal to one another. On a Coin Page the Candle chart is the centrepiece.

**The Reserved Space Rule.** Whatever arrives late already has its box: skeletons are sized like the value they stand in for (a Coin Card's are 3.25em wide, about a six-figure value, so they follow the value's type size), the chart's box is server-rendered at full size, and the "Biggest 24h gain as of" time reserves its width. Data arriving never moves the layout.

## Elevation & Depth

The system is flat by default. Depth comes from tone, not shadow: Midnight Ink is the floor, Graphite Panel is the card and control layer, and Lifted Slate is the raised or selected layer inside a panel. Every edge is drawn by a 1px Hairline Steel border. The only element with a shadow is the Reconnecting toast, which uses Sonner's built-in shadow because it genuinely floats over the page. Floating elements, such as the dropdown panel, may take a shadow too. Nothing at rest does.

### Named Rules
**The Flat-At-Rest Rule.** Surfaces that sit in the page have no shadow. A shadow is reserved for things that float above the page.

**The Dashed Means Absent Rule.** A dashed Hairline Steel outline with no fill marks a place where something should be and isn't: the empty grid ("No coins match"), the Featured Card's place on a red day ("No coin is up over 24h, so none is featured." with "As of HH:MM"), the chart loading or unavailable, and a crashed section's notice. A solid border always means real content.

## Shapes

Corners are softly rounded, and the radius grows with the container: 4px for skeleton bars, 6px for an interval segment, 8px for controls, 12px for Coin Cards and absent-state notices, and 16px for the Featured Card. Status elements (the Connection Status badge, the Featured badge, the Reconnecting toast) are full pills, which sets them apart from containers at a glance. Nested shapes are concentric: an interval segment (6px) sits inside its 8px track with 2px of padding. The only drawn icons are 16px line icons (search, sort direction) with a 1.75 stroke and round caps, in Fog Gray.

## Components

### Buttons
Precise, not decorative: a button is a panel with a border, and its states only shift tone.
- **Shape:** gently rounded (8px), 40px tall (32px for the compact "Try again"). Under a coarse pointer (touch) every button is 44px tall.
- **Secondary (the only variant):** Graphite Panel fill, a Hairline Steel border, 0.875rem/500 Paper White text and 16px horizontal padding. Used for "Reload" and "Try again".
- **Hover / Press / Focus:** hover lifts the fill to Lifted Slate, and so does a press, which is a touch visitor's only feedback (the system tap flash is turned off). Focus shifts the border to Fog Gray and adds a 2px Fog Gray ring at 30% opacity, with no outline, as on the inputs. The Fog Gray border is what keeps focus above 3:1; the soft ring alone would not.
- **Direction toggle:** the toolbar's sort-direction button uses the control style, with a fixed 128px width, a 16px arrow icon and a label such as "High to low". Hover shifts its border to Fog Gray. It is disabled (Fog Gray text) for the Default Order.

### Chips
- **Featured badge:** a Lifted Slate pill with the Label Strong style in Featured Orchid, uppercase "FEATURED", ringed by the static 2px Featured ring (drawn as a border-box gradient behind the padding-box fill, so the fill and pill shape stay), followed by "Biggest 24h gain as of HH:MM". The 24h Change itself appears once, in the stats.
- **Connection Status badge:** a pill with a 6px dot in the current text color and a 0.75rem/500 label. Live uses Signal Mint text on a 10% fill with a 30% border. Disconnected uses the same treatment in Signal Coral. Connecting and Reconnecting are neutral: Graphite Panel with Fog Gray text. Colors ease over 200ms, and the label swaps instantly so it is never unreadable. A Fog Gray Label line under the header row (right-aligned from 640px) says what the badge alone cannot. While Disconnected: "Can’t reach the live feed. Showing prices from HH:MM. Retrying every 30 seconds." After 5s of first Connecting: "Still connecting to the live feed. Showing prices from HH:MM." The time is when the prices shown were current: the last live update, else the evaluation.

### Cards / Containers
- **Coin Card:** a 12px radius, Graphite Panel, a 1px Hairline Steel border and 16px padding, at full height in its grid cell. The header row has a 32px logo, then the name (1rem/500, truncated) with its ticker right after it on the baseline, so the ticker reads as part of the coin's identity rather than as one more Fog Gray stat label. The "24h Change" label hangs left over the label row, so its column is only as wide as the change itself and the price keeps the rest. Below it is a stat list: price (Title) and 24h Change on the first row, then High/Low, then Volume with its value on the right. Under 640px, where the cards stack in one column, the card goes compact without dropping a stat: 12px from the header to the stats, price and 24h Change on one baseline with no label row (the change led by a Fog Gray "24h"), and then High, Low and Volume in one quiet 0.75rem line of short labels ("H", "L", "Vol") that wraps only on the narrowest phones. Each label keeps its whole name ("24h High") for a screen reader.
- **Featured Card:** a 16px radius, the same panel and border, and 24px padding (20px under 640px). From top to bottom: an identity lockup (a 48px logo beside two lines: the Headline name and mono ticker, then the Featured badge and "Biggest 24h gain as of HH:MM"); next the stats, led by the Display price; then the interval selector; then the chart. From 1024px up the stats run in one row on the price's baseline, with 64px after the price and 40px between the rest. From 1280px up the interval selector joins the end of that row, right above the chart, which takes the height saved.
- **Coin Page:** no outer card. From top to bottom: a coin header with the Featured Card's identity lockup (the Featured badge only when the coin is the Featured Coin) and its Display price beside the 24h Change at 1.25rem; then the Chart Range selector and, 12px below it, the Candle chart in a box of fixed height (20rem, 24rem from 640px, 30rem from 1024px), which a loading or unavailable chart fills the same way; then the 24-hour stats in a 12px Graphite Panel card, five stats in a grid of 2, 3 and then 5 columns; and, at any Chart Range but 1D, the Chart Range stats ("7D Change", "7D High", "7D Low") in a card of the same grid below them. Everything stacks on a phone.
- **Shadow Strategy:** none (see Elevation & Depth).
- **Loading:** stat slots show Lifted Slate skeleton bars that breathe between 100% and 40% opacity (1s, alternating) and hold still under reduced motion. A stat that is known to be missing shows a Fog Gray "—" instead, so it never looks like it is still loading.

### Inputs / Fields
- **Style:** the search input and the sort select's trigger are 40px tall (44px under a coarse pointer), with Graphite Panel fill, a Hairline Steel border, an 8px radius and Paper White text. The search input has a 16px Fog Gray magnifier inset 12px and 36px of left padding. Placeholders are Fog Gray.
- **Focus:** the border shifts to Fog Gray and a 2px Fog Gray ring at 30% opacity appears, with no outline.
- **Size:** text is 1rem under 640px (so iOS doesn't zoom) and 0.875rem above.

### Dropdown
The sort select is a custom dropdown (`Dropdown` and `DropdownItem` in `src/components/ui/`). Its trigger uses the control style and reads a Fog Gray "Sort by", then the current criterion, then a 16px chevron that turns to point up while open. The panel floats 8px below the trigger, at least as wide, and overlays the page without moving it. It is a 12px-radius Graphite Panel with a Hairline Steel border, 4px of padding and a soft, deep black shadow, as it truly floats. Options are 8px-radius rows, at least 36px tall (44px under a coarse pointer). The row under the keyboard or the pointer is lifted to Lifted Slate, and the selected option carries a Fog Gray check mark at its end. A list taller than 24rem (or 60% of the screen) scrolls inside the panel, and an empty one shows a dashed absent-state row in Fog Gray, e.g. "No coins match".

The Coin Page's search (`CoinSearch`) is the same dropdown under an editable search box in the search input's style, across the column's full width. It reads the current coin, e.g. "Solana (SOL)". Each option stacks a 24px logo beside the coin's name over its mono Fog Gray ticker, with no prices; the current coin carries the check mark.

### Navigation
Navigation is plain text links, never colored, since chroma is data: Fog Gray 0.875rem/500 text that turns Paper White on hover, with a solid 2px Fog Gray ring on keyboard focus and a 44px tap height under a coarse pointer. On the dashboard the header carries only the wordmark and the Connection Status badge.
- **Coin Card:** the whole card links to its Coin Page. Its heading is the link, stretched over the card, so the link reads as the coin's name. Hover and keyboard focus shift the card's border to Fog Gray, and focus adds the soft 2px ring.
- **Featured Card:** it holds the interval selector, so it is not a link; a "View SOL →" text link ends its identity row.
- **Coin Page:** the wordmark links back to the dashboard, and the coin's name is the page heading. Above the page's sections, never dimmed since it is not data, sit the full-width coin search, which moves to another coin's Coin Page at the same Chart Range, and below it "← Back to dashboard", which opens the dashboard as from anywhere.

### Candle Interval Selector (signature)
A segmented control made of real radio inputs: an 8px-radius Graphite Panel track with a border and 2px of padding, holding 5m / 15m / 30m / 1h segments in tabular 0.75rem/500. The Coin Page's Chart Range selector (1D / 7D / 1M / 1Y) is the same control. Unselected segments are Fog Gray, and hover or a press turns them Paper White. Under a coarse pointer each segment grows to a 44px tap target with 0.875rem text. The selected segment gets a Lifted Slate fill and Paper White text. Keyboard focus shows a solid 2px Fog Gray ring, which fills the track's 2px padding exactly.

### Candle Chart (signature)
TradingView Lightweight Charts on a transparent background, inside the Featured Card and as a Coin Page's centrepiece. Axis text is Fog Gray in Geist, grid lines and scale borders are Hairline Steel, and candles and wicks are Signal Mint or Signal Coral. Tick marks read HH:MM, 24-hour, and "11 Dec" at a new day; a longer Chart Range marks a new month as "Dec" and a new year as "2026". On daily Candles the crosshair reads the date alone ("11 Dec 2026"). The canvas cannot read CSS variables, so its colors are duplicated as hex values that must match the theme. TradingView's attribution logo stays on the chart. A vertical swipe or mouse wheel over the chart scrolls the page, never the chart, so it can't trap a phone visitor on the way to the grid; horizontal drag, horizontal wheel and pinch still explore the chart's span. The left edge is pinned to the first Candle, so there is no empty past to scroll into and the first time label never clips; 24px of room after the live Candle keeps the last time label whole.

### Reconnecting Toast
A 13rem Lifted Slate pill at the bottom center, with a Hairline Steel border, Paper White "Reconnecting…" text and Sonner's spinner. It is persistent and cannot be dismissed while reconnecting. It enters and exits over 400ms. Under reduced motion it only fades.

### Browser Surfaces
The page's scrollbar uses Hairline Steel on Midnight Ink. Selected text gets a 35% Fog Gray fill with Paper White text, never a signal color.

### Motion
The system uses two curves: a strong ease-out (cubic-bezier(0.23, 1, 0.32, 1)) for elements entering and leaving, and a strong ease-in-out (cubic-bezier(0.77, 0, 0.175, 1)) for elements moving on screen. A grid re-sort or a Featured Card swap is a 300ms view transition in which cards glide. A card leaving fades and scales to 0.97 over 150ms; a card entering does the same in reverse over 200ms, after a 100ms delay. State changes (badge colors, dimming) are 200ms opacity or color transitions. A dropdown's panel scales from 0.95 out of its trigger and fades in over 200ms, and leaves the same way over 150ms, both on the ease-out; its options have no entrance of their own. Under reduced motion nothing moves or scales, and changes crossfade instead.

## Do's and Don'ts

### Do:
- **Do** build depth with tone: Midnight Ink (#0b0d12) floor, Graphite Panel (#141821) cards, Lifted Slate (#1c212c) for raised or selected elements inside a panel, and a 1px Hairline Steel (#262c38) border on every edge.
- **Do** set every live number in tabular figures inside a fixed-height slot, so updates never shift the layout.
- **Do** follow prices and volumes with a 0.75rem Fog Gray "USDT".
- **Do** sign every 24h Change and color it Signal Mint (up), Signal Coral (down) or Fog Gray (flat).
- **Do** draw absent content (an empty result, a chart that is loading or unavailable, a crashed section) as a dashed Hairline Steel outline with Fog Gray text.
- **Do** dim only the values with opacity when the feed is not Live: 60%, or 75% while first Connecting, and never the 24h Change below 85%.
- **Do** keep radii concentric and growing with the container: 6px inside 8px, 12px for cards, 16px for the Featured Card, and pills for status.
- **Do** keep motion to the two curves, and replace movement with a crossfade under reduced motion.

### Don't:
- **Don't** collapse the dashboard into a dense table of rows and columns. Each coin keeps its own card.
- **Don't** use Signal Mint or Signal Coral for anything except direction and Connection Status. No green buttons, no red emphasis.
- **Don't** put a shadow on anything that sits in the page. Only floating elements (the toast, future popovers) may have one.
- **Don't** fill controls with color to show state. Hover, focus and selection shift the border, the ring, the fill tone or the text.
- **Don't** give a Coin Card the Featured Card's treatment (Display type, a chart, full width). There is one centrepiece.
- **Don't** introduce a light theme. The system is dark only.
- **Don't** remove or restyle TradingView's attribution logo on the chart.
