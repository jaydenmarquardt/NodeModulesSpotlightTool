"use client";

import { cn } from "@/lib/utils";

type MetricTone = "default" | "positive" | "negative";

type MetricCardProps = {
  label: string;
  value: string;
  secondary?: string;
  tone?: MetricTone;
  onClick?: () => void;
  active?: boolean;
  disabled?: boolean;
};

const toneClasses: Record<MetricTone, string> = {
  default: "border-slate-800/60",
  positive: "border-success/60",
  negative: "border-danger/60",
};

const valueToneClasses: Record<MetricTone, string> = {
  default: "text-slate-100",
  positive: "text-success",
  negative: "text-danger",
};

export function MetricCard({
  label,
  value,
  secondary,
  tone = "default",
  onClick,
  active = false,
  disabled = false,
}: MetricCardProps) {
  const baseClasses = cn(
    "rounded-lg border bg-slate-900/40 p-3 shadow-sm transition-all",
    toneClasses[tone],
    onClick &&
      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950",
    active && "border-sky-400 bg-sky-500/10",
    disabled && "cursor-not-allowed opacity-60"
  );

  const content = (
    <>
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
        {label}
      </p>
      <p className={cn("text-lg font-semibold", valueToneClasses[tone])}>
        {value}
      </p>
      {secondary ? <p className="text-xs text-slate-500">{secondary}</p> : null}
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        className={cn(baseClasses, "text-left")}
        onClick={onClick}
        disabled={disabled}
        aria-pressed={active}
      >
        {content}
      </button>
    );
  }

  return <div className={baseClasses}>{content}</div>;
}
