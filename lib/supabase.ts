import { createClient } from "@supabase/supabase-js";

// Public client strictly for Realtime Broadcast channels
export const supabaseClient = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  { auth: { persistSession: false } },
);

// Server-only admin client (never import in client components)
export function getSupabaseAdmin() {
  if (typeof window !== "undefined") {
    throw new Error("getSupabaseAdmin must only be called on the server");
  }
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}

// Broadcast a realtime event from server API routes
export async function broadcastQuizEvent(
  joinCode: string,
  event: string,
  payload: Record<string, unknown> = {},
) {
  const admin = getSupabaseAdmin();
  const channel = admin.channel(`quiz:${joinCode.toUpperCase()}`);
  await channel.send({
    type: "broadcast",
    event,
    payload: { ...payload, serverTime: new Date().toISOString() },
  });
  await admin.removeChannel(channel);
}
