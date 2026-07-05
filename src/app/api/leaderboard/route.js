import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET() {
  try {
    const db = getDb();
    const res = await db.query(`
      SELECT u.id, u.username, u.streak,
        COALESCE(SUM(p.points), 0) + u.streak AS score,
        COUNT(us.problem_id) AS solved_count
      FROM users u
      LEFT JOIN user_solves us ON us.user_id = u.id
      LEFT JOIN problems p ON p.id = us.problem_id
      GROUP BY u.id, u.username, u.streak
      ORDER BY score DESC
    `);
    
    // Convert string count/score fields from postgres to numbers
    const users = res.rows.map(row => ({
      ...row,
      score: Number(row.score),
      solved_count: Number(row.solved_count)
    }));

    return NextResponse.json(users);
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
