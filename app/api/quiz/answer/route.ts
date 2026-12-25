import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { getTeamToken, hashToken } from "@/lib/auth";
import type { AnswerOptionKey } from "@/lib/types";

const VALID_OPTIONS: AnswerOptionKey[] = ["A", "B", "C", "D"];

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const join_code = String(body.join_code ?? "")
      .trim()
      .toUpperCase();
    const selected_answer = String(body.selected_answer ?? "")
      .trim()
      .toUpperCase() as AnswerOptionKey;

    if (!join_code || !VALID_OPTIONS.includes(selected_answer)) {
      return NextResponse.json(
        {
          error:
            "Valid join_code and selected_answer (A, B, C, or D) are required",
        },
        { status: 400 },
      );
    }

    const teamToken = await getTeamToken();
    if (!teamToken) {
      return NextResponse.json(
        { error: "Unauthorized team device" },
        { status: 401 },
      );
    }

    const admin = getSupabaseAdmin();

    // 1. Fetch active session
    const { data: session, error: sessionErr } = await admin
      .from("quiz_sessions")
      .select("*")
      .eq("join_code", join_code)
      .maybeSingle();

    if (sessionErr || !session) {
      return NextResponse.json(
        { error: "Quiz session not found" },
        { status: 404 },
      );
    }

    if (session.status !== "active") {
      return NextResponse.json(
        { error: "Question is not currently accepting answers" },
        { status: 400 },
      );
    }

    // 2. Enforce server-side deadline
    if (
      session.current_question_deadline &&
      Date.now() > new Date(session.current_question_deadline).getTime()
    ) {
      return NextResponse.json(
        { error: "Time expired for this question" },
        { status: 400 },
      );
    }

    // 3. Verify team belongs to this session
    const teamHash = hashToken(teamToken);
    const { data: team } = await admin
      .from("quiz_teams")
      .select("id")
      .eq("quiz_session_id", session.id)
      .eq("team_session_token_hash", teamHash)
      .maybeSingle();

    if (!team) {
      return NextResponse.json(
        { error: "Team not registered in this quiz session" },
        { status: 403 },
      );
    }

    // 4. Fetch current question
    const questionNumber = session.current_question_index + 1;
    const { data: question } = await admin
      .from("quiz_questions")
      .select("id, correct_answer")
      .eq("quiz_session_id", session.id)
      .eq("question_number", questionNumber)
      .maybeSingle();

    if (!question) {
      return NextResponse.json(
        { error: "Current question not found" },
        { status: 404 },
      );
    }

    // 5. Prevent duplicate submissions for the same question
    const { data: existingAnswer } = await admin
      .from("quiz_answers")
      .select("id")
      .eq("quiz_session_id", session.id)
      .eq("question_id", question.id)
      .eq("team_id", team.id)
      .maybeSingle();

    if (existingAnswer) {
      return NextResponse.json(
        { error: "Your team has already locked in an answer" },
        { status: 409 },
      );
    }

    // 6. Record answer with quiz_session_id included
    const { error: insertErr } = await admin.from("quiz_answers").insert({
      quiz_session_id: session.id,
      question_id: question.id,
      team_id: team.id,
      selected_answer,
    });

    if (insertErr) {
      return NextResponse.json(
        { error: insertErr.message || "Could not save answer" },
        { status: 500 },
      );
    }

    return NextResponse.json({ ok: true, selected_answer });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Internal server error";
    console.error("Answer route error:", err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
