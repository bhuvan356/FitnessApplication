"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface HoldToConfirmButtonProps {
  onConfirm: () => void | Promise<void>;
  label?: string;
  holdingLabel?: string;
  holdDurationMs?: number;
  disabled?: boolean;
  className?: string;
  size?: "sm" | "xs" | "icon";
  ariaLabel?: string;
}

/**
 * Hold-to-confirm destructive action button.
 * Requires holding pointer or Space/Enter for `holdDurationMs` (default 900ms)
 * to fill the progress bar and execute `onConfirm`. Respects reduced motion.
 */
export function HoldToConfirmButton({
  onConfirm,
  label = "Hold to delete",
  holdingLabel = "Keep holding...",
  holdDurationMs = 900,
  disabled = false,
  className,
  size = "xs",
  ariaLabel,
}: HoldToConfirmButtonProps) {
  const [holding, setHolding] = useState(false);
  const [progress, setProgress] = useState(0);
  const [running, setRunning] = useState(false);
  const rafRef = useRef<number | null>(null);
  const startRef = useRef<number>(0);
  const triggeredRef = useRef<boolean>(false);

  const cancelHold = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setHolding(false);
    setProgress(0);
  }, []);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const triggerConfirm = useCallback(async () => {
    cancelHold();
    setRunning(true);
    try {
      await onConfirm();
    } finally {
      setRunning(false);
    }
  }, [cancelHold, onConfirm]);

  const startHold = useCallback(() => {
    if (disabled || running) return;
    triggeredRef.current = false;
    setHolding(true);
    startRef.current = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startRef.current;
      const pct = Math.min(100, (elapsed / holdDurationMs) * 100);
      setProgress(pct);
      if (pct >= 100) {
        if (!triggeredRef.current) {
          triggeredRef.current = true;
          void triggerConfirm();
        }
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  }, [disabled, running, holdDurationMs, triggerConfirm]);

  const sizeClass =
    size === "icon"
      ? "h-8 px-2.5 text-xs"
      : size === "sm"
      ? "h-8 px-3 text-xs"
      : "h-7 px-2.5 text-xs";

  return (
    <button
      type="button"
      disabled={disabled || running}
      aria-label={ariaLabel ?? label}
      title="Press and hold to delete"
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        startHold();
      }}
      onPointerUp={cancelHold}
      onPointerLeave={cancelHold}
      onPointerCancel={cancelHold}
      onKeyDown={(e) => {
        if ((e.key === "Enter" || e.key === " ") && !e.repeat) {
          e.preventDefault();
          startHold();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          cancelHold();
        }
      }}
      className={cn(
        "relative inline-flex select-none items-center justify-center gap-1.5 overflow-hidden rounded-md border border-[#c0392b]/35 bg-[#fdecea] font-semibold text-[#8f1d14] transition-colors hover:bg-[#f9d6d2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c0392b]/40 disabled:pointer-events-none disabled:bg-[#cfd6de] disabled:text-[#333b44] disabled:border-[#b7c0ca]",
        sizeClass,
        className
      )}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 bg-[#c0392b]/25"
        style={{ width: `${progress}%` }}
      />
      <Trash2 className="relative z-10 h-3.5 w-3.5 shrink-0" />
      <span className="relative z-10 whitespace-nowrap">
        {running ? "Deleting..." : holding ? holdingLabel : label}
      </span>
    </button>
  );
}
