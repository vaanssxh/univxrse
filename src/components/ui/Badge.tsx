"use client";

import { forwardRef, type HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: "default" | "success" | "warning" | "error" | "info" | "accent" | "muted";
  size?: "sm" | "md" | "lg";
  dot?: boolean;
}

const Badge = forwardRef<HTMLSpanElement, BadgeProps>(
  (
    {
      className,
      variant = "default",
      size = "md",
      dot = false,
      children,
      ...props
    },
    ref
  ) => {
    const baseStyles = "inline-flex items-center gap-1.5 font-sans font-medium rounded-[4px] border";

    const variantStyles = {
      default:
        "bg-[--color-card-background] text-[--color-primary-text] border-[--color-border]",
      success:
        "bg-[--color-success]/15 text-[--color-success] border-[--color-success]/30",
      warning:
        "bg-[--color-warning]/15 text-[--color-warning] border-[--color-warning]/30",
      error:
        "bg-[--color-error]/15 text-[--color-error] border-[--color-error]/30",
      info:
        "bg-[--color-info]/15 text-[--color-info] border-[--color-info]/30",
      accent:
        "bg-[--color-primary-accent]/15 text-[--color-primary-accent] border-[--color-primary-accent]/30",
      muted:
        "bg-[--color-background] text-[--color-muted-text] border-[--color-border-soft]",
    };

    const sizeStyles = {
      sm: "px-2 py-0.5 text-[10px] gap-1",
      md: "px-2.5 py-1 text-xs gap-1.5",
      lg: "px-3 py-1.5 text-sm gap-2",
    };

    const dotStyles = {
      sm: "w-1.5 h-1.5",
      md: "w-2 h-2",
      lg: "w-2.5 h-2.5",
    };

    const variantDotColors = {
      default: "bg-[--color-muted-text]",
      success: "bg-[--color-success]",
      warning: "bg-[--color-warning]",
      error: "bg-[--color-error]",
      info: "bg-[--color-info]",
      accent: "bg-[--color-primary-accent]",
      muted: "bg-[--color-border]",
    };

    return (
      <span
        ref={ref}
        className={cn(baseStyles, variantStyles[variant], sizeStyles[size], className)}
        {...props}
      >
        {dot && (
          <span
            className={cn("rounded-full", dotStyles[size], variantDotColors[variant])}
            aria-hidden="true"
          />
        )}
        {children}
      </span>
    );
  }
);

Badge.displayName = "Badge";

export { Badge };