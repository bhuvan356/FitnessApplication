"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface SaveProgressButtonProps
  extends Omit<React.ComponentProps<typeof Button>, "children"> {
  saving: boolean;
  saved?: boolean;
  idleLabel: string;
  savingLabel?: string;
  savedLabel?: string;
  icon?: React.ReactNode;
}

/**
 * Button-to-progress transition on save: smoothly morphs from label to
 * animated progress bar + spinner while saving, then briefly shows a check.
 */
export function SaveProgressButton({
  saving,
  saved = false,
  idleLabel,
  savingLabel = "Saving...",
  savedLabel = "Saved",
  icon,
  className,
  disabled,
  ...props
}: SaveProgressButtonProps) {
  const [progress, setProgress] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (saving) {
      let current = 18;
      timerRef.current = setInterval(() => {
        current = Math.min(current + Math.max(3, (92 - current) * 0.22), 92);
        setProgress(Math.round(current));
      }, 90);
      return () => {
        if (timerRef.current) clearInterval(timerRef.current);
      };
    }

    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    return undefined;
  }, [saving]);

  const effectiveProgress = saving ? Math.max(progress, 18) : saved ? 100 : 0;

  return (
    <Button
      disabled={disabled || saving}
      className={cn("relative overflow-hidden transition-all", className)}
      {...props}
    >
      {(saving || saved) && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 bg-[#111111]/12 transition-[width] duration-150 ease-out"
          style={{ width: `${effectiveProgress}%` }}
        />
      )}
      <span className="relative z-10 inline-flex items-center gap-1.5">
        {saving ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>{savingLabel}</span>
          </>
        ) : saved ? (
          <>
            <Check className="h-4 w-4" />
            <span>{savedLabel}</span>
          </>
        ) : (
          <>
            {icon}
            <span>{idleLabel}</span>
          </>
        )}
      </span>
    </Button>
  );
}
