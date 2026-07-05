import { NextResponse } from "next/server";
import { getDb, getSessionUser } from "@/lib/db";
import { cookies } from "next/headers";

export async function GET() {
  try {
    const db = getDb();
    const cookieStore = await cookies();
    const user = getSessionUser(db, cookieStore.get("session_id")?.value);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const lists = db.prepare(`
      SELECT l.*, COUNT(lp.problem_id) AS problem_count
      FROM lists l
      LEFT JOIN list_problems lp ON lp.list_id = l.id
      WHERE l.user_id = ?
      GROUP BY l.id
      ORDER BY l.created_at DESC
    `).all(user.id);

    // Attach problem IDs to each list
    const listWithProbs = lists.map((l) => {
      const problemIds = db.prepare("SELECT problem_id FROM list_problems WHERE list_id = ?").all(l.id).map(r => r.problem_id);
      return { ...l, problemIds };
    });

    return NextResponse.json(listWithProbs);
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const db = getDb();
    const cookieStore = await cookies();
    const user = getSessionUser(db, cookieStore.get("session_id")?.value);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { name } = await request.json();
    if (!name?.trim()) return NextResponse.json({ error: "List name required" }, { status: 400 });

    const result = db.prepare("INSERT INTO lists (name, user_id) VALUES (?, ?)").run(name.trim(), user.id);
    return NextResponse.json({ id: result.lastInsertRowid, name: name.trim(), user_id: user.id, problem_count: 0, problemIds: [] }, { status: 201 });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
