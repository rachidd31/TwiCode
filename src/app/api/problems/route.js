import { NextResponse } from "next/server";
import { getDb, getSessionUser } from "@/lib/db";
import { cookies } from "next/headers";

async function getProblems(db, userId) {
  const res = await db.query(`
    SELECT p.*,
      STRING_AGG(t.id::text || ':' || t.name, '|') AS tags_raw
    FROM problems p
    LEFT JOIN problem_tags pt ON pt.problem_id = p.id
    LEFT JOIN tags t ON t.id = pt.tag_id
    GROUP BY p.id
    ORDER BY p.id ASC
  `);
  const rows = res.rows;

  const solvedSet = userId
    ? new Set((await db.query("SELECT problem_id FROM user_solves WHERE user_id = $1", [userId])).rows.map(r => r.problem_id))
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
    const user = await getSessionUser(db, sessionId);
    return NextResponse.json(await getProblems(db, user?.id));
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

    const { title, category, firm, difficulty, statement, hints, examples, constraints, tagIds } = await request.json();
    if (!title?.trim()) return NextResponse.json({ error: "Title required" }, { status: 400 });

    const points = difficulty === "easy" ? 2 : difficulty === "hard" ? 10 : 5;
    const result = await db.query(`
      INSERT INTO problems (title, category, firm, difficulty, points, statement, hints, examples, constraints)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING id
    `, [title.trim(), category || "", firm || "", difficulty || "medium", points, statement || "", JSON.stringify(hints || []), examples || "", constraints || ""]);

    const probId = result.rows[0].id;
    if (Array.isArray(tagIds)) {
      for (const tid of tagIds) {
        await db.query("INSERT INTO problem_tags (problem_id, tag_id) VALUES ($1, $2) ON CONFLICT (problem_id, tag_id) DO NOTHING", [probId, tid]);
      }
    }

    const probs = await getProblems(db, user.id);
    return NextResponse.json(probs.find(p => p.id === probId), { status: 201 });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
