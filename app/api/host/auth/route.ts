import { NextResponse } from "next/server";
import crypto from "crypto";
import { cookies } from "next/headers";
import { HOST_COOKIE, generateSecureToken } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const { code } = await request.json();
    const expected = process.env.QUIZ_DEV_CODE;

    if (!expected) {
      return NextResponse.json(
        { error: "Server developer code not configured" },
        { status: 500 },
      );
    }

    const inputBuf = Buffer.from(String(code ?? "").trim());
    const expectedBuf = Buffer.from(expected.trim());

    const isValid =
      inputBuf.length === expectedBuf.length &&
      crypto.timingSafeEqual(inputBuf, expectedBuf);

    if (!isValid) {
      return NextResponse.json(
        { error: "Invalid developer access code" },
        { status: 401 },
      );
    }

    const token = generateSecureToken();
    const cookieStore = await cookies();
    cookieStore.set(HOST_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 6, // 6 hours
    });

    return NextResponse.json({ authenticated: true });
  } catch {
    return NextResponse.json(
      { error: "Authentication failed" },
      { status: 400 },
    );
  }
}

export async function GET() {
  const cookieStore = await cookies();
  const hasHost = Boolean(cookieStore.get(HOST_COOKIE)?.value);
  return NextResponse.json({ authenticated: hasHost });
}

export async function DELETE() {
  const cookieStore = await cookies();
  cookieStore.delete(HOST_COOKIE);
  return NextResponse.json({ cleared: true });
}
