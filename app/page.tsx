"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import Swal from "sweetalert2";
import {
  Play,
  X,
  ArrowRight,
  QrCode,
  ShieldCheck,
  Users,
  Zap,
  Radio,
  Swords,
  ChevronRight,
  Tv,
  Crosshair,
  Crown,
} from "lucide-react";

// Replace this with your own YouTube promo/trailer video ID anytime
const TRAILER_YOUTUBE_ID = "dQw4w9WgXcQ";

const HEADER_LOGO_URL =
  "https://image2url.com/r2/default/images/1774017661157-2d5d8e90-5296-409d-8cbe-26f20f6dca57.png";

const CHAMFER_SM =
  "polygon(10px 0, 100% 0, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0 100%, 0 10px)";
const CHAMFER_MD =
  "polygon(18px 0, 100% 0, 100% calc(100% - 18px), calc(100% - 18px) 100%, 0 100%, 0 18px)";

const VOD_CLIPS = [
  {
    id: "trailer",
    tag: "OFFICIAL TRAILER",
    duration: "01:45",
    title: "Zen-Tech Live Quiz Arena — Season 2026 Championship Reveal",
    thumb:
      "https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=1200&q=80",
  },
  {
    id: "format",
    tag: "FORMAT EXPLAINED",
    duration: "02:10",
    title: "How 1-Device Squad Play & 5-Second KBC Reveals Work",
    thumb:
      "https://images.unsplash.com/photo-1511512578047-dfb367046420?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: "finals",
    tag: "GRAND FINALS",
    duration: "01:30",
    title: "Inside the Live Auditorium Leaderboard & 30s Podium",
    thumb:
      "https://images.unsplash.com/photo-1560253023-3ec5d502959f?auto=format&fit=crop&w=800&q=80",
  },
];

const SAMPLE_STANDINGS = [
  {
    rank: 1,
    squad: "TEAM VANGUARD",
    tag: "VGD",
    correct: 16,
    wrong: 2,
    missed: 0,
    points: 150,
  },
  {
    rank: 2,
    squad: "APEX PHANTOMS",
    tag: "APX",
    correct: 15,
    wrong: 3,
    missed: 0,
    points: 135,
  },
  {
    rank: 3,
    squad: "CRIMSON REAPERS",
    tag: "CRM",
    correct: 14,
    wrong: 3,
    missed: 1,
    points: 125,
  },
  {
    rank: 4,
    squad: "CYBER TITANS",
    tag: "CYB",
    correct: 13,
    wrong: 4,
    missed: 1,
    points: 110,
  },
  {
    rank: 5,
    squad: "NOVA SQUAD",
    tag: "NVA",
    correct: 12,
    wrong: 4,
    missed: 2,
    points: 100,
  },
];

const STAGES = [
  {
    stage: "STAGE 01",
    name: "HOST LOBBY",
    status: "READY",
    desc: "Authenticate host console, import CSV question banks, and lock in timers & negative marking.",
  },
  {
    stage: "STAGE 02",
    name: "SQUAD CHECK-IN",
    status: "QR + CODE",
    desc: "Broadcast the 6-digit code & QR on the main screen. Squads deploy on one verified device.",
  },
  {
    stage: "STAGE 03",
    name: "LIVE SHOWDOWN",
    status: "REALTIME",
    desc: "Server-locked countdowns, zero question text on phones, and 5-second KBC-style answer reveals.",
  },
  {
    stage: "STAGE 04",
    name: "GRAND PODIUM",
    status: "30S PURGE",
    desc: "Top 3 squads take the podium for 30 seconds before all temporary session data auto-deletes.",
  },
];

export default function LandingPage() {
  const router = useRouter();
  const [scrolled, setScrolled] = useState(false);
  const [trailerOpen, setTrailerOpen] = useState(false);
  const [activeClip, setActiveClip] = useState(VOD_CLIPS[0]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const handleCreateQuiz = async () => {
    const result = await Swal.fire({
      title: "DEVELOPER AUTHENTICATION",
      text: "Enter your authorized developer access code to host a tournament.",
      input: "password",
      inputPlaceholder: "Enter developer code",
      background: "#0b0d12",
      color: "#ffffff",
      showCancelButton: true,
      confirmButtonText: "AUTHENTICATE",
      cancelButtonText: "CANCEL",
      confirmButtonColor: "#f59e0b",
      cancelButtonColor: "#27272a",
      showLoaderOnConfirm: true,
      preConfirm: async (code) => {
        if (!code) {
          Swal.showValidationMessage("Developer access code is required");
          return false;
        }
        const res = await fetch("/api/host/auth", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          Swal.showValidationMessage(
            data.error || "Invalid developer access code",
          );
          return false;
        }
        return true;
      },
      allowOutsideClick: () => !Swal.isLoading(),
    });

    if (result.isConfirmed) {
      router.push("/quiz-create");
    }
  };

  const handleJoinQuiz = async () => {
    const result = await Swal.fire({
      title: "ENTER JOINING CODE",
      input: "text",
      inputPlaceholder: "e.g. ABC123",
      inputAttributes: { autocapitalize: "characters", maxlength: "10" },
      background: "#0b0d12",
      color: "#ffffff",
      showCancelButton: true,
      confirmButtonText: "ENTER ARENA",
      cancelButtonText: "CANCEL",
      confirmButtonColor: "#f59e0b",
      cancelButtonColor: "#27272a",
      showLoaderOnConfirm: true,
      preConfirm: async (code) => {
        const clean = String(code ?? "")
          .trim()
          .toUpperCase();
        if (!clean) {
          Swal.showValidationMessage("Please enter a joining code");
          return false;
        }
        const res = await fetch(
          `/api/quiz/join?code=${encodeURIComponent(clean)}`,
        );
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          Swal.showValidationMessage(data.error || "Invalid joining code");
          return false;
        }
        return clean;
      },
    });

    if (result.isConfirmed && result.value) {
      router.push(`/waitingroom?code=${encodeURIComponent(result.value)}`);
    }
  };

  return (
    <div className="flex min-h-screen w-full flex-col overflow-x-hidden bg-[#050609] text-white selection:bg-amber-400 selection:text-black">
      {/* BORDERLESS TRANSPARENT-TO-DARK HEADER */}
      <header
        className={`fixed left-0 right-0 top-0 z-50 w-full transition-all duration-300 ${
          scrolled ? "bg-[#050609]/92 backdrop-blur-md" : "bg-transparent"
        }`}
      >
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between px-5 py-4 sm:px-8">
          <div className="flex items-center">
            <img
              src={HEADER_LOGO_URL}
              alt="Logo"
              className="h-10 w-auto object-contain"
            />
          </div>

          <nav className="hidden items-center gap-8 text-xs font-extrabold uppercase tracking-[0.18em] text-zinc-300 md:flex">
            <a href="#trailer" className="transition hover:text-amber-400">
              Trailer
            </a>
            <a href="#format" className="transition hover:text-amber-400">
              Format
            </a>
            <a href="#standings" className="transition hover:text-amber-400">
              Standings
            </a>
            <a href="#rules" className="transition hover:text-amber-400">
              Rules
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              onClick={handleJoinQuiz}
              style={{ clipPath: CHAMFER_SM }}
              className="border border-amber-400/60 bg-black/50 px-4 py-2 text-xs font-black uppercase tracking-wider text-amber-300 backdrop-blur-sm transition hover:bg-amber-400/20"
            >
              JOIN QUIZ
            </button>
            <button
              onClick={handleCreateQuiz}
              style={{ clipPath: CHAMFER_SM }}
              className="hidden bg-amber-400 px-4 py-2 text-xs font-black uppercase tracking-wider text-black transition hover:bg-amber-300 sm:inline-flex"
            >
              HOST ARENA
            </button>
          </div>
        </div>
      </header>

      <main className="w-full flex-1">
        {/* SECTION 1: FULL-BLEED CINEMATIC CHAMPIONSHIP HERO */}
        <section className="relative flex min-h-screen w-full items-center overflow-hidden">
          <img
            src="https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=1920&q=85"
            alt="Esports Championship Stage"
            className="pointer-events-none absolute inset-0 h-full w-full scale-105 object-cover object-center opacity-45"
          />

          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#050609] via-[#050609]/80 to-[#050609]/35" />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#050609] via-transparent to-[#050609]/70" />
          <div className="pointer-events-none absolute -right-24 top-1/4 h-[460px] w-[460px] rounded-full bg-amber-500/20 blur-[150px]" />
          <div className="pointer-events-none absolute -left-24 bottom-0 h-[360px] w-[360px] rounded-full bg-red-600/20 blur-[140px]" />

          <div className="relative z-10 mx-auto grid w-full max-w-7xl grid-cols-1 items-center gap-12 px-5 pb-16 pt-28 sm:px-8 lg:grid-cols-12">
            {/* LEFT: Championship Title & Actions */}
            <div className="space-y-8 lg:col-span-7">
              <motion.h2
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.08 }}
                className="text-5xl font-black uppercase italic leading-[0.92] tracking-tight text-white sm:text-7xl"
              >
                THINK FAST.
                <br />
                <span className="bg-gradient-to-r from-amber-300 via-orange-400 to-red-500 bg-clip-text text-transparent">
                  PLAY TOGETHER.
                </span>
                <br />
                WIN TOGETHER.
              </motion.h2>

              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.18 }}
                className="flex flex-wrap items-center gap-4 pt-2"
              >
                <motion.button
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={handleCreateQuiz}
                  style={{ clipPath: CHAMFER_SM }}
                  className="inline-flex items-center justify-center gap-2.5 bg-gradient-to-r from-amber-400 to-orange-500 px-8 py-4 text-sm font-black uppercase tracking-[0.16em] text-black shadow-[0_0_35px_rgba(245,158,11,0.45)] transition hover:from-amber-300 hover:to-orange-400"
                >
                  <Swords className="h-4 w-4" />
                  <span>CREATE QUIZ</span>
                  <ArrowRight className="h-4 w-4" />
                </motion.button>

                <motion.button
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={handleJoinQuiz}
                  style={{ clipPath: CHAMFER_SM }}
                  className="inline-flex items-center justify-center gap-2.5 border-2 border-white/30 bg-black/60 px-8 py-4 text-sm font-black uppercase tracking-[0.16em] text-white backdrop-blur-sm transition hover:border-amber-400 hover:text-amber-300"
                >
                  <QrCode className="h-4 w-4 text-amber-400" />
                  <span>JOIN QUIZ</span>
                </motion.button>

                <motion.button
                  whileHover={{ scale: 1.04 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={() => setTrailerOpen(true)}
                  className="inline-flex items-center gap-2.5 px-3 py-3 text-xs font-black uppercase tracking-[0.2em] text-zinc-200 transition hover:text-amber-400"
                ></motion.button>
              </motion.div>
            </div>

            {/* RIGHT: FEATURED TRAILER CARD */}
            <motion.div
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.2 }}
              className="lg:col-span-5"
            >
              <div
                onClick={() => setTrailerOpen(true)}
                style={{ clipPath: CHAMFER_MD }}
                className="group relative cursor-pointer overflow-hidden border border-amber-500/40 bg-[#0b0d14] shadow-[0_25px_70px_rgba(0,0,0,0.85)]"
              >
                <div className="relative h-64 w-full overflow-hidden sm:h-72">
                  <img
                    src="https://images.unsplash.com/photo-1538481199705-c710c4e965fc?auto=format&fit=crop&w=1000&q=80"
                    alt="Official Tournament Trailer Preview"
                    className="h-full w-full object-cover opacity-80 transition duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0b0d14] via-black/30 to-transparent" />

                  <div className="absolute left-4 top-4 flex items-center gap-2 bg-red-600 px-3 py-1 font-mono text-[10px] font-black uppercase tracking-widest text-white">
                    <Radio className="h-3 w-3 animate-pulse" /> OFFICIAL PROMO
                  </div>

                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-amber-400 bg-black/70 text-amber-400 backdrop-blur-sm transition duration-300 group-hover:scale-110 group-hover:bg-amber-400 group-hover:text-black">
                      <Play className="ml-1 h-7 w-7 fill-current" />
                    </div>
                  </div>
                </div>

                <div className="p-5">
                  <div className="flex items-center justify-between font-mono text-[11px] font-bold uppercase tracking-widest text-amber-400">
                    <span>PLAY ARENA TRAILER</span>
                    <span>HD 60FPS</span>
                  </div>
                  <p className="mt-1.5 text-base font-black uppercase italic text-white">
                    1 DEVICE PER SQUAD • 5-SEC KBC REVEAL • LIVE PODIUM
                  </p>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* SECTION 3: 4-STAGE TOURNAMENT FORMAT */}
        <section
          id="format"
          className="w-full border-y border-zinc-800/80 bg-[#080a10] py-20"
        >
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <div className="mb-12 border-l-4 border-red-500 pl-5">
              <h3 className="text-3xl font-black uppercase italic text-white sm:text-4xl">
                Quiz STAGES
              </h3>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {STAGES.map((s) => (
                <div
                  key={s.stage}
                  style={{ clipPath: CHAMFER_MD }}
                  className="border border-zinc-800 bg-[#0d1018] p-6 transition hover:border-amber-400/60"
                >
                  <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
                    <span className="font-mono text-xs font-black text-amber-400">
                      {s.stage}
                    </span>
                    <span className="bg-zinc-900 px-2 py-0.5 font-mono text-[10px] font-bold text-zinc-300">
                      {s.status}
                    </span>
                  </div>
                  <h4 className="mt-4 flex items-center justify-between text-lg font-black uppercase italic text-white">
                    {s.name}
                    <ChevronRight className="h-4 w-4 text-amber-400" />
                  </h4>
                  <p className="mt-2 text-xs leading-relaxed text-zinc-400">
                    {s.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 4: CHAMPIONSHIP STANDINGS PREVIEW */}
        <section
          id="standings"
          className="mx-auto w-full max-w-7xl px-5 py-20 sm:px-8"
        >
          <div className="mb-10 border-l-4 border-amber-400 pl-5">
            <h3 className="text-3xl font-black uppercase italic text-white sm:text-4xl">
              REAL-TIME SQUAD STANDINGS
            </h3>
          </div>

          <div
            style={{ clipPath: CHAMFER_MD }}
            className="overflow-x-auto border border-zinc-800 bg-[#0b0d14]"
          >
            <table className="w-full text-left text-sm">
              <thead className="border-b border-zinc-800 bg-black/70 font-mono text-[11px] font-bold uppercase tracking-widest text-zinc-400">
                <tr>
                  <th className="px-6 py-4">RANK</th>
                  <th className="px-6 py-4">SQUAD</th>
                  <th className="px-6 py-4 text-center">CORRECT</th>
                  <th className="px-6 py-4 text-center">WRONG</th>
                  <th className="px-6 py-4 text-center">MISSED</th>
                  <th className="px-6 py-4 text-right">TOTAL PTS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/70">
                {SAMPLE_STANDINGS.map((row) => (
                  <tr
                    key={row.squad}
                    className={
                      row.rank === 1
                        ? "bg-amber-400/10"
                        : "transition hover:bg-white/[0.02]"
                    }
                  >
                    <td className="px-6 py-4 font-mono font-black">
                      <span
                        className={`inline-flex h-7 w-7 items-center justify-center text-xs ${
                          row.rank === 1
                            ? "bg-amber-400 text-black"
                            : row.rank === 2
                              ? "bg-zinc-300 text-black"
                              : row.rank === 3
                                ? "bg-orange-400 text-black"
                                : "bg-zinc-800 text-zinc-300"
                        }`}
                      >
                        #{row.rank}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-xs font-bold text-zinc-500">
                          [{row.tag}]
                        </span>
                        <span className="font-black uppercase italic text-white">
                          {row.squad}
                        </span>
                        {row.rank === 1 && (
                          <Crown className="h-4 w-4 text-amber-400" />
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-center font-mono font-bold text-emerald-400">
                      {row.correct}
                    </td>
                    <td className="px-6 py-4 text-center font-mono font-bold text-rose-400">
                      {row.wrong}
                    </td>
                    <td className="px-6 py-4 text-center font-mono font-bold text-zinc-500">
                      {row.missed}
                    </td>
                    <td className="px-6 py-4 text-right font-mono text-lg font-black text-amber-400">
                      {row.points}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* SECTION 5: OFFICIAL ARENA RULES */}
        <section
          id="rules"
          className="mx-auto w-full max-w-7xl px-5 pb-20 sm:px-8"
        >
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {[
              {
                icon: Users,
                label: "RULE 01",
                title: "ONE DEVICE PER SQUAD",
                desc: "Up to 10+ teammates huddle physically around one device. Questions stay strictly on the host display.",
              },
              {
                icon: Crosshair,
                label: "RULE 02",
                title: "SERVER-LOCKED CLOCKS",
                desc: "Zero client-side timer manipulation. Answers lock automatically on server timestamps with a 5-second reveal.",
              },
              {
                icon: ShieldCheck,
                label: "RULE 03",
                title: "ZERO-RETENTION PURGE",
                desc: "After the 30-second winner podium, all temporary questions, team tokens, and scores are permanently wiped.",
              },
            ].map((rule) => (
              <div
                key={rule.label}
                style={{ clipPath: CHAMFER_MD }}
                className="border border-zinc-800 bg-[#0b0d14] p-7"
              >
                <div className="mb-4 flex items-center justify-between">
                  <rule.icon className="h-6 w-6 text-amber-400" />
                  <span className="font-mono text-xs font-bold text-zinc-500">
                    {rule.label}
                  </span>
                </div>
                <h4 className="text-lg font-black uppercase italic text-white">
                  {rule.title}
                </h4>
                <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                  {rule.desc}
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="w-full border-t border-zinc-800 bg-[#030406] py-5 px-6">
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

      {/* FULLSCREEN OFFICIAL TRAILER MODAL */}
      <AnimatePresence>
        {trailerOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setTrailerOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 backdrop-blur-md"
          >
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-4xl overflow-hidden border border-amber-500/40 bg-black shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-zinc-800 bg-[#0b0d14] px-5 py-3">
                <span className="inline-flex items-center gap-2 font-mono text-xs font-black uppercase tracking-widest text-amber-400">
                  <Zap className="h-4 w-4" /> {activeClip.title}
                </span>
                <button
                  onClick={() => setTrailerOpen(false)}
                  className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="aspect-video w-full bg-black">
                <iframe
                  className="h-full w-full"
                  src={`https://www.youtube.com/embed/${TRAILER_YOUTUBE_ID}?autoplay=1&rel=0`}
                  title="Zen-Tech Live Quiz Arena Official Trailer"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
