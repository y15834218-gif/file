import type { TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        "min-h-24 w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-fg",
        "placeholder:text-muted focus-visible:border-pine",
        className,
      )}
      {...props}
    />
  );
}
