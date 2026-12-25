"use client";

import { useEffect, useState } from "react";

export function useQuizTimer(
  deadlineIso: string | null,
  pausedRemainingMs: number | null,
  clockOffsetMs: number,
  isPaused: boolean,
  onExpire?: () => void,
) {
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);

  useEffect(() => {
    if (isPaused && pausedRemainingMs !== null) {
      setRemainingSeconds(Math.ceil(pausedRemainingMs / 1000));
      return;
    }
    if (!deadlineIso) {
      setRemainingSeconds(0);
      return;
    }

    let expiredFired = false;
    const targetMs = new Date(deadlineIso).getTime();

    const tick = () => {
      const serverNow = Date.now() + clockOffsetMs;
      const diffMs = Math.max(0, targetMs - serverNow);
      setRemainingSeconds(Math.ceil(diffMs / 1000));

      if (diffMs === 0 && !expiredFired) {
        expiredFired = true;
        onExpire?.();
      }
    };

    tick();
    const timer = setInterval(tick, 200);
    return () => clearInterval(timer);
  }, [deadlineIso, pausedRemainingMs, clockOffsetMs, isPaused, onExpire]);

  return remainingSeconds;
}
