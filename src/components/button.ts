/**
 * The secondary button, the only variant: a panel with a border whose
 * states only shift tone. Focus shifts the border to Fog Gray, as on the
 * toolbar's controls, so it stays visible against the panel; the soft ring
 * only frames it.
 */
const secondaryButton =
  "rounded-lg border border-border bg-surface text-sm font-medium text-foreground hover:bg-surface-raised active:bg-surface-raised focus-visible:border-muted focus-visible:ring-2 focus-visible:ring-muted/30 focus-visible:outline-none";

/**
 * A secondary button at full size, e.g. "Reload". Under a coarse pointer
 * every button is a 44px tap target.
 */
export const buttonClassName = `h-10 px-4 pointer-coarse:h-11 ${secondaryButton}`;

/** A compact secondary button inside a notice, e.g. "Try again". */
export const compactButtonClassName = `h-8 px-3 pointer-coarse:h-11 pointer-coarse:px-4 ${secondaryButton}`;
