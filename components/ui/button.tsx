"use client";

import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
};

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "bg-sky-500 hover:bg-sky-400 text-white focus-visible:ring-sky-500/60",
  secondary:
    "bg-slate-800 hover:bg-slate-700 text-slate-100 focus-visible:ring-slate-600/60",
  ghost:
    "bg-transparent hover:bg-slate-800/60 text-slate-200 focus-visible:ring-slate-600/60 border border-slate-700",
  danger:
    "bg-rose-500 hover:bg-rose-400 text-white focus-visible:ring-rose-500/60",
};

const baseClasses =
  "inline-flex items-center justify-center rounded-md px-2 py-[4px] text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 disabled:cursor-not-allowed disabled:opacity-50";

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    { className, variant = "primary", type = "button", ...props }: ButtonProps,
    ref
  ) {
    return (
      <button
        ref={ref}
        className={cn(baseClasses, variantClasses[variant], className)}
        type={type}
        {...props}
      />
    );
  }
);

Button.displayName = "Button";
