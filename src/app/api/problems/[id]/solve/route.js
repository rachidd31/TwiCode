import { NextResponse } from "next/server";
import { getDb, getSessionUser } from "@/lib/db";
import { cookies } from "next/headers";

export async function POST(request, { params }) {
  try {
    const db = getDb();
    const cookieStore = await cookies();
    const user = await getSessionUser(db, cookieStore.get("session_id")?.value);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await params;
    const existingRes = await db.query("SELECT 1 FROM user_solves WHERE user_id = $1 AND problem_id = $2", [user.id, id]);
    const existing = existingRes.rows[0];
    if (existing) {
      await db.query("DELETE FROM user_solves WHERE user_id = $1 AND problem_id = $2", [user.id, id]);
      return NextResponse.json({ solved: false });
    } else {
      await db.query("INSERT INTO user_solves (user_id, problem_id) VALUES ($1, $2)", [user.id, id]);
      return NextResponse.json({ solved: true });
    }
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
