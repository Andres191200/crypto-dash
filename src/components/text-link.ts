/**
 * A plain text link, e.g. "← Back to dashboard": no color of its own, since
 * chroma is data; hover brightens Fog Gray text to Paper White, and keyboard
 * focus shows a solid 2px Fog Gray ring, with no outline.
 */
export const textLinkClassName =
  "rounded-sm hover:text-foreground focus-visible:ring-2 focus-visible:ring-muted focus-visible:outline-none";
