/** A placeholder for a stat whose market data has not arrived yet. */
export function Skeleton({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-block align-middle ${className}`}>
      <span
        aria-hidden
        className="block h-full w-full animate-skeleton rounded bg-surface-raised motion-reduce:animate-none"
      />
      <span className="sr-only">Loading</span>
    </span>
  );
}
