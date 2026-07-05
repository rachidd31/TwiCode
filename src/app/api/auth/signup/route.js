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
    const existingRes = await db.query("SELECT id FROM users WHERE username = $1", [username]);
    if (existingRes.rows.length > 0) {
      return NextResponse.json({ error: "Username already taken" }, { status: 409 });
    }
    const password_hash = hashPassword(password);
    const result = await db.query("INSERT INTO users (username, password_hash) VALUES ($1, $2) RETURNING id", [username, password_hash]);
    const userId = result.rows[0].id;
    const sessionId = await createSession(db, userId);
    const response = NextResponse.json({ user: { id: userId, username } }, { status: 201 });
    response.cookies.set("session_id", sessionId, { httpOnly: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 7, path: "/" });
    return response;
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
