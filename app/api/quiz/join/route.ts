import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getSupabaseAdmin, broadcastQuizEvent } from "@/lib/supabase";
import { TEAM_COOKIE, generateSecureToken, hashToken } from "@/lib/auth";
import { joinTeamSchema } from "@/lib/validators";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code")?.trim().toUpperCase();
  if (!code) {
    return NextResponse.json(
      { error: "Joining code is required" },
      { status: 400 },
    );
  }

  const admin = getSupabaseAdmin();
  const { data: session } = await admin
    .from("quiz_sessions")
    .select("id, title, status, join_code")
    .eq("join_code", code)
    .maybeSingle();

  if (!session) {
    return NextResponse.json(
      { error: "Invalid or expired joining code" },
      { status: 404 },
    );
  }
  if (session.status !== "waiting") {
    return NextResponse.json(
      { error: "This quiz has already started or ended" },
      { status: 409 },
    );
  }

  return NextResponse.json({
    valid: true,
    title: session.title,
    joinCode: session.join_code,
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = joinTeamSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 },
      );
    }

    const joinCode = parsed.data.join_code.toUpperCase();
    const teamName = parsed.data.team_name;
    const admin = getSupabaseAdmin();

    const { data: session } = await admin
      .from("quiz_sessions")
      .select("id, status, join_code")
      .eq("join_code", joinCode)
      .maybeSingle();

    if (!session) {
      return NextResponse.json(
        { error: "Quiz session not found" },
        { status: 404 },
      );
    }
    if (session.status !== "waiting") {
      return NextResponse.json(
        { error: "Registration is locked for this quiz" },
        { status: 409 },
      );
    }

    const teamToken = generateSecureToken();
    const tokenHash = hashToken(teamToken);

    const { data: team, error } = await admin
      .from("quiz_teams")
      .insert({
        quiz_session_id: session.id,
        team_name: teamName,
        team_session_token_hash: tokenHash,
      })
      .select(
        "id, team_name, total_score, correct_answers, wrong_answers, unanswered_answers, joined_at",
      )
      .single();

    if (error) {
      if (error.code === "23505") {
        return NextResponse.json(
          {
            error: "Team name already taken in this quiz. Choose another name.",
          },
          { status: 409 },
        );
      }
      return NextResponse.json(
        { error: "Failed to register team" },
        { status: 500 },
      );
    }

    const cookieStore = await cookies();
    cookieStore.set(TEAM_COOKIE, teamToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 6,
    });

    await broadcastQuizEvent(joinCode, "team_joined", { team });

    return NextResponse.json({ team });
  } catch {
    return NextResponse.json({ error: "Unable to join quiz" }, { status: 500 });
  }
}
