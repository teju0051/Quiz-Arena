import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { getHostToken, hashToken } from "@/lib/auth";

export async function POST(req: Request) {
  try {
    const admin = getSupabaseAdmin();
    const body = await req.json();
    const join_code = String(body.join_code ?? "")
      .trim()
      .toUpperCase();
    const action = String(body.action ?? "").trim();

    if (!join_code || !action) {
      return NextResponse.json(
        { error: "join_code and action are required" },
        { status: 400 },
      );
    }

    const { data: session, error: sessionErr } = await admin
      .from("quiz_sessions")
      .select("*")
      .eq("join_code", join_code)
      .maybeSingle();

    if (sessionErr || !session) {
      return NextResponse.json(
        { error: sessionErr?.message || "Quiz session not found" },
        { status: 404 },
      );
    }

    // Verify Host Authentication using your existing auth helper
    const hostToken = await getHostToken();
    const isHost = Boolean(
      hostToken && hashToken(hostToken) === session.host_session_hash,
    );
    if (!isHost) {
      return NextResponse.json({ error: "Unauthorized host" }, { status: 401 });
    }

    const now = Date.now();

    // 1. START QUIZ
    if (action === "start") {
      const { data: firstQ } = await admin
        .from("quiz_questions")
        .select("*")
        .eq("quiz_session_id", session.id)
        .eq("question_number", 1)
        .maybeSingle();

      const timerSec =
        firstQ?.timer_seconds ?? session.default_timer_seconds ?? 30;
      const deadline = new Date(now + timerSec * 1000).toISOString();

      await admin
        .from("quiz_sessions")
        .update({
          status: "active",
          current_question_index: 0,
          current_question_started_at: new Date(now).toISOString(),
          current_question_deadline: deadline,
          paused_remaining_ms: null,
          reveal_ends_at: null,
        })
        .eq("id", session.id);

      return NextResponse.json({ ok: true });
    }

    // 2. PAUSE QUIZ
    if (action === "pause" && session.status === "active") {
      const deadlineMs = session.current_question_deadline
        ? new Date(session.current_question_deadline).getTime()
        : now;
      const remainingMs = Math.max(1000, deadlineMs - now);

      await admin
        .from("quiz_sessions")
        .update({
          status: "paused",
          paused_remaining_ms: remainingMs,
          current_question_deadline: null,
        })
        .eq("id", session.id);

      return NextResponse.json({ ok: true });
    }

    // 3. RESUME QUIZ
    if (action === "resume" && session.status === "paused") {
      const remainingMs = session.paused_remaining_ms ?? 10000;
      const newDeadline = new Date(now + remainingMs).toISOString();

      await admin
        .from("quiz_sessions")
        .update({
          status: "active",
          current_question_deadline: newDeadline,
          paused_remaining_ms: null,
        })
        .eq("id", session.id);

      return NextResponse.json({ ok: true });
    }

    // 4. LOCK & REVEAL (FIRST-CORRECT-ONLY SCORING ENGINE)
    if (
      action === "lock_and_reveal" &&
      (session.status === "active" || session.status === "paused")
    ) {
      const questionNumber = session.current_question_index + 1;

      const { data: question, error: qErr } = await admin
        .from("quiz_questions")
        .select("*")
        .eq("quiz_session_id", session.id)
        .eq("question_number", questionNumber)
        .maybeSingle();

      if (qErr || !question) {
        return NextResponse.json(
          { error: qErr?.message || "Question not found" },
          { status: 404 },
        );
      }

      const [{ data: teams }, { data: rawAnswers }] = await Promise.all([
        admin.from("quiz_teams").select("*").eq("quiz_session_id", session.id),
        admin.from("quiz_answers").select("*").eq("question_id", question.id),
      ]);

      const allTeams = teams ?? [];

      // Sort all submitted answers by earliest timestamp first
      const allAnswers = [...(rawAnswers ?? [])].sort((a, b) => {
        const tA = new Date(
          a.answered_at ?? a.submitted_at ?? a.created_at ?? 0,
        ).getTime();
        const tB = new Date(
          b.answered_at ?? b.submitted_at ?? b.created_at ?? 0,
        ).getTime();
        return tA - tB;
      });

      // ONLY the very first team to lock the correct answer wins positive marks
      const firstCorrectAnswer = allAnswers.find(
        (a) => a.selected_answer === question.correct_answer,
      );
      const fastestWinnerTeamId = firstCorrectAnswer?.team_id ?? null;

      const answerByTeam = new Map(allAnswers.map((a) => [a.team_id, a]));

      for (const team of allTeams) {
        const ans = answerByTeam.get(team.id);
        let pointsDelta = 0;
        let correctInc = 0;
        let wrongInc = 0;
        let unansweredInc = 0;

        if (!ans || ans.selected_answer === null) {
          pointsDelta = session.unanswered_marks ?? 0;
          unansweredInc = 1;
        } else if (ans.selected_answer === question.correct_answer) {
          correctInc = 1;
          pointsDelta =
            team.id === fastestWinnerTeamId
              ? (session.positive_marks ?? 10)
              : 0;

          await admin
            .from("quiz_answers")
            .update({
              is_correct: true,
              points_awarded: pointsDelta,
            })
            .eq("id", ans.id);
        } else {
          wrongInc = 1;
          pointsDelta = -(session.negative_marks ?? 0);

          await admin
            .from("quiz_answers")
            .update({
              is_correct: false,
              points_awarded: pointsDelta,
            })
            .eq("id", ans.id);
        }

        const rawNewScore = (team.total_score ?? 0) + pointsDelta;
        const finalScore = session.allow_negative_score
          ? rawNewScore
          : Math.max(0, rawNewScore);

        await admin
          .from("quiz_teams")
          .update({
            total_score: finalScore,
            correct_answers: (team.correct_answers ?? 0) + correctInc,
            wrong_answers: (team.wrong_answers ?? 0) + wrongInc,
            unanswered_answers: (team.unanswered_answers ?? 0) + unansweredInc,
          })
          .eq("id", team.id);
      }

      const revealEndsAt = new Date(now + 5000).toISOString();

      const { error: updateErr } = await admin
        .from("quiz_sessions")
        .update({
          status: "revealing",
          current_question_deadline: null,
          paused_remaining_ms: null,
          reveal_ends_at: revealEndsAt,
        })
        .eq("id", session.id);

      if (updateErr) {
        return NextResponse.json({ error: updateErr.message }, { status: 500 });
      }

      return NextResponse.json({ ok: true, fastestWinnerTeamId });
    }

    // 5. NEXT QUESTION
    if (action === "next_question") {
      const nextIndex = session.current_question_index + 1;

      if (nextIndex >= session.total_questions) {
        await admin
          .from("quiz_sessions")
          .update({
            status: "completed",
            completed_at: new Date(now).toISOString(),
            current_question_deadline: null,
            reveal_ends_at: null,
          })
          .eq("id", session.id);

        return NextResponse.json({ ok: true, completed: true });
      }

      const { data: nextQ } = await admin
        .from("quiz_questions")
        .select("*")
        .eq("quiz_session_id", session.id)
        .eq("question_number", nextIndex + 1)
        .maybeSingle();

      const timerSec =
        nextQ?.timer_seconds ?? session.default_timer_seconds ?? 30;
      const deadline = new Date(now + timerSec * 1000).toISOString();

      await admin
        .from("quiz_sessions")
        .update({
          status: "active",
          current_question_index: nextIndex,
          current_question_started_at: new Date(now).toISOString(),
          current_question_deadline: deadline,
          paused_remaining_ms: null,
          reveal_ends_at: null,
        })
        .eq("id", session.id);

      return NextResponse.json({ ok: true });
    }

    // 6. END QUIZ IMMEDIATELY
    if (action === "end") {
      await admin
        .from("quiz_sessions")
        .update({
          status: "completed",
          completed_at: new Date(now).toISOString(),
          current_question_deadline: null,
          reveal_ends_at: null,
        })
        .eq("id", session.id);

      return NextResponse.json({ ok: true });
    }

    // 7. CLEANUP TEMPORARY DATA
    if (action === "cleanup") {
      const { data: questions } = await admin
        .from("quiz_questions")
        .select("id")
        .eq("quiz_session_id", session.id);

      const qIds = (questions ?? []).map((q) => q.id);
      if (qIds.length > 0) {
        await admin.from("quiz_answers").delete().in("question_id", qIds);
      }

      await admin.from("quiz_teams").delete().eq("quiz_session_id", session.id);
      await admin
        .from("quiz_questions")
        .delete()
        .eq("quiz_session_id", session.id);
      await admin.from("quiz_sessions").delete().eq("id", session.id);

      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Internal server error";
    console.error("Control route error:", err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
