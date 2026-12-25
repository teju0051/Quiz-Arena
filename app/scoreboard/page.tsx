"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Trophy,
  Medal,
  Clock,
  CheckCircle2,
  XCircle,
  MinusCircle,
  Loader2,
  Crown,
} from "lucide-react";
import { useQuizRealtime } from "@/hooks/useQuizRealtime";
import type { TeamSummary } from "@/lib/types";

const HOST_REDIRECT_URL = "https://zen-tech.vercel.app/login";

const HEADER_LOGO_URL =
  "https://image2url.com/r2/default/images/1774017661157-2d5d8e90-5296-409d-8cbe-26f20f6dca57.png";

const CHAMFER_SM =
  "polygon(10px 0, 100% 0, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0 100%, 0 10px)";
const CHAMFER_MD =
  "polygon(18px 0, 100% 0, 100% calc(100% - 18px), calc(100% - 18px) 100%, 0 100%, 0 18px)";

interface FinalSnapshot {
  role: "host" | "attendee";
  title: string;
  teams: TeamSummary[];
  completedAt: string;
}

function ScoreboardContent() {
  const params = useSearchParams();
  const code = params.get("code")?.toUpperCase() ?? null;

  const [snapshot, setSnapshot] = useState<FinalSnapshot | null>(null);
  const [secondsRemaining, setSecondsRemaining] = useState(30);
  const [sessionEnded, setSessionEnded] = useState(false);
  const cleanupFiredRef = useRef(false);

  // Stop Realtime & polling once session ends and DB records are deleted
  const { state, clockOffsetMs } = useQuizRealtime(sessionEnded ? null : code);

  // Capture immutable final leaderboard snapshot for post-cleanup viewing
  useEffect(() => {
    if (state && !snapshot) {
      setSnapshot({
        role: state.role,
        title: state.session.title,
        teams: state.teams,
        completedAt: state.session.completed_at ?? new Date().toISOString(),
      });
    }
  }, [state, snapshot]);

  // 30-second countdown + role-based transition & temporary data cleanup
  useEffect(() => {
    if (!snapshot) return;

    const endMs = new Date(snapshot.completedAt).getTime() + 30000;

    const tick = async () => {
      const serverNow = Date.now() + clockOffsetMs;
      const left = Math.max(0, Math.ceil((endMs - serverNow) / 1000));
      setSecondsRemaining(left);

      if (left === 0 && !cleanupFiredRef.current) {
        cleanupFiredRef.current = true;
        setSessionEnded(true);

        if (snapshot.role === "host" && code) {
          // Purge temporary quiz data, invalidate host cookie, then redirect host ONLY
          await fetch("/api/quiz/control", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ join_code: code, action: "cleanup" }),
          }).catch(() => {});

          window.location.href = HOST_REDIRECT_URL;
        }
      }
    };

    tick();
    const interval = setInterval(tick, 500);
    return () => clearInterval(interval);
  }, [snapshot, clockOffsetMs, code]);

  if (!snapshot) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#050609] text-zinc-400">
        <Loader2 className="h-8 w-8 animate-spin text-amber-400" />
        <p className="font-mono text-xs font-bold uppercase tracking-widest text-amber-400">
          Finalizing scores and rankings...
        </p>
      </div>
    );
  }

  const first = snapshot.teams[0];
  const second = snapshot.teams[1];
  const third = snapshot.teams[2];

  // Visual podium order on desktop: 2nd (left), 1st (center elevated), 3rd (right)
  const podiumEntries = [
    second ? { team: second, rank: 2 } : null,
    first ? { team: first, rank: 1 } : null,
    third ? { team: third, rank: 3 } : null,
  ].filter(Boolean) as { team: TeamSummary; rank: 1 | 2 | 3 }[];

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-hidden bg-[#050609] text-white selection:bg-amber-400 selection:text-black">
      {/* Ambient Championship Glows */}
      <div className="pointer-events-none fixed left-1/2 top-0 z-0 h-[360px] w-[720px] -translate-x-1/2 rounded-full bg-amber-500/15 blur-[140px]" />

      {/* BORDERLESS TOURNAMENT HEADER */}
      <header className="relative z-20 w-full px-5 py-4 sm:px-8">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <Link href="/" className="flex items-center">
            <img
              src={HEADER_LOGO_URL}
              alt="Logo"
              className="h-9 w-auto object-contain"
            />
          </Link>
          <span className="border border-amber-400/40 bg-amber-400/10 px-3 py-1 font-mono text-[11px] font-black uppercase tracking-widest text-amber-300">
            FINAL RESULTS
          </span>
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-5xl flex-1 px-5 py-8 sm:px-8">
        {/* Header & 30-Second Transition Banner */}
        <motion.div
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-3 text-center"
        >
          <span className="inline-flex items-center gap-2 border border-amber-400/40 bg-amber-400/15 px-4 py-1.5 font-mono text-xs font-black uppercase tracking-[0.22em] text-amber-300">
            <Trophy className="h-4 w-4 text-amber-400" /> QUIZ COMPLETED!
          </span>

          <h1 className="text-3xl font-black uppercase italic tracking-tight text-white sm:text-5xl">
            {snapshot.title}
          </h1>

          <p className="text-sm font-medium text-zinc-400 sm:text-base">
            Congratulations to all participating squads.
          </p>

          <div className="pt-3">
            {!sessionEnded ? (
              <span
                style={{ clipPath: CHAMFER_SM }}
                className="inline-flex items-center gap-2.5 border border-amber-400/40 bg-[#0b0d14] px-6 py-3 font-mono text-sm font-black text-amber-300 shadow-[0_0_25px_rgba(245,158,11,0.2)]"
              >
                <Clock className="h-4 w-4 text-amber-400" />
                {snapshot.role === "host"
                  ? `Closing & clearing session in ${secondsRemaining}s`
                  : `Session closing in ${secondsRemaining}s`}
              </span>
            ) : snapshot.role === "attendee" ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                style={{ clipPath: CHAMFER_MD }}
                className="mx-auto max-w-md border border-emerald-500/40 bg-[#0b0d14] px-6 py-5"
              >
                <p className="text-base font-black uppercase italic text-emerald-400">
                  Thank you for participating!
                </p>
                <p className="mt-1 text-xs font-medium text-zinc-400">
                  Your quiz session has ended.
                </p>
              </motion.div>
            ) : (
              <span
                style={{ clipPath: CHAMFER_SM }}
                className="inline-flex items-center gap-2 bg-amber-400 px-6 py-3 font-mono text-xs font-black uppercase tracking-wider text-black"
              >
                <Loader2 className="h-4 w-4 animate-spin" /> Redirecting host...
              </span>
            )}
          </div>
        </motion.div>

        {/* Top 3 Championship Podium */}
        {podiumEntries.length > 0 && (
          <div className="mt-12 grid grid-cols-1 items-end gap-5 sm:grid-cols-3">
            {podiumEntries.map(({ team, rank }) => {
              const isWinner = rank === 1;
              return (
                <motion.div
                  key={team.id}
                  initial={{ opacity: 0, y: 28 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    delay: rank === 1 ? 0.1 : rank === 2 ? 0.25 : 0.35,
                  }}
                  style={{ clipPath: CHAMFER_MD }}
                  className={`flex flex-col items-center border p-6 text-center ${
                    isWinner
                      ? "order-first border-amber-400 bg-gradient-to-b from-amber-500/20 via-[#0d1018] to-[#0b0d14] shadow-[0_0_45px_rgba(245,158,11,0.25)] sm:order-none sm:py-10"
                      : "border-zinc-800 bg-[#0b0d14]"
                  }`}
                >
                  {isWinner ? (
                    <Crown className="mb-2 h-10 w-10 text-amber-400" />
                  ) : (
                    <Medal
                      className={`mb-2 h-9 w-9 ${
                        rank === 2 ? "text-zinc-300" : "text-orange-400"
                      }`}
                    />
                  )}

                  <span
                    className={`px-3 py-0.5 font-mono text-[11px] font-black uppercase tracking-wider ${
                      isWinner
                        ? "bg-amber-400 text-black"
                        : rank === 2
                          ? "bg-zinc-300 text-black"
                          : "bg-orange-400 text-black"
                    }`}
                  >
                    {rank === 1
                      ? "1st Place • Champion"
                      : rank === 2
                        ? "2nd Place"
                        : "3rd Place"}
                  </span>

                  <h2 className="mt-3 text-xl font-black uppercase italic text-white">
                    {team.team_name}
                  </h2>

                  <p className="mt-2 font-mono text-4xl font-black tabular-nums text-amber-400">
                    {team.total_score}
                    <span className="ml-1 text-xs font-bold uppercase text-zinc-400">
                      pts
                    </span>
                  </p>

                  <div className="mt-4 flex items-center gap-3 font-mono text-xs font-bold">
                    <span className="inline-flex items-center gap-1 text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" />{" "}
                      {team.correct_answers}
                    </span>
                    <span className="inline-flex items-center gap-1 text-rose-400">
                      <XCircle className="h-3.5 w-3.5" /> {team.wrong_answers}
                    </span>
                    <span className="inline-flex items-center gap-1 text-zinc-500">
                      <MinusCircle className="h-3.5 w-3.5" />{" "}
                      {team.unanswered_answers}
                    </span>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}

        {/* Complete Rankings Table */}
        <div
          style={{ clipPath: CHAMFER_MD }}
          className="mt-10 overflow-x-auto border border-zinc-800 bg-[#0b0d14]"
        >
          <table className="w-full text-left text-sm">
            <thead className="border-b border-zinc-800 bg-black/70 font-mono text-[11px] font-bold uppercase tracking-widest text-zinc-400">
              <tr>
                <th className="px-5 py-4">Rank</th>
                <th className="px-5 py-4">Team Name</th>
                <th className="px-5 py-4 text-center">Correct</th>
                <th className="px-5 py-4 text-center">Wrong</th>
                <th className="px-5 py-4 text-center">Skipped</th>
                <th className="px-5 py-4 text-right">Final Points</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/70">
              {snapshot.teams.map((team, idx) => (
                <tr
                  key={team.id}
                  className={
                    idx === 0
                      ? "bg-amber-400/10"
                      : "transition hover:bg-white/[0.02]"
                  }
                >
                  <td className="px-5 py-4 font-mono font-black">
                    <span
                      className={`inline-flex h-7 w-7 items-center justify-center text-xs ${
                        idx === 0
                          ? "bg-amber-400 text-black"
                          : idx === 1
                            ? "bg-zinc-300 text-black"
                            : idx === 2
                              ? "bg-orange-400 text-black"
                              : "bg-zinc-800 text-zinc-300"
                      }`}
                    >
                      #{idx + 1}
                    </span>
                  </td>
                  <td className="px-5 py-4 font-black uppercase italic text-white">
                    {team.team_name}
                  </td>
                  <td className="px-5 py-4 text-center font-mono font-bold text-emerald-400">
                    {team.correct_answers}
                  </td>
                  <td className="px-5 py-4 text-center font-mono font-bold text-rose-400">
                    {team.wrong_answers}
                  </td>
                  <td className="px-5 py-4 text-center font-mono font-bold text-zinc-500">
                    {team.unanswered_answers}
                  </td>
                  <td className="px-5 py-4 text-right font-mono text-lg font-black tabular-nums text-amber-400">
                    {team.total_score}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>

      {/* DARK FOOTER */}
      <footer className="relative z-10 mt-10 w-full border-t border-zinc-800 bg-[#030406] px-6 py-5">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-3 font-mono text-xs font-bold uppercase tracking-widest text-zinc-500">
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

export default function ScoreboardPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#050609] text-amber-400">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      }
    >
      <ScoreboardContent />
    </Suspense>
  );
}
