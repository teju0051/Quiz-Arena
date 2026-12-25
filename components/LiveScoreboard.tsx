"use client";

import { motion, AnimatePresence } from "framer-motion";
import { Trophy, CheckCircle2, XCircle, MinusCircle } from "lucide-react";
import type { TeamSummary } from "@/lib/types";

interface Props {
  teams: TeamSummary[];
  answeredTeamIds?: string[];
}

export function LiveScoreboard({ teams, answeredTeamIds = [] }: Props) {
  const answeredSet = new Set(answeredTeamIds);

  return (
    <div className="flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <Trophy className="h-5 w-5 text-amber-500" />
          <h2 className="text-base font-bold text-slate-900">
            Live Scoreboard
          </h2>
        </div>
        <span className="rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
          {teams.length} Teams
        </span>
      </div>

      <div className="flex-1 space-y-2.5 overflow-y-auto pr-1">
        <AnimatePresence>
          {teams.map((team, idx) => {
            const hasAnswered = answeredSet.has(team.id);
            return (
              <motion.div
                key={team.id}
                layout
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25 }}
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                      idx === 0
                        ? "bg-amber-400 text-slate-950"
                        : idx === 1
                          ? "bg-slate-300 text-slate-900"
                          : idx === 2
                            ? "bg-orange-300 text-slate-900"
                            : "bg-slate-200 text-slate-700"
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {team.team_name}
                      </p>
                      {hasAnswered && (
                        <span
                          className="h-2 w-2 shrink-0 rounded-full bg-emerald-500"
                          title="Answer locked"
                        />
                      )}
                    </div>
                    <div className="mt-0.5 flex items-center gap-2.5 text-[11px] text-slate-500">
                      <span className="inline-flex items-center gap-0.5 text-emerald-600">
                        <CheckCircle2 className="h-3 w-3" />{" "}
                        {team.correct_answers}
                      </span>
                      <span className="inline-flex items-center gap-0.5 text-rose-600">
                        <XCircle className="h-3 w-3" /> {team.wrong_answers}
                      </span>
                      <span className="inline-flex items-center gap-0.5 text-slate-400">
                        <MinusCircle className="h-3 w-3" />{" "}
                        {team.unanswered_answers}
                      </span>
                    </div>
                  </div>
                </div>

                <motion.div
                  key={team.total_score}
                  initial={{ scale: 1.25, color: "#059669" }}
                  animate={{ scale: 1, color: "#0f172a" }}
                  className="text-lg font-extrabold tabular-nums"
                >
                  {team.total_score}
                </motion.div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </div>
  );
}
