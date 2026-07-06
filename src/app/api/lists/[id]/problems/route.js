import { NextResponse } from "next/server";
import { getDb, getSessionUser } from "@/lib/db";
import { cookies } from "next/headers";

async function requireListOwner(db, cookieStore, listId) {
  const user = await getSessionUser(db, cookieStore.get("session_id")?.value);
  if (!user) return { error: "Unauthorized", status: 401 };
  const res = await db.query("SELECT * FROM lists WHERE id = $1", [listId]);
  const list = res.rows[0];
  if (!list) return { error: "List not found", status: 404 };
  if (list.user_id !== user.id) return { error: "Forbidden", status: 403 };
  return { user, list };
}

export async function POST(request, { params }) {
  try {
    const db = getDb();
    const cookieStore = await cookies();
    const { id } = await params;
    const check = await requireListOwner(db, cookieStore, id);
    if (check.error) return NextResponse.json({ error: check.error }, { status: check.status });

    const { problemId } = await request.json();
    await db.query(
      "INSERT INTO list_problems (list_id, problem_id) VALUES ($1, $2) ON CONFLICT (list_id, problem_id) DO NOTHING",
      [id, problemId]
    );
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    const db = getDb();
    const cookieStore = await cookies();
    const { id } = await params;
    const check = await requireListOwner(db, cookieStore, id);
    if (check.error) return NextResponse.json({ error: check.error }, { status: check.status });

    const { problemId } = await request.json();
    await db.query("DELETE FROM list_problems WHERE list_id = $1 AND problem_id = $2", [id, problemId]);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
