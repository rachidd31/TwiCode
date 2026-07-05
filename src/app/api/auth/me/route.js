import { NextResponse } from "next/server";
import { getDb, getSessionUser } from "@/lib/db";
import { cookies } from "next/headers";

export async function GET() {
  try {
    const cookieStore = await cookies();
    const sessionId = cookieStore.get("session_id")?.value;
    const db = getDb();
    const user = await getSessionUser(db, sessionId);
    if (!user) {
      return NextResponse.json({ user: null });
    }
    const solvedRes = await db.query("SELECT problem_id FROM user_solves WHERE user_id = $1", [user.id]);
    const solved = solvedRes.rows.map(r => r.problem_id);
    const scoreRes = await db.query(`
      SELECT COALESCE(SUM(p.points), 0) AS total
      FROM user_solves us JOIN problems p ON us.problem_id = p.id
      WHERE us.user_id = $1
    `, [user.id]);
    const score = parseInt(scoreRes.rows[0].total, 10);
    return NextResponse.json({ user: { ...user, solved, score: score + user.streak } });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
