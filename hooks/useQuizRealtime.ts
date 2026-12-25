"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { supabaseClient } from "@/lib/supabase";
import type { QuizStatePayload } from "@/lib/types";

export function useQuizRealtime(joinCode: string | null) {
  const [state, setState] = useState<QuizStatePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const fetchingRef = useRef(false);

  const fetchState = useCallback(async () => {
    if (!joinCode || fetchingRef.current) return;
    fetchingRef.current = true;
    try {
      const res = await fetch(
        `/api/quiz/state?code=${encodeURIComponent(joinCode)}`,
        {
          cache: "no-store",
        },
      );
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.error || "Quiz session unavailable");
        return;
      }
      const data: QuizStatePayload = await res.json();
      setClockOffsetMs(new Date(data.serverTime).getTime() - Date.now());
      setState(data);
      setError(null);
    } catch {
      setError("Connection interrupted. Retrying...");
    } finally {
      setLoading(false);
      fetchingRef.current = false;
    }
  }, [joinCode]);

  useEffect(() => {
    if (!joinCode) return;
    fetchState();

    const channel = supabaseClient
      .channel(`quiz:${joinCode.toUpperCase()}`)
      .on("broadcast", { event: "*" }, () => {
        fetchState();
      })
      .subscribe((status) => {
        setConnected(status === "SUBSCRIBED");
      });

    // Periodic reconciliation safeguard for dropped packets
    const interval = setInterval(fetchState, 6000);

    return () => {
      clearInterval(interval);
      supabaseClient.removeChannel(channel);
    };
  }, [joinCode, fetchState]);

  return {
    state,
    loading,
    error,
    connected,
    clockOffsetMs,
    refetch: fetchState,
  };
}
