import { NextResponse } from "next/server";
import { getDb, getSessionUser } from "@/lib/db";
import { cookies } from "next/headers";

export async function POST(request, { params }) {
  try {
    const db = getDb();
    const cookieStore = await cookies();
    const user = getSessionUser(db, cookieStore.get("session_id")?.value);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await params;
    const existing = db.prepare("SELECT 1 FROM user_solves WHERE user_id = ? AND problem_id = ?").get(user.id, id);
    if (existing) {
      db.prepare("DELETE FROM user_solves WHERE user_id = ? AND problem_id = ?").run(user.id, id);
      return NextResponse.json({ solved: false });
    } else {
      db.prepare("INSERT INTO user_solves (user_id, problem_id) VALUES (?, ?)").run(user.id, id);
      return NextResponse.json({ solved: true });
    }
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
