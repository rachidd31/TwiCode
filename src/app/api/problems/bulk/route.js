import { NextResponse } from "next/server";
import { getDb, getSessionUser } from "@/lib/db";
import { cookies } from "next/headers";

export async function POST(request) {
  try {
    const db = getDb();
    const cookieStore = await cookies();
    const user = getSessionUser(db, cookieStore.get("session_id")?.value);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { listName, problems } = await request.json();

    if (!listName?.trim()) {
      return NextResponse.json({ error: "List name is required" }, { status: 400 });
    }

    if (!Array.isArray(problems) || problems.length === 0) {
      return NextResponse.json({ error: "Problems list cannot be empty" }, { status: 400 });
    }

    // Process all insertions/updates in a transaction
    const result = db.transaction(() => {
      // 1. Get or create the list
      const listTrimmed = listName.trim();
      let list = db.prepare("SELECT id FROM lists WHERE LOWER(name) = ? AND user_id = ?").get(listTrimmed.toLowerCase(), user.id);
      let listId;
      if (list) {
        listId = list.id;
      } else {
        const insertListRes = db.prepare("INSERT INTO lists (name, user_id) VALUES (?, ?)").run(listTrimmed, user.id);
        listId = insertListRes.lastInsertRowid;
      }

      let insertedCount = 0;
      let updatedCount = 0;

      for (const p of problems) {
        if (!p.title?.trim()) continue;

        const titleTrimmed = p.title.trim();
        const categoryTrimmed = p.category?.trim() || "";
        const firmTrimmed = p.firm?.trim() || "";
        const difficulty = p.difficulty?.toLowerCase() || "medium";
        const points = difficulty === "easy" ? 2 : difficulty === "hard" ? 10 : 5;
        const statement = p.statement || "";
        const examples = p.examples || "";
        const constraints = p.constraints || "";
        const hyperlink = p.hyperlink?.trim() || "";
        const hintsJson = JSON.stringify(Array.isArray(p.hints) ? p.hints : []);

        // Try to find if the problem already exists
        let existing = null;
        if (hyperlink) {
          existing = db.prepare("SELECT id FROM problems WHERE hyperlink = ?").get(hyperlink);
        }
        if (!existing) {
          existing = db.prepare("SELECT id FROM problems WHERE LOWER(title) = ?").get(titleTrimmed.toLowerCase());
        }

        let probId;
        if (existing) {
          // Update existing problem
          probId = existing.id;
          db.prepare(`
            UPDATE problems
            SET title = ?, category = ?, firm = ?, difficulty = ?, points = ?, statement = ?, hints = ?, examples = ?, constraints = ?, hyperlink = ?
            WHERE id = ?
          `).run(titleTrimmed, categoryTrimmed, firmTrimmed, difficulty, points, statement, hintsJson, examples, constraints, hyperlink, probId);
          updatedCount++;
        } else {
          // Check if p.id is provided and available
          let useSpecificId = false;
          if (typeof p.id === "number" && p.id > 0) {
            const conflict = db.prepare("SELECT 1 FROM problems WHERE id = ?").get(p.id);
            if (!conflict) {
              useSpecificId = true;
            }
          }

          if (useSpecificId) {
            db.prepare(`
              INSERT INTO problems (id, title, category, firm, difficulty, points, statement, hints, examples, constraints, hyperlink)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `).run(p.id, titleTrimmed, categoryTrimmed, firmTrimmed, difficulty, points, statement, hintsJson, examples, constraints, hyperlink);
            probId = p.id;
          } else {
            const insertRes = db.prepare(`
              INSERT INTO problems (title, category, firm, difficulty, points, statement, hints, examples, constraints, hyperlink)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `).run(titleTrimmed, categoryTrimmed, firmTrimmed, difficulty, points, statement, hintsJson, examples, constraints, hyperlink);
            probId = insertRes.lastInsertRowid;
          }
          insertedCount++;
        }

        // Link category tag if exists or create
        if (categoryTrimmed) {
          db.prepare("INSERT OR IGNORE INTO tags (name) VALUES (?)").run(categoryTrimmed);
          const tag = db.prepare("SELECT id FROM tags WHERE LOWER(name) = ?").get(categoryTrimmed.toLowerCase());
          if (tag) {
            db.prepare("INSERT OR IGNORE INTO problem_tags (problem_id, tag_id) VALUES (?, ?)").run(probId, tag.id);
          }
        }

        // Link problem to the list
        db.prepare("INSERT OR IGNORE INTO list_problems (list_id, problem_id) VALUES (?, ?)").run(listId, probId);
      }

      return { listId, insertedCount, updatedCount };
    })();

    return NextResponse.json({
      success: true,
      listId: result.listId,
      insertedCount: result.insertedCount,
      updatedCount: result.updatedCount,
      message: `Successfully processed problems. Created ${result.insertedCount} new problems and updated ${result.updatedCount} existing problems.`
    });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
