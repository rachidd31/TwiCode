import { NextResponse } from "next/server";
import { getDb, getSessionUser } from "@/lib/db";
import { cookies } from "next/headers";

function getProblems(db, userId) {
  const rows = db.prepare(`
    SELECT p.*,
      GROUP_CONCAT(t.id || ':' || t.name, '|') AS tags_raw
    FROM problems p
    LEFT JOIN problem_tags pt ON pt.problem_id = p.id
    LEFT JOIN tags t ON t.id = pt.tag_id
    GROUP BY p.id
    ORDER BY p.id ASC
  `).all();

  const solvedSet = userId
    ? new Set(db.prepare("SELECT problem_id FROM user_solves WHERE user_id = ?").all(userId).map(r => r.problem_id))
    : new Set();

  return rows.map((r) => ({
    ...r,
    hints: JSON.parse(r.hints || "[]"),
    tags: r.tags_raw
      ? r.tags_raw.split("|").map((t) => { const [id, name] = t.split(":"); return { id: Number(id), name }; })
      : [],
    solved: solvedSet.has(r.id),
  }));
}

export async function GET() {
  try {
    const db = getDb();
    const cookieStore = await cookies();
    const sessionId = cookieStore.get("session_id")?.value;
    const user = getSessionUser(db, sessionId);
    return NextResponse.json(getProblems(db, user?.id));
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

    const { title, category, firm, difficulty, statement, hints, examples, constraints, tagIds } = await request.json();
    if (!title?.trim()) return NextResponse.json({ error: "Title required" }, { status: 400 });

    const points = difficulty === "easy" ? 2 : difficulty === "hard" ? 10 : 5;
    const result = db.prepare(`
      INSERT INTO problems (title, category, firm, difficulty, points, statement, hints, examples, constraints)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(title.trim(), category || "", firm || "", difficulty || "medium", points, statement || "", JSON.stringify(hints || []), examples || "", constraints || "");

    const probId = result.lastInsertRowid;
    if (Array.isArray(tagIds)) {
      const insertTag = db.prepare("INSERT OR IGNORE INTO problem_tags (problem_id, tag_id) VALUES (?, ?)");
      for (const tid of tagIds) insertTag.run(probId, tid);
    }

    return NextResponse.json(getProblems(db, user.id).find(p => p.id === probId), { status: 201 });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
