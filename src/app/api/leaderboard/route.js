import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET() {
  try {
    const db = getDb();
    const users = db.prepare(`
      SELECT u.id, u.username, u.streak,
        COALESCE(SUM(p.points), 0) + u.streak AS score,
        COUNT(us.problem_id) AS solved_count
      FROM users u
      LEFT JOIN user_solves us ON us.user_id = u.id
      LEFT JOIN problems p ON p.id = us.problem_id
      GROUP BY u.id
      ORDER BY score DESC
    `).all();
    return NextResponse.json(users);
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
