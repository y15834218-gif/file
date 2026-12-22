import type { InputHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm text-fg",
        "placeholder:text-muted focus-visible:border-pine",
        className,
      )}
      {...props}
    />
  );
}
