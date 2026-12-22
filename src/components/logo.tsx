import { cn } from "@/lib/cn";

export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-8", className)} aria-hidden="true">
      <rect width="32" height="32" rx="9" className="fill-pine" />
      <path
        d="M8 11.5h16M8 16h10.5M8 20.5h13"
        className="stroke-pine-ink"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 text-fg", className)}>
      <Mark />
      <span className="font-display text-xl leading-none tracking-tight">TaskFlow</span>
    </span>
  );
}
