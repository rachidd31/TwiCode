import { NextResponse } from "next/server";
import { getDb, getSessionUser } from "@/lib/db";
import { cookies } from "next/headers";

export async function POST(request) {
  try {
    const db = getDb();
    const cookieStore = await cookies();
    const user = await getSessionUser(db, cookieStore.get("session_id")?.value);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { listName, problems } = await request.json();

    if (!listName?.trim()) {
      return NextResponse.json({ error: "List name is required" }, { status: 400 });
    }

    if (!Array.isArray(problems) || problems.length === 0) {
      return NextResponse.json({ error: "Problems list cannot be empty" }, { status: 400 });
    }

    // Process all insertions/updates in a transaction
    const transactionFn = db.transaction(async (tx) => {
      // 1. Get or create the list
      const listTrimmed = listName.trim();
      const listRes = await tx.query("SELECT id FROM lists WHERE LOWER(name) = $1 AND user_id = $2", [listTrimmed.toLowerCase(), user.id]);
      let list = listRes.rows[0];
      let listId;
      if (list) {
        listId = list.id;
      } else {
        const insertListRes = await tx.query("INSERT INTO lists (name, user_id) VALUES ($1, $2) RETURNING id", [listTrimmed, user.id]);
        listId = insertListRes.rows[0].id;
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
          const existRes = await tx.query("SELECT id FROM problems WHERE hyperlink = $1", [hyperlink]);
          existing = existRes.rows[0];
        }
        if (!existing) {
          const existRes = await tx.query("SELECT id FROM problems WHERE LOWER(title) = $1", [titleTrimmed.toLowerCase()]);
          existing = existRes.rows[0];
        }

        let probId;
        if (existing) {
          // Update existing problem
          probId = existing.id;
          await tx.query(`
            UPDATE problems
            SET title = $1, category = $2, firm = $3, difficulty = $4, points = $5, statement = $6, hints = $7, examples = $8, constraints = $9, hyperlink = $10
            WHERE id = $11
          `, [titleTrimmed, categoryTrimmed, firmTrimmed, difficulty, points, statement, hintsJson, examples, constraints, hyperlink, probId]);
          updatedCount++;
        } else {
          // Check if p.id is provided and available
          let useSpecificId = false;
          if (typeof p.id === "number" && p.id > 0) {
            const conflictRes = await tx.query("SELECT 1 FROM problems WHERE id = $1", [p.id]);
            if (conflictRes.rows.length === 0) {
              useSpecificId = true;
            }
          }

          if (useSpecificId) {
            await tx.query(`
              INSERT INTO problems (id, title, category, firm, difficulty, points, statement, hints, examples, constraints, hyperlink)
              VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
            `, [p.id, titleTrimmed, categoryTrimmed, firmTrimmed, difficulty, points, statement, hintsJson, examples, constraints, hyperlink]);
            probId = p.id;
          } else {
            const insertRes = await tx.query(`
              INSERT INTO problems (title, category, firm, difficulty, points, statement, hints, examples, constraints, hyperlink)
              VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
              RETURNING id
            `, [titleTrimmed, categoryTrimmed, firmTrimmed, difficulty, points, statement, hintsJson, examples, constraints, hyperlink]);
            probId = insertRes.rows[0].id;
          }
          insertedCount++;
        }

        // Link category tag if exists or create
        if (categoryTrimmed) {
          await tx.query("INSERT INTO tags (name) VALUES ($1) ON CONFLICT (name) DO NOTHING", [categoryTrimmed]);
          const tagRes = await tx.query("SELECT id FROM tags WHERE LOWER(name) = $1", [categoryTrimmed.toLowerCase()]);
          const tag = tagRes.rows[0];
          if (tag) {
            await tx.query("INSERT INTO problem_tags (problem_id, tag_id) VALUES ($1, $2) ON CONFLICT (problem_id, tag_id) DO NOTHING", [probId, tag.id]);
          }
        }

        // Link problem to the list
        await tx.query("INSERT INTO list_problems (list_id, problem_id) VALUES ($1, $2) ON CONFLICT (list_id, problem_id) DO NOTHING", [listId, probId]);
      }

      return { listId, insertedCount, updatedCount };
    });
    const result = await transactionFn();
    console.log("Transaction result returned:", result);

    return NextResponse.json({
      success: true,
      listId: result?.listId,
      insertedCount: result?.insertedCount,
      updatedCount: result?.updatedCount,
      message: `Successfully processed problems. Created ${result?.insertedCount} new problems and updated ${result?.updatedCount} existing problems.`
    });
  } catch (e) {
    console.error("Error in bulk import API:", e);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
