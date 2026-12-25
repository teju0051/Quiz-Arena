"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import Swal from "sweetalert2";
import {
  Clock,
  Pause,
  Play,
  SkipForward,
  Lock,
  Power,
  CheckCircle2,
  XCircle,
  TimerOff,
  Loader2,
  ShieldAlert,
  Users,
  PauseCircle,
  Trophy,
  Zap,
} from "lucide-react";
import { useQuizRealtime } from "@/hooks/useQuizRealtime";
import { useQuizTimer } from "@/hooks/useQuizTimer";
import { LiveScoreboard } from "@/components/LiveScoreboard";
import { ConnectionStatus } from "@/components/ConnectionStatus";
import type { AnswerOptionKey } from "@/lib/types";

const HEADER_LOGO_URL =
  "https://image2url.com/r2/default/images/1774017661157-2d5d8e90-5296-409d-8cbe-26f20f6dca57.png";

const CHAMFER_SM =
  "polygon(10px 0, 100% 0, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0 100%, 0 10px)";
const CHAMFER_MD =
  "polygon(18px 0, 100% 0, 100% calc(100% - 18px), calc(100% - 18px) 100%, 0 100%, 0 18px)";

function LiveQuizContent() {
  const router = useRouter();
  const params = useSearchParams();
  const code = params.get("code")?.toUpperCase() ?? null;

  const { state, loading, error, connected, clockOffsetMs, refetch } =
    useQuizRealtime(code);

  const [submittingAns, setSubmittingAns] = useState(false);
  const [controlBusy, setControlBusy] = useState(false);
  const [showMobileScores, setShowMobileScores] = useState(false);

  const lockedQuestionRef = useRef<string | null>(null);
  const advancedQuestionRef = useRef<string | null>(null);

  const sendControl = useCallback(
    async (action: string): Promise<boolean> => {
      if (!code) return false;
      setControlBusy(true);
      try {
        const res = await fetch("/api/quiz/control", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ join_code: code, action }),
        });
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          console.error(`Control action "${action}" failed:`, errData);
          return false;
        }
        await refetch();
        return true;
      } finally {
        setControlBusy(false);
      }
    },
    [code, refetch],
  );

  const currentQuestionKey = state
    ? `${state.session.id}:${state.session.current_question_index}`
    : null;

  const triggerLockAndReveal = useCallback(async () => {
    if (
      state?.role !== "host" ||
      state.session.status !== "active" ||
      !currentQuestionKey ||
      lockedQuestionRef.current === currentQuestionKey
    ) {
      return;
    }
    lockedQuestionRef.current = currentQuestionKey;
    const ok = await sendControl("lock_and_reveal");
    if (!ok) {
      lockedQuestionRef.current = null;
    }
  }, [state?.role, state?.session.status, currentQuestionKey, sendControl]);

  const noop = useCallback(() => {}, []);

  // Use useQuizTimer strictly for display — never for early auto-locking
  const secondsLeft = useQuizTimer(
    state?.session.current_question_deadline ?? null,
    state?.session.paused_remaining_ms ?? null,
    clockOffsetMs,
    state?.session.status === "paused",
    noop,
  );

  // Trigger lock_and_reveal strictly when the real server deadline expires
  useEffect(() => {
    if (
      state?.role !== "host" ||
      state.session.status !== "active" ||
      !state.session.current_question_deadline ||
      !currentQuestionKey
    ) {
      return;
    }

    const deadlineMs = new Date(
      state.session.current_question_deadline,
    ).getTime();
    const msLeft = Math.max(0, deadlineMs - (Date.now() + clockOffsetMs));

    const timer = setTimeout(() => {
      triggerLockAndReveal();
    }, msLeft + 200);

    return () => clearTimeout(timer);
  }, [
    state?.role,
    state?.session.status,
    state?.session.current_question_deadline,
    clockOffsetMs,
    currentQuestionKey,
    triggerLockAndReveal,
  ]);

  // Auto-advance to next question after the 5-second reveal window
  useEffect(() => {
    if (
      state?.role !== "host" ||
      state.session.status !== "revealing" ||
      !currentQuestionKey
    ) {
      return;
    }

    const msLeft = state.session.reveal_ends_at
      ? Math.max(
          0,
          new Date(state.session.reveal_ends_at).getTime() -
            (Date.now() + clockOffsetMs),
        )
      : 5000;

    const timer = setTimeout(async () => {
      if (advancedQuestionRef.current !== currentQuestionKey) {
        advancedQuestionRef.current = currentQuestionKey;
        const ok = await sendControl("next_question");
        if (!ok) {
          advancedQuestionRef.current = null;
        }
      }
    }, msLeft);

    return () => clearTimeout(timer);
  }, [
    state?.role,
    state?.session.status,
    state?.session.reveal_ends_at,
    clockOffsetMs,
    currentQuestionKey,
    sendControl,
  ]);

  useEffect(() => {
    if (!state || !code) return;
    if (state.session.status === "waiting") {
      router.replace(`/waitingroom?code=${encodeURIComponent(code)}`);
    } else if (state.session.status === "completed") {
      router.replace(`/scoreboard?code=${encodeURIComponent(code)}`);
    }
  }, [state, code, router]);

  const submitAttendeeAnswer = async (option: AnswerOptionKey) => {
    if (
      !code ||
      submittingAns ||
      state?.myLockedAnswer ||
      state?.session.status !== "active"
    ) {
      return;
    }

    setSubmittingAns(true);
    try {
      const res = await fetch("/api/quiz/answer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ join_code: code, selected_answer: option }),
      });

      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        Swal.fire({
          title: "Answer Not Recorded",
          text:
            d.error || "Time expired or your team already locked in an answer.",
          icon: "info",
          background: "#0b0d12",
          color: "#ffffff",
          confirmButtonColor: "#f59e0b",
        });
      }
      await refetch();
    } finally {
      setSubmittingAns(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#050609] text-zinc-400">
        <Loader2 className="h-8 w-8 animate-spin text-amber-400" />
        <p className="font-mono text-xs font-bold uppercase tracking-widest text-amber-400">
          Connecting to Live Quiz Arena...
        </p>
      </div>
    );
  }

  if (error || !state || !code) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#050609] p-6 text-center text-white">
        <div
          style={{ clipPath: CHAMFER_MD }}
          className="max-w-md border border-rose-500/40 bg-[#0b0d14] p-8"
        >
          <ShieldAlert className="mx-auto mb-3 h-10 w-10 text-rose-500" />
          <h2 className="text-lg font-black uppercase italic text-white">
            {error || "Quiz session is no longer active"}
          </h2>
          <button
            onClick={() => router.push("/")}
            style={{ clipPath: CHAMFER_SM }}
            className="mt-6 bg-amber-400 px-6 py-3 text-xs font-black uppercase tracking-wider text-black transition hover:bg-amber-300"
          >
            Return to Home
          </button>
        </div>
      </div>
    );
  }

  if (state.session.status === "cancelled") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#050609] p-6 text-center text-white">
        <div
          style={{ clipPath: CHAMFER_MD }}
          className="max-w-md border border-amber-500/40 bg-[#0b0d14] p-8"
        >
          <ShieldAlert className="mx-auto mb-3 h-10 w-10 text-amber-400" />
          <h2 className="text-xl font-black uppercase italic text-white">
            Quiz Session Cancelled
          </h2>
          <p className="mt-2 text-xs text-zinc-400">
            The host has closed this quiz session.
          </p>
          <button
            onClick={() => router.push("/")}
            style={{ clipPath: CHAMFER_SM }}
            className="mt-6 bg-amber-400 px-6 py-3 text-xs font-black uppercase tracking-wider text-black transition hover:bg-amber-300"
          >
            Back to Home
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // A. HOST INTERFACE
  // =========================================================================
  if (state.role === "host") {
    const q = state.currentQuestion;
    const isRevealing = state.session.status === "revealing";
    const isPaused = state.session.status === "paused";
    const answeredCount = state.answeredTeamIds?.length ?? 0;
    const totalTeams = state.teams.length;

    const options: { key: AnswerOptionKey; text: string }[] = q
      ? [
          { key: "A", text: q.option_a },
          { key: "B", text: q.option_b },
          { key: "C", text: q.option_c },
          { key: "D", text: q.option_d },
        ]
      : [];

    return (
      <div className="flex min-h-screen flex-col bg-[#050609] text-white selection:bg-amber-400 selection:text-black">
        <header className="sticky top-0 z-40 w-full bg-[#050609]/92 backdrop-blur-md">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-3.5 sm:px-8">
            <div className="flex items-center gap-4">
              <Link href="/" className="flex items-center">
                <img
                  src={HEADER_LOGO_URL}
                  alt="Logo"
                  className="h-9 w-auto object-contain"
                />
              </Link>
              <div className="hidden h-6 w-px bg-zinc-800 sm:block" />
              <div>
                <h1 className="text-sm font-black uppercase italic tracking-wider text-white sm:text-base">
                  {state.session.title}
                </h1>
                <div className="flex items-center gap-3 font-mono text-[11px] font-bold text-zinc-400">
                  <span className="text-amber-400">
                    Q
                    {String(state.session.current_question_index + 1).padStart(
                      2,
                      "0",
                    )}{" "}
                    / {String(state.session.total_questions).padStart(2, "0")}
                  </span>
                  <span>•</span>
                  <span className="inline-flex items-center gap-1 text-zinc-300">
                    <Users className="h-3.5 w-3.5 text-amber-400" />{" "}
                    {answeredCount}/{totalTeams} Locked In
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <motion.div
                key={isRevealing ? "reveal" : secondsLeft}
                initial={{ scale: 1.08 }}
                animate={{ scale: 1 }}
                style={{ clipPath: CHAMFER_SM }}
                className={`flex items-center gap-2 px-4 py-2 font-mono text-xl font-black tabular-nums sm:text-2xl ${
                  isRevealing
                    ? "bg-emerald-500 text-black"
                    : isPaused
                      ? "bg-amber-400 text-black"
                      : secondsLeft <= 5
                        ? "animate-pulse bg-rose-600 text-white shadow-[0_0_25px_rgba(225,29,72,0.55)]"
                        : "border border-amber-400/50 bg-[#0b0d14] text-amber-400"
                }`}
              >
                <Clock className="h-5 w-5" />
                {isRevealing
                  ? "REVEAL"
                  : isPaused
                    ? `PAUSED (${secondsLeft}s)`
                    : `${secondsLeft}s`}
              </motion.div>

              <button
                onClick={() => setShowMobileScores((prev) => !prev)}
                className="inline-flex items-center gap-1.5 border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-bold text-zinc-200 lg:hidden"
              >
                <Trophy className="h-3.5 w-3.5 text-amber-400" />
                {showMobileScores ? "Hide Scores" : "Scores"}
              </button>

              <ConnectionStatus connected={connected} />
            </div>
          </div>
        </header>

        <main className="mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 gap-6 px-5 py-6 sm:px-8 lg:grid-cols-12">
          <div className="flex flex-col justify-between gap-6 lg:col-span-8">
            <AnimatePresence mode="wait">
              {q && (
                <motion.div
                  key={q.id}
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -18 }}
                  transition={{ duration: 0.28 }}
                  style={{ clipPath: CHAMFER_MD }}
                  className="space-y-6 border border-zinc-800 bg-[#0b0d14] p-6 sm:p-8"
                >
                  {isRevealing && (
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                      <motion.div
                        initial={{ width: "100%" }}
                        animate={{ width: "0%" }}
                        transition={{ duration: 5, ease: "linear" }}
                        className="h-full bg-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.8)]"
                      />
                    </div>
                  )}

                  <div className="rounded-xl border border-amber-500/30 bg-black/80 p-6 sm:p-8">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs font-black uppercase tracking-widest text-amber-400">
                        QUESTION {String(q.question_number).padStart(2, "0")} OF{" "}
                        {String(state.session.total_questions).padStart(2, "0")}
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 border border-amber-400/40 bg-amber-400/15 px-2.5 py-1 font-mono text-[10px] font-black uppercase text-amber-300">
                          <Zap className="h-3 w-3" /> 1ST CORRECT ONLY WINS PTS
                        </span>
                        <span className="border border-zinc-800 bg-zinc-900 px-2.5 py-1 font-mono text-[11px] font-bold text-zinc-300">
                          +{state.session.positive_marks} / -
                          {state.session.negative_marks}
                        </span>
                      </div>
                    </div>

                    <h2 className="mt-4 text-2xl font-black leading-snug text-white sm:text-3xl">
                      {q.question_text}
                    </h2>

                    {q.image_url && (
                      <div className="mt-5 overflow-hidden rounded-xl border border-zinc-800 bg-black/50 p-2">
                        <img
                          src={q.image_url}
                          alt="Question illustration"
                          className="mx-auto max-h-60 w-auto object-contain"
                        />
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {options.map((opt) => {
                      const isCorrect =
                        isRevealing && q.correct_answer === opt.key;
                      const teamCount =
                        state.answerDistribution?.[opt.key] ?? 0;

                      return (
                        <motion.div
                          key={opt.key}
                          animate={isCorrect ? { scale: [1, 1.03, 1] } : {}}
                          transition={{ duration: 0.4 }}
                          style={{ clipPath: CHAMFER_SM }}
                          className={`flex items-center justify-between border-2 px-5 py-4 transition-colors ${
                            isCorrect
                              ? "border-emerald-400 bg-emerald-500/20 text-emerald-200 shadow-[0_0_25px_rgba(16,185,129,0.25)]"
                              : isRevealing
                                ? "border-zinc-800/60 bg-black/30 text-zinc-600"
                                : "border-zinc-800 bg-black/60 text-white"
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-3.5">
                            <span
                              className={`flex h-10 w-10 shrink-0 items-center justify-center font-mono text-sm font-black ${
                                isCorrect
                                  ? "bg-emerald-400 text-black"
                                  : isRevealing
                                    ? "bg-zinc-900 text-zinc-600"
                                    : "bg-amber-400 text-black"
                              }`}
                            >
                              {opt.key}
                            </span>
                            <span className="break-words text-base font-bold">
                              {opt.text}
                            </span>
                          </div>

                          {isRevealing && (
                            <span
                              className={`ml-2 shrink-0 px-2.5 py-0.5 font-mono text-xs font-black ${
                                isCorrect
                                  ? "bg-emerald-400 text-black"
                                  : "bg-zinc-900 text-zinc-400"
                              }`}
                            >
                              {teamCount} {teamCount === 1 ? "team" : "teams"}
                            </span>
                          )}
                        </motion.div>
                      );
                    })}
                  </div>

                  {isRevealing && q.explanation && (
                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-5 py-3.5 text-sm text-emerald-200"
                    >
                      <span className="font-black uppercase tracking-wider text-emerald-400">
                        Explanation:{" "}
                      </span>
                      {q.explanation}
                    </motion.div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            <div
              style={{ clipPath: CHAMFER_MD }}
              className="flex flex-wrap items-center justify-between gap-3 border border-zinc-800 bg-[#0b0d14] px-5 py-4"
            >
              <div className="flex flex-wrap items-center gap-2.5">
                {state.session.status === "active" && (
                  <>
                    <button
                      disabled={controlBusy}
                      onClick={() => triggerLockAndReveal()}
                      style={{ clipPath: CHAMFER_SM }}
                      className="inline-flex items-center gap-1.5 bg-amber-400 px-4 py-2.5 text-xs font-black uppercase tracking-wider text-black transition hover:bg-amber-300 disabled:opacity-50"
                    >
                      <Lock className="h-4 w-4" /> Reveal Answer Now
                    </button>
                    <button
                      disabled={controlBusy}
                      onClick={() => sendControl("pause")}
                      style={{ clipPath: CHAMFER_SM }}
                      className="inline-flex items-center gap-1.5 border border-zinc-700 bg-zinc-900 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-zinc-200 transition hover:border-amber-400 disabled:opacity-50"
                    >
                      <Pause className="h-4 w-4" /> Pause Timer
                    </button>
                  </>
                )}

                {isPaused && (
                  <button
                    disabled={controlBusy}
                    onClick={() => sendControl("resume")}
                    style={{ clipPath: CHAMFER_SM }}
                    className="inline-flex items-center gap-1.5 bg-emerald-500 px-5 py-2.5 text-xs font-black uppercase tracking-wider text-black transition hover:bg-emerald-400 disabled:opacity-50"
                  >
                    <Play className="h-4 w-4 fill-current" /> Resume Quiz
                  </button>
                )}

                {isRevealing && (
                  <button
                    disabled={controlBusy}
                    onClick={async () => {
                      if (currentQuestionKey)
                        advancedQuestionRef.current = currentQuestionKey;
                      const ok = await sendControl("next_question");
                      if (!ok) advancedQuestionRef.current = null;
                    }}
                    style={{ clipPath: CHAMFER_SM }}
                    className="inline-flex items-center gap-1.5 bg-amber-400 px-5 py-2.5 text-xs font-black uppercase tracking-wider text-black transition hover:bg-amber-300 disabled:opacity-50"
                  >
                    <SkipForward className="h-4 w-4" /> Next Question
                  </button>
                )}
              </div>

              <button
                disabled={controlBusy}
                onClick={async () => {
                  const res = await Swal.fire({
                    title: "END QUIZ NOW?",
                    text: "All teams will immediately move to the final podium & scoreboard.",
                    icon: "warning",
                    background: "#0b0d12",
                    color: "#ffffff",
                    showCancelButton: true,
                    confirmButtonColor: "#e11d48",
                    cancelButtonColor: "#27272a",
                    confirmButtonText: "YES, END QUIZ",
                  });
                  if (res.isConfirmed) sendControl("end");
                }}
                style={{ clipPath: CHAMFER_SM }}
                className="inline-flex items-center gap-1.5 border border-rose-500/40 bg-rose-500/15 px-4 py-2.5 text-xs font-black uppercase tracking-wider text-rose-400 transition hover:bg-rose-500/25 disabled:opacity-50"
              >
                <Power className="h-4 w-4" /> End Quiz
              </button>
            </div>
          </div>

          <div
            className={`${showMobileScores ? "block" : "hidden"} text-slate-900 lg:col-span-4 lg:block`}
          >
            <LiveScoreboard
              teams={state.teams}
              answeredTeamIds={state.answeredTeamIds}
            />
          </div>
        </main>

        <footer className="w-full border-t border-zinc-800 bg-[#030406] px-6 py-5">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-3 font-mono text-xs font-bold uppercase tracking-widest text-zinc-500">
            <span>Designed and Developed by</span>
            <span className="inline-flex items-center rounded-md bg-white px-2.5 py-1">
              <img
                src="https://teju0051.github.io/Assets/zentehc-remove-bg.png"
                alt="Zen-Tech Logo"
                className="h-5 w-auto object-contain"
              />
            </span>
          </div>
        </footer>
      </div>
    );
  }

  // =========================================================================
  // B. ATTENDEE INTERFACE (FIRST-CORRECT-ONLY FEEDBACK)
  // =========================================================================
  const myTeam = state.myTeam;
  const locked = state.myLockedAnswer;
  const reveal = state.myReveal;
  const isRevealing = state.session.status === "revealing";
  const isPaused = state.session.status === "paused";

  const isCorrectButLate =
    Boolean(reveal?.is_correct) && (reveal?.points_awarded ?? 0) === 0;

  return (
    <div className="flex min-h-screen flex-col bg-[#050609] text-white selection:bg-amber-400 selection:text-black">
      <header className="flex items-center justify-between px-5 py-4 sm:px-8">
        <div className="min-w-0 pr-3">
          <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-zinc-500">
            YOUR SQUAD
          </p>
          <p className="truncate text-base font-black uppercase italic text-white">
            {myTeam?.team_name ?? "Team Device"}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-zinc-500">
            POINTS
          </p>
          <motion.p
            key={myTeam?.total_score}
            initial={{ scale: 1.3, color: "#34d399" }}
            animate={{ scale: 1, color: "#fbbf24" }}
            className="font-mono text-2xl font-black tabular-nums text-amber-400"
          >
            {myTeam?.total_score ?? 0}
          </motion.p>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-5 py-4">
        <div className="mb-6 flex w-full flex-col items-center text-center">
          <div className="flex items-center gap-2.5">
            <span className="border border-zinc-800 bg-[#0b0d14] px-3.5 py-1.5 font-mono text-xs font-black text-zinc-300">
              Q{state.session.current_question_index + 1} /{" "}
              {state.session.total_questions}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 font-mono text-xs font-black ${
                isRevealing
                  ? "bg-emerald-500 text-black"
                  : isPaused
                    ? "bg-amber-400 text-black"
                    : secondsLeft <= 5
                      ? "animate-pulse bg-rose-600 text-white"
                      : "bg-amber-400 text-black"
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
              {isRevealing ? "REVEAL" : isPaused ? "PAUSED" : `${secondsLeft}s`}
            </span>
          </div>

          <p className="mt-4 text-sm font-medium text-zinc-400">
            Be the <strong className="text-amber-400">first squad</strong> to
            lock the right answer to win points!
          </p>
        </div>

        {isPaused && (
          <div className="mb-5 flex w-full items-center justify-center gap-2 border border-amber-500/40 bg-amber-400/15 px-4 py-3 text-sm font-bold text-amber-300">
            <PauseCircle className="h-5 w-5" /> Quiz paused by host. Please
            wait...
          </div>
        )}

        <div className="grid w-full grid-cols-2 gap-4">
          {(["A", "B", "C", "D"] as AnswerOptionKey[]).map((opt) => {
            const isSelected = locked === opt;
            let buttonStyle =
              "border-zinc-700 bg-[#0b0d14] text-white hover:border-amber-400 hover:text-amber-300 active:bg-amber-400 active:text-black";

            if (isRevealing && reveal) {
              if (opt === reveal.correct_answer) {
                buttonStyle =
                  "border-emerald-400 bg-emerald-500 text-black shadow-[0_0_30px_rgba(16,185,129,0.45)]";
              } else if (isSelected && !reveal.is_correct) {
                buttonStyle = "border-rose-500 bg-rose-600 text-white";
              } else {
                buttonStyle = "border-zinc-900 bg-black/50 text-zinc-700";
              }
            } else if (isSelected) {
              buttonStyle =
                "border-amber-400 bg-amber-400 text-black shadow-[0_0_25px_rgba(245,158,11,0.4)]";
            } else if (locked || state.session.status !== "active") {
              buttonStyle = "border-zinc-900 bg-black/50 text-zinc-700";
            }

            return (
              <motion.button
                key={opt}
                whileTap={{ scale: 0.94 }}
                disabled={
                  Boolean(locked) ||
                  state.session.status !== "active" ||
                  submittingAns
                }
                onClick={() => submitAttendeeAnswer(opt)}
                style={{ clipPath: CHAMFER_MD }}
                className={`flex h-28 select-none items-center justify-center border-2 font-mono text-4xl font-black transition-colors sm:h-32 ${buttonStyle}`}
              >
                {opt}
              </motion.button>
            );
          })}
        </div>

        {/* Feedback / Reveal Banner */}
        <div className="mt-6 min-h-[84px] w-full">
          {!isRevealing && locked && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              style={{ clipPath: CHAMFER_SM }}
              className="border border-amber-500/40 bg-amber-400/10 px-4 py-3.5 text-center text-sm font-bold text-amber-300"
            >
              Locked in Option {locked}!
              <p className="mt-0.5 text-xs font-medium text-zinc-400">
                Waiting for the host to reveal the answer...
              </p>
            </motion.div>
          )}

          {isRevealing && reveal && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              style={{ clipPath: CHAMFER_SM }}
              className={`flex flex-col items-center justify-center border px-4 py-3.5 text-center text-sm font-black ${
                reveal.timed_out
                  ? "border-amber-500/40 bg-amber-500/15 text-amber-300"
                  : isCorrectButLate
                    ? "border-amber-400/50 bg-amber-400/15 text-amber-300"
                    : reveal.is_correct
                      ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                      : "border-rose-500/40 bg-rose-500/15 text-rose-300"
              }`}
            >
              <div className="flex items-center gap-2">
                {reveal.timed_out ? (
                  <>
                    <TimerOff className="h-5 w-5" />
                    <span>TIME UP!</span>
                  </>
                ) : isCorrectButLate ? (
                  <>
                    <Clock className="h-5 w-5" />
                    <span>CORRECT — TOO LATE!</span>
                  </>
                ) : reveal.is_correct ? (
                  <>
                    <CheckCircle2 className="h-5 w-5" />
                    <span>
                      FASTEST CORRECT! Option {reveal.selected_answer}
                    </span>
                  </>
                ) : (
                  <>
                    <XCircle className="h-5 w-5" />
                    <span>
                      WRONG (Picked {reveal.selected_answer} • Correct:{" "}
                      {reveal.correct_answer})
                    </span>
                  </>
                )}
              </div>
              <span className="mt-1 font-mono text-xs font-black uppercase">
                {isCorrectButLate
                  ? "+0 POINTS • ANOTHER SQUAD ANSWERED FIRST"
                  : reveal.points_awarded >= 0
                    ? `+${reveal.points_awarded} POINTS`
                    : `${reveal.points_awarded} POINTS`}
              </span>
            </motion.div>
          )}
        </div>
      </main>

      <footer className="w-full border-t border-zinc-800 bg-[#030406] px-6 py-5">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-3 font-mono text-xs font-bold uppercase tracking-widest text-zinc-500">
          <span>Designed and Developed by</span>
          <span className="inline-flex items-center rounded-md bg-white px-2.5 py-1">
            <img
              src="https://teju0051.github.io/Assets/zentehc-remove-bg.png"
              alt="Zen-Tech Logo"
              className="h-5 w-auto object-contain"
            />
          </span>
        </div>
      </footer>
    </div>
  );
}

export default function LiveQuizPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#050609] text-amber-400">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      }
    >
      <LiveQuizContent />
    </Suspense>
  );
}
