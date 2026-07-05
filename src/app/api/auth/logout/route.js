import { NextResponse } from "next/server";
import { getDb, deleteSession } from "@/lib/db";
import { cookies } from "next/headers";

export async function POST() {
  try {
    const cookieStore = await cookies();
    const sessionId = cookieStore.get("session_id")?.value;
    if (sessionId) {
      await deleteSession(getDb(), sessionId);
    }
    const response = NextResponse.json({ ok: true });
    response.cookies.set("session_id", "", { httpOnly: true, maxAge: 0, path: "/" });
    return response;
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
