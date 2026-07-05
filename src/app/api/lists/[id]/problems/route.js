import { NextResponse } from "next/server";
import { getDb, getSessionUser } from "@/lib/db";
import { cookies } from "next/headers";

async function requireListOwner(db, cookieStore, listId) {
  const user = getSessionUser(db, cookieStore.get("session_id")?.value);
  if (!user) return { error: "Unauthorized", status: 401 };
  const list = db.prepare("SELECT * FROM lists WHERE id = ?").get(listId);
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
    db.prepare("INSERT OR IGNORE INTO list_problems (list_id, problem_id) VALUES (?, ?)").run(id, problemId);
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
    db.prepare("DELETE FROM list_problems WHERE list_id = ? AND problem_id = ?").run(id, problemId);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
