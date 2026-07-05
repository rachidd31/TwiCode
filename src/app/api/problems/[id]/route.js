import { NextResponse } from "next/server";
import { getDb, getSessionUser } from "@/lib/db";
import { cookies } from "next/headers";

export async function PUT(request, { params }) {
  try {
    const db = getDb();
    const cookieStore = await cookies();
    const user = getSessionUser(db, cookieStore.get("session_id")?.value);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await params;
    const { title, category, firm, difficulty, statement, hints, examples, constraints, tagIds } = await request.json();
    const points = difficulty === "easy" ? 2 : difficulty === "hard" ? 10 : 5;

    db.prepare(`
      UPDATE problems SET title=?, category=?, firm=?, difficulty=?, points=?, statement=?, hints=?, examples=?, constraints=?
      WHERE id=?
    `).run(title, category || "", firm || "", difficulty || "medium", points, statement || "", JSON.stringify(hints || []), examples || "", constraints || "", id);

    // Update tags
    db.prepare("DELETE FROM problem_tags WHERE problem_id = ?").run(id);
    if (Array.isArray(tagIds)) {
      const insertTag = db.prepare("INSERT OR IGNORE INTO problem_tags (problem_id, tag_id) VALUES (?, ?)");
      for (const tid of tagIds) insertTag.run(id, tid);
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
    const user = getSessionUser(db, cookieStore.get("session_id")?.value);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await params;
    db.prepare("DELETE FROM problems WHERE id = ?").run(id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
