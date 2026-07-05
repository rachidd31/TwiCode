import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET() {
  try {
    const db = getDb();
    const res = await db.query("SELECT * FROM tags ORDER BY name ASC");
    return NextResponse.json(res.rows);
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const { name } = await request.json();
    if (!name?.trim()) return NextResponse.json({ error: "Name required" }, { status: 400 });
    const db = getDb();
    const result = await db.query("INSERT INTO tags (name) VALUES ($1) RETURNING id", [name.trim()]);
    return NextResponse.json({ id: result.rows[0].id, name: name.trim() }, { status: 201 });
  } catch (e) {
    if (e.message?.toLowerCase().includes("unique") || e.code === "23505") {
      return NextResponse.json({ error: "Tag already exists" }, { status: 409 });
    }
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
