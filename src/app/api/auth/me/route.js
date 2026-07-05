import { NextResponse } from "next/server";
import { getDb, getSessionUser } from "@/lib/db";
import { cookies } from "next/headers";

export async function GET() {
  try {
    const cookieStore = await cookies();
    const sessionId = cookieStore.get("session_id")?.value;
    const user = getSessionUser(getDb(), sessionId);
    if (!user) {
      return NextResponse.json({ user: null });
    }
    const db = getDb();
    const solved = db.prepare("SELECT problem_id FROM user_solves WHERE user_id = ?").all(user.id).map(r => r.problem_id);
    const score = db.prepare(`
      SELECT COALESCE(SUM(p.points), 0) AS total
      FROM user_solves us JOIN problems p ON us.problem_id = p.id
      WHERE us.user_id = ?
    `).get(user.id).total;
    return NextResponse.json({ user: { ...user, solved, score: score + user.streak } });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
