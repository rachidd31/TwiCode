import { NextResponse } from "next/server";
import { getDb, verifyPassword, createSession } from "@/lib/db";

export async function POST(request) {
  try {
    const { username, password } = await request.json();
    if (!username || !password) {
      return NextResponse.json({ error: "Username and password required" }, { status: 400 });
    }
    const db = getDb();
    const res = await db.query("SELECT id, username, password_hash, streak FROM users WHERE username = $1", [username]);
    const user = res.rows[0];
    if (!user || !verifyPassword(password, user.password_hash)) {
      return NextResponse.json({ error: "Invalid username or password" }, { status: 401 });
    }
    const sessionId = await createSession(db, user.id);
    const response = NextResponse.json({ user: { id: user.id, username: user.username, streak: user.streak } });
    response.cookies.set("session_id", sessionId, { httpOnly: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 7, path: "/" });
    return response;
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
