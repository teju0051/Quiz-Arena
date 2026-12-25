import { NextResponse } from "next/server";
import { getSupabaseAdmin, broadcastQuizEvent } from "@/lib/supabase";
import { getTeamToken, hashToken } from "@/lib/auth";
import { submitAnswerSchema } from "@/lib/validators";

export async function POST(request: Request) {
  const teamToken = await getTeamToken();
  if (!teamToken) {
    return NextResponse.json(
      { error: "Team session not found" },
      { status: 401 },
    );
  }

  try {
    const body = await request.json();
    const parsed = submitAnswerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid answer payload" },
        { status: 400 },
      );
    }

    const joinCode = parsed.data.join_code.toUpperCase();
    const admin = getSupabaseAdmin();

    const { data: session } = await admin
      .from("quiz_sessions")
      .select("*")
      .eq("join_code", joinCode)
      .maybeSingle();

    if (!session || session.status !== "active") {
      return NextResponse.json(
        { error: "Question is not accepting answers" },
        { status: 409 },
      );
    }

    // Server-authoritative deadline enforcement (1s grace for network latency)
    const now = Date.now();
    const deadlineMs = session.current_question_deadline
      ? new Date(session.current_question_deadline).getTime() + 1000
      : 0;

    if (now > deadlineMs) {
      return NextResponse.json(
        { error: "Time has expired for this question" },
        { status: 409 },
      );
    }

    const { data: team } = await admin
      .from("quiz_teams")
      .select("id")
      .eq("quiz_session_id", session.id)
      .eq("team_session_token_hash", hashToken(teamToken))
      .maybeSingle();

    if (!team) {
      return NextResponse.json({ error: "Unauthorized team" }, { status: 403 });
    }

    const { data: question } = await admin
      .from("quiz_questions")
      .select("id")
      .eq("quiz_session_id", session.id)
      .eq("question_number", session.current_question_index + 1)
      .single();

    const { error: insertErr } = await admin.from("quiz_answers").insert({
      quiz_session_id: session.id,
      question_id: question.id,
      team_id: team.id,
      selected_answer: parsed.data.selected_answer,
      is_correct: false,
      points_awarded: 0,
    });

    if (insertErr) {
      if (insertErr.code === "23505") {
        return NextResponse.json(
          { error: "Your team has already locked in an answer" },
          { status: 409 },
        );
      }
      return NextResponse.json(
        { error: "Could not record answer" },
        { status: 500 },
      );
    }

    // Notify host that a team answered (never expose the selected option)
    await broadcastQuizEvent(joinCode, "answer_submitted", { teamId: team.id });

    return NextResponse.json({
      locked: true,
      selected_answer: parsed.data.selected_answer,
    });
  } catch {
    return NextResponse.json({ error: "Submission failed" }, { status: 500 });
  }
}
