import { NextResponse } from "next/server";
import { getDb, getSessionUser } from "@/lib/db";
import { cookies } from "next/headers";

export async function PUT(request, { params }) {
  try {
    const db = getDb();
    const cookieStore = await cookies();
    const user = await getSessionUser(db, cookieStore.get("session_id")?.value);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await params;
    const { title, category, firm, difficulty, statement, hints, examples, constraints, tagIds } = await request.json();
    const points = difficulty === "easy" ? 2 : difficulty === "hard" ? 10 : 5;

    await db.query(`
      UPDATE problems SET title=$1, category=$2, firm=$3, difficulty=$4, points=$5, statement=$6, hints=$7, examples=$8, constraints=$9
      WHERE id=$10
    `, [title, category || "", firm || "", difficulty || "medium", points, statement || "", JSON.stringify(hints || []), examples || "", constraints || "", id]);

    // Update tags
    await db.query("DELETE FROM problem_tags WHERE problem_id = $1", [id]);
    if (Array.isArray(tagIds)) {
      for (const tid of tagIds) {
        await db.query("INSERT INTO problem_tags (problem_id, tag_id) VALUES ($1, $2) ON CONFLICT (problem_id, tag_id) DO NOTHING", [id, tid]);
      }
    }

    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    const db = getDb();
    const cookieStore = await cookies();
    const user = await getSessionUser(db, cookieStore.get("session_id")?.value);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await params;
    await db.query("DELETE FROM problems WHERE id = $1", [id]);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
