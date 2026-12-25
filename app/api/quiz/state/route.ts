import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { getHostToken, getTeamToken, hashToken } from "@/lib/auth";
import type { AnswerOptionKey, QuizStatePayload } from "@/lib/types";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code")?.trim().toUpperCase();
  if (!code) {
    return NextResponse.json({ error: "Missing join code" }, { status: 400 });
  }

  const admin = getSupabaseAdmin();
  const { data: session } = await admin
    .from("quiz_sessions")
    .select("*")
    .eq("join_code", code)
    .maybeSingle();

  if (!session) {
    return NextResponse.json(
      { error: "Quiz session not found or cleaned up" },
      { status: 404 },
    );
  }

  const hostToken = await getHostToken();
  const teamToken = await getTeamToken();

  const isHost = Boolean(
    hostToken && hashToken(hostToken) === session.host_session_hash,
  );

  const { data: teams = [] } = await admin
    .from("quiz_teams")
    .select(
      "id, team_name, total_score, correct_answers, wrong_answers, unanswered_answers, joined_at",
    )
    .eq("quiz_session_id", session.id)
    .order("total_score", { ascending: false })
    .order("correct_answers", { ascending: false });

  let myTeam = null;
  if (!isHost && teamToken) {
    const teamHash = hashToken(teamToken);
    const { data: foundTeam } = await admin
      .from("quiz_teams")
      .select(
        "id, team_name, total_score, correct_answers, wrong_answers, unanswered_answers, joined_at",
      )
      .eq("quiz_session_id", session.id)
      .eq("team_session_token_hash", teamHash)
      .maybeSingle();
    myTeam = foundTeam;
  }

  const baseSession: QuizStatePayload["session"] = {
    id: session.id,
    title: session.title,
    description: session.description,
    organization: session.organization,
    join_code: session.join_code,
    status: session.status,
    total_questions: session.total_questions,
    current_question_index: session.current_question_index,
    current_question_started_at: session.current_question_started_at,
    current_question_deadline: session.current_question_deadline,
    paused_remaining_ms: session.paused_remaining_ms,
    reveal_ends_at: session.reveal_ends_at,
    completed_at: session.completed_at,
    positive_marks: session.positive_marks,
    negative_marks: session.negative_marks,
    unanswered_marks: session.unanswered_marks,
  };

  // Fetch current question internally (never leak to attendee!)
  let currentQuestionRow = null;
  if (session.current_question_index >= 0) {
    const { data: q } = await admin
      .from("quiz_questions")
      .select("*")
      .eq("quiz_session_id", session.id)
      .eq("question_number", session.current_question_index + 1)
      .maybeSingle();
    currentQuestionRow = q;
  }

  if (isHost) {
    let answeredTeamIds: string[] = [];
    const distribution: Record<AnswerOptionKey, number> = {
      A: 0,
      B: 0,
      C: 0,
      D: 0,
    };

    if (currentQuestionRow) {
      const { data: answers = [] } = await admin
        .from("quiz_answers")
        .select("team_id, selected_answer")
        .eq("question_id", currentQuestionRow.id);

      answeredTeamIds = (answers ?? [])
        .filter((a) => a.selected_answer !== null)
        .map((a) => a.team_id);

      if (session.status === "revealing") {
        for (const a of answers ?? []) {
          if (a.selected_answer && a.selected_answer in distribution) {
            distribution[a.selected_answer as AnswerOptionKey] += 1;
          }
        }
      }
    }

    const payload: QuizStatePayload = {
      role: "host",
      serverTime: new Date().toISOString(),
      session: baseSession,
      teams: teams ?? [],
      answeredTeamIds,
      answerDistribution: distribution,
      currentQuestion: currentQuestionRow
        ? {
            id: currentQuestionRow.id,
            question_number: currentQuestionRow.question_number,
            question_text: currentQuestionRow.question_text,
            option_a: currentQuestionRow.option_a,
            option_b: currentQuestionRow.option_b,
            option_c: currentQuestionRow.option_c,
            option_d: currentQuestionRow.option_d,
            image_url: currentQuestionRow.image_url,
            timer_seconds: currentQuestionRow.timer_seconds,
            ...(session.status === "revealing"
              ? {
                  correct_answer: currentQuestionRow.correct_answer,
                  explanation: currentQuestionRow.explanation,
                }
              : {}),
          }
        : null,
    };

    return NextResponse.json(payload);
  }

  // ATTENDEE PAYLOAD — Strictly zero question text or option text
  let myLockedAnswer: AnswerOptionKey | null = null;
  let myReveal = null;

  if (myTeam && currentQuestionRow) {
    const { data: ans } = await admin
      .from("quiz_answers")
      .select("selected_answer, is_correct, points_awarded")
      .eq("question_id", currentQuestionRow.id)
      .eq("team_id", myTeam.id)
      .maybeSingle();

    myLockedAnswer = (ans?.selected_answer as AnswerOptionKey) ?? null;

    if (session.status === "revealing") {
      myReveal = {
        selected_answer: myLockedAnswer,
        correct_answer: currentQuestionRow.correct_answer as AnswerOptionKey,
        is_correct: Boolean(ans?.is_correct),
        points_awarded: ans?.points_awarded ?? session.unanswered_marks,
        timed_out: myLockedAnswer === null,
      };
    }
  }

  const payload: QuizStatePayload = {
    role: "attendee",
    serverTime: new Date().toISOString(),
    session: baseSession,
    teams: session.status === "completed" ? (teams ?? []) : [],
    myTeam,
    myLockedAnswer,
    myReveal,
  };

  return NextResponse.json(payload);
}
