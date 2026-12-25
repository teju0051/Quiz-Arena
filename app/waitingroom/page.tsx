"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import { motion, AnimatePresence } from "framer-motion";
import Swal from "sweetalert2";
import {
  Users,
  Copy,
  Check,
  Play,
  Loader2,
  ShieldAlert,
  Radio,
  Sparkles,
  CheckCircle2,
} from "lucide-react";
import { useQuizRealtime } from "@/hooks/useQuizRealtime";
import { ConnectionStatus } from "@/components/ConnectionStatus";

const HEADER_LOGO_URL =
  "https://image2url.com/r2/default/images/1774017661157-2d5d8e90-5296-409d-8cbe-26f20f6dca57.png";

const CHAMFER_SM =
  "polygon(10px 0, 100% 0, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0 100%, 0 10px)";
const CHAMFER_MD =
  "polygon(18px 0, 100% 0, 100% calc(100% - 18px), calc(100% - 18px) 100%, 0 100%, 0 18px)";

function copyTextSafely(text: string) {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).catch(() => {});
    return;
  }
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand("copy");
  document.body.removeChild(textarea);
}

function WaitingRoomContent() {
  const router = useRouter();
  const params = useSearchParams();
  const code = params.get("code")?.toUpperCase() ?? null;

  const { state, loading, error, connected, refetch } = useQuizRealtime(code);
  const [copied, setCopied] = useState(false);
  const [promptedTeam, setPromptedTeam] = useState(false);
  const [starting, setStarting] = useState(false);

  // Auto-transition everyone to /quiz when host starts
  useEffect(() => {
    if (!state || !code) return;
    if (["active", "paused", "revealing"].includes(state.session.status)) {
      router.replace(`/quiz?code=${encodeURIComponent(code)}`);
    } else if (state.session.status === "completed") {
      router.replace(`/scoreboard?code=${encodeURIComponent(code)}`);
    }
  }, [state, code, router]);

  // Prompt attendee for Team Name if not registered yet
  useEffect(() => {
    if (
      !state ||
      !code ||
      state.role !== "attendee" ||
      state.myTeam ||
      promptedTeam
    )
      return;
    setPromptedTeam(true);

    Swal.fire({
      title: "ENTER YOUR TEAM NAME",
      text: "Choose a fun name for your squad to appear on the main screen.",
      input: "text",
      inputPlaceholder: "e.g. Team Alpha",
      background: "#0b0d12",
      color: "#ffffff",
      allowOutsideClick: false,
      allowEscapeKey: false,
      confirmButtonText: "JOIN WAITING ROOM",
      confirmButtonColor: "#f59e0b",
      showLoaderOnConfirm: true,
      preConfirm: async (teamName) => {
        const clean = String(teamName ?? "").trim();
        if (clean.length < 2) {
          Swal.showValidationMessage("Team name must be at least 2 characters");
          return false;
        }
        const res = await fetch("/api/quiz/join", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ join_code: code, team_name: clean }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          Swal.showValidationMessage(data.error || "Could not register team");
          return false;
        }
        return true;
      },
    }).then((res) => {
      if (res.isConfirmed) refetch();
    });
  }, [state, code, promptedTeam, refetch]);

  const handleStartQuiz = async () => {
    if (!code) return;
    setStarting(true);
    await fetch("/api/quiz/control", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ join_code: code, action: "start" }),
    });
    setStarting(false);
  };

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#050609] text-zinc-400">
        <Loader2 className="h-8 w-8 animate-spin text-amber-400" />
        <p className="font-mono text-xs font-bold uppercase tracking-widest text-amber-400">
          Connecting to Waiting Room...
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
          <p className="text-lg font-black uppercase italic text-white">
            {error || "Quiz session not found"}
          </p>
          <p className="mt-2 text-xs text-zinc-400">
            Double-check your joining code or ask the host to share the QR code
            again.
          </p>
          <button
            onClick={() => router.push("/")}
            style={{ clipPath: CHAMFER_SM }}
            className="mt-6 bg-amber-400 px-6 py-3 text-xs font-black uppercase tracking-wider text-black transition hover:bg-amber-300"
          >
            Return Home
          </button>
        </div>
      </div>
    );
  }

  const joinUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/waitingroom?code=${code}`
      : `${process.env.NEXT_PUBLIC_APP_URL}/waitingroom?code=${code}`;

  // HOST WAITING ROOM
  if (state.role === "host") {
    return (
      <div className="flex min-h-screen flex-col bg-[#050609] text-white selection:bg-amber-400 selection:text-black">
        {/* BORDERLESS HEADER */}
        <header className="sticky top-0 z-40 w-full bg-[#050609]/92 backdrop-blur-md">
          <div className="mx-auto flex w-full max-w-7xl items-center justify-between px-5 py-4 sm:px-8">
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
                <p className="text-[11px] font-medium text-zinc-400">
                  Host Lobby • {state.session.total_questions} Questions Ready
                </p>
              </div>
            </div>

            <ConnectionStatus connected={connected} />
          </div>
        </header>

        <main className="mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 gap-8 px-5 py-8 sm:px-8 lg:grid-cols-12">
          {/* LEFT: JOINED TEAMS */}
          <div
            style={{ clipPath: CHAMFER_MD }}
            className="flex flex-col border border-zinc-800 bg-[#0b0d14] p-6 sm:p-7 lg:col-span-7"
          >
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-400/15 text-amber-400">
                  <Users className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-black uppercase italic tracking-wide text-white">
                    WAITING FOR TEAMS
                  </h2>
                  <p className="text-xs text-zinc-400">
                    Ask players to scan the QR code or enter the 6-digit code
                  </p>
                </div>
              </div>

              <span className="border border-amber-400/40 bg-amber-400/15 px-3.5 py-1.5 font-mono text-xs font-black uppercase text-amber-300">
                {state.teams.length}{" "}
                {state.teams.length === 1 ? "Team" : "Teams"} Joined
              </span>
            </div>

            {state.teams.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center py-20 text-center text-zinc-400">
                <Loader2 className="mb-3 h-8 w-8 animate-spin text-amber-400" />
                <p className="text-sm font-bold text-zinc-200">
                  No teams have joined yet
                </p>
                <p className="mt-1 text-xs text-zinc-500">
                  Teams will pop up here live the moment they enter their name.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <AnimatePresence>
                  {state.teams.map((team, idx) => (
                    <motion.div
                      key={team.id}
                      initial={{ opacity: 0, scale: 0.92 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="flex items-center justify-between rounded-xl border border-zinc-800 bg-black/60 px-4 py-3.5"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center bg-zinc-900 font-mono text-xs font-black text-amber-400">
                          {idx + 1}
                        </span>
                        <span className="truncate text-sm font-black uppercase italic text-white">
                          {team.team_name}
                        </span>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1.5 font-mono text-[11px] font-bold text-emerald-400">
                        <span className="h-2 w-2 rounded-full bg-emerald-400" />
                        READY
                      </span>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            )}
          </div>

          {/* RIGHT: QR CODE, JOIN CODE & START BUTTON */}
          <div
            style={{ clipPath: CHAMFER_MD }}
            className="flex flex-col items-center justify-between border border-amber-500/35 bg-[#0b0d14] p-7 text-center lg:col-span-5"
          >
            <div className="space-y-3">
              <div className="mx-auto inline-block rounded-2xl border-4 border-amber-400 bg-white p-4 shadow-[0_0_40px_rgba(245,158,11,0.2)]">
                <QRCodeSVG value={joinUrl} size={220} level="M" />
              </div>
              <p className="font-mono text-xs font-black uppercase tracking-[0.22em] text-zinc-300">
                SCAN TO JOIN
              </p>
            </div>

            <div className="my-6 w-full rounded-xl border border-zinc-800 bg-black/80 px-6 py-5">
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.22em] text-zinc-400">
                OR ENTER JOINING CODE
              </p>
              <div className="mt-2 flex items-center justify-center gap-3">
                <span className="font-mono text-4xl font-black tracking-[0.2em] text-amber-400">
                  {code}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    copyTextSafely(code);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  }}
                  className="rounded-lg border border-zinc-700 bg-zinc-900 p-2.5 text-zinc-200 transition hover:border-amber-400 hover:text-amber-400"
                  title="Copy joining code"
                >
                  {copied ? (
                    <Check className="h-5 w-5 text-emerald-400" />
                  ) : (
                    <Copy className="h-5 w-5" />
                  )}
                </button>
              </div>
              {copied && (
                <p className="mt-1.5 text-[11px] font-bold text-emerald-400">
                  Code copied!
                </p>
              )}
            </div>

            <div className="w-full space-y-2">
              <button
                disabled={starting || state.teams.length === 0}
                onClick={handleStartQuiz}
                style={{ clipPath: CHAMFER_SM }}
                className="inline-flex w-full items-center justify-center gap-2.5 bg-gradient-to-r from-amber-400 to-orange-500 px-6 py-4 text-base font-black uppercase tracking-wider text-black shadow-[0_0_30px_rgba(245,158,11,0.35)] transition hover:from-amber-300 hover:to-orange-400 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Play className="h-5 w-5 fill-current" />
                {starting ? "STARTING QUIZ..." : "START QUIZ NOW"}
              </button>
              {state.teams.length === 0 && (
                <p className="text-[11px] text-zinc-500">
                  Waiting for at least 1 team to join before starting.
                </p>
              )}
            </div>
          </div>
        </main>

        {/* DARK FOOTER */}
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

  // ATTENDEE WAITING ROOM
  return (
    <div className="flex min-h-screen flex-col bg-[#050609] text-white selection:bg-amber-400 selection:text-black">
      <header className="flex items-center justify-between px-5 py-4 sm:px-8">
        <div className="flex items-center gap-3">
          <img
            src={HEADER_LOGO_URL}
            alt="Logo"
            className="h-8 w-auto object-contain"
          />
          <span className="text-xs font-black uppercase italic tracking-wider text-zinc-300 sm:text-sm">
            {state.session.title}
          </span>
        </div>
        <ConnectionStatus connected={connected} />
      </header>

      <main className="flex flex-1 flex-col items-center justify-center px-6 text-center">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          style={{ clipPath: CHAMFER_MD }}
          className="w-full max-w-md space-y-6 border border-amber-500/35 bg-[#0b0d14] p-8 shadow-[0_25px_70px_rgba(0,0,0,0.8)]"
        >
          <span className="inline-flex items-center gap-2 border border-emerald-500/35 bg-emerald-500/10 px-4 py-1.5 font-mono text-xs font-black uppercase tracking-widest text-emerald-400">
            <CheckCircle2 className="h-4 w-4" /> YOU&apos;RE IN!
          </span>

          <div>
            <p className="font-mono text-[11px] font-bold uppercase tracking-widest text-zinc-500">
              YOUR SQUAD NAME
            </p>
            <h1 className="mt-1 text-3xl font-black uppercase italic text-amber-400 sm:text-4xl">
              {state.myTeam?.team_name ?? "Registering..."}
            </h1>
          </div>

          <p className="text-sm leading-relaxed text-zinc-300">
            Look at the main screen. The quiz will start automatically as soon
            as the host begins.
            <br />
            <strong className="text-white">keep this page open</strong>.
          </p>

          <div className="flex items-center justify-center gap-2.5 rounded-xl border border-zinc-800 bg-black/60 py-3.5 font-mono text-xs font-bold uppercase tracking-wider text-amber-300">
            <Radio className="h-4 w-4 animate-pulse text-amber-400" />
            Waiting for Host to Start...
          </div>
        </motion.div>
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

export default function WaitingRoomPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#050609] text-amber-400">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      }
    >
      <WaitingRoomContent />
    </Suspense>
  );
}
