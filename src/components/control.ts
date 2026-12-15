/**
 * A form control on a panel: 40px tall, 44px under a coarse pointer so each
 * is an easy tap. 16px text on small screens, so focusing one doesn't zoom
 * iOS.
 */
export const controlClassName =
  "h-10 pointer-coarse:h-11 rounded-lg border border-border bg-surface text-base focus-visible:border-muted focus-visible:ring-2 focus-visible:ring-muted/30 focus-visible:outline-none sm:text-sm";
