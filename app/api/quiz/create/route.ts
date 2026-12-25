import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { generateJoinCode, getHostToken, hashToken } from "@/lib/auth";
import { createQuizSchema } from "@/lib/validators";

export async function POST(request: Request) {
  const hostToken = await getHostToken();
  if (!hostToken) {
    return NextResponse.json(
      { error: "Host authentication required" },
      { status: 401 },
    );
  }

  try {
    const body = await request.json();
    const parsed = createQuizSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message || "Invalid quiz configuration",
        },
        { status: 400 },
      );
    }

    const data = parsed.data;
    const admin = getSupabaseAdmin();
    const hostHash = hashToken(hostToken);

    // Ensure unique join code
    let joinCode = generateJoinCode();
    for (let i = 0; i < 5; i++) {
      const { data: existing } = await admin
        .from("quiz_sessions")
        .select("id")
        .eq("join_code", joinCode)
        .maybeSingle();
      if (!existing) break;
      joinCode = generateJoinCode();
    }

    const { data: session, error: sessionErr } = await admin
      .from("quiz_sessions")
      .insert({
        title: data.title,
        description: data.description || null,
        organization: data.organization || null,
        category: data.category || null,
        join_code: joinCode,
        host_session_hash: hostHash,
        status: "waiting",
        total_questions: data.questions.length,
        timer_mode: data.timer_mode,
        default_timer_seconds: data.default_timer_seconds,
        positive_marks: data.positive_marks,
        negative_marks: data.negative_marks,
        unanswered_marks: data.unanswered_marks,
        allow_negative_score: data.allow_negative_score,
      })
      .select("id, join_code")
      .single();

    if (sessionErr || !session) {
      return NextResponse.json(
        { error: "Failed to create quiz session" },
        { status: 500 },
      );
    }

    const questionRows = data.questions.map((q, idx) => ({
      quiz_session_id: session.id,
      question_number: idx + 1,
      question_text: q.question_text,
      option_a: q.option_a,
      option_b: q.option_b,
      option_c: q.option_c,
      option_d: q.option_d,
      correct_answer: q.correct_answer,
      explanation: q.explanation || null,
      image_url: q.image_url || null,
      timer_seconds:
        data.timer_mode === "individual"
          ? q.timer_seconds
          : data.default_timer_seconds,
    }));

    const { error: qErr } = await admin
      .from("quiz_questions")
      .insert(questionRows);
    if (qErr) {
      await admin.from("quiz_sessions").delete().eq("id", session.id);
      return NextResponse.json(
        { error: "Failed to store quiz questions" },
        { status: 500 },
      );
    }

    return NextResponse.json({
      sessionId: session.id,
      joinCode: session.join_code,
    });
  } catch {
    return NextResponse.json(
      { error: "Unexpected error creating quiz" },
      { status: 500 },
    );
  }
}
