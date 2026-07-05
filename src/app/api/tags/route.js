import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET() {
  try {
    const db = getDb();
    const tags = db.prepare("SELECT * FROM tags ORDER BY name ASC").all();
    return NextResponse.json(tags);
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const { name } = await request.json();
    if (!name?.trim()) return NextResponse.json({ error: "Name required" }, { status: 400 });
    const db = getDb();
    const result = db.prepare("INSERT INTO tags (name) VALUES (?)").run(name.trim());
    return NextResponse.json({ id: result.lastInsertRowid, name: name.trim() }, { status: 201 });
  } catch (e) {
    if (e.message?.includes("UNIQUE")) return NextResponse.json({ error: "Tag already exists" }, { status: 409 });
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
