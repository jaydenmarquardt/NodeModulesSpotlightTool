"use client";

import { cn } from "@/lib/utils";

type StatusTone = "positive" | "negative";

type StatusPillProps = {
  label: string;
  tone: StatusTone;
};

const toneClasses: Record<StatusTone, string> = {
  positive: "border-success/60 bg-success/10 text-success",
  negative: "border-danger/60 bg-danger/10 text-danger",
};

export function StatusPill({ label, tone }: StatusPillProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold tracking-wide",
        toneClasses[tone]
      )}
    >
      <span className="h-2 w-2 rounded-full bg-current" aria-hidden />
      {label}
    </span>
  );
}
