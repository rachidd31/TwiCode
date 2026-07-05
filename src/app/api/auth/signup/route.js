import { NextResponse } from "next/server";
import { getDb, hashPassword, createSession } from "@/lib/db";

export async function POST(request) {
  try {
    const { username, password } = await request.json();
    if (!username || !password) {
      return NextResponse.json({ error: "Username and password required" }, { status: 400 });
    }
    if (username.length < 3 || password.length < 6) {
      return NextResponse.json({ error: "Username min 3 chars, password min 6 chars" }, { status: 400 });
    }
    const db = getDb();
    const existing = db.prepare("SELECT id FROM users WHERE username = ?").get(username);
    if (existing) {
      return NextResponse.json({ error: "Username already taken" }, { status: 409 });
    }
    const password_hash = hashPassword(password);
    const result = db.prepare("INSERT INTO users (username, password_hash) VALUES (?, ?)").run(username, password_hash);
    const sessionId = createSession(db, result.lastInsertRowid);
    const response = NextResponse.json({ user: { id: result.lastInsertRowid, username } }, { status: 201 });
    response.cookies.set("session_id", sessionId, { httpOnly: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 7, path: "/" });
    return response;
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
