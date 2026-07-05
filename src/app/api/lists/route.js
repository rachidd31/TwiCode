import { NextResponse } from "next/server";
import { getDb, getSessionUser } from "@/lib/db";
import { cookies } from "next/headers";

export async function GET() {
  try {
    const db = getDb();
    const cookieStore = await cookies();
    const user = await getSessionUser(db, cookieStore.get("session_id")?.value);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const res = await db.query(`
      SELECT l.id, l.name, l.user_id, l.created_at, COUNT(lp.problem_id) AS problem_count
      FROM lists l
      LEFT JOIN list_problems lp ON lp.list_id = l.id
      WHERE l.user_id = $1
      GROUP BY l.id, l.name, l.user_id, l.created_at
      ORDER BY l.created_at DESC
    `, [user.id]);

    const lists = res.rows;

    // Attach problem IDs to each list using Promise.all
    const listWithProbs = await Promise.all(lists.map(async (l) => {
      const probRes = await db.query("SELECT problem_id FROM list_problems WHERE list_id = $1", [l.id]);
      const problemIds = probRes.rows.map(r => r.problem_id);
      return { ...l, problem_count: Number(l.problem_count), problemIds };
    }));

    return NextResponse.json(listWithProbs);
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const db = getDb();
    const cookieStore = await cookies();
    const user = await getSessionUser(db, cookieStore.get("session_id")?.value);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { name } = await request.json();
    if (!name?.trim()) return NextResponse.json({ error: "List name required" }, { status: 400 });

    const result = await db.query("INSERT INTO lists (name, user_id) VALUES ($1, $2) RETURNING id", [name.trim(), user.id]);
    const listId = result.rows[0].id;
    return NextResponse.json({ id: listId, name: name.trim(), user_id: user.id, problem_count: 0, problemIds: [] }, { status: 201 });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
