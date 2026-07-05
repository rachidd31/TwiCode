import { Pool } from "@neondatabase/serverless";
import crypto from "crypto";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

let migrationPromise = null;

async function runMigration() {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    
    await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        username VARCHAR(255) NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        streak INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW())::integer
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS sessions (
        session_id VARCHAR(255) PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        expires_at INTEGER NOT NULL
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS problems (
        id SERIAL PRIMARY KEY,
        title VARCHAR(255) NOT NULL,
        category VARCHAR(255) NOT NULL DEFAULT '',
        firm VARCHAR(255) NOT NULL DEFAULT '',
        difficulty VARCHAR(50) NOT NULL DEFAULT 'medium',
        points INTEGER NOT NULL DEFAULT 5,
        statement TEXT NOT NULL DEFAULT '',
        hints TEXT NOT NULL DEFAULT '[]',
        examples TEXT NOT NULL DEFAULT '',
        constraints TEXT NOT NULL DEFAULT '',
        hyperlink TEXT NOT NULL DEFAULT '',
        created_at INTEGER NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW())::integer
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS tags (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL UNIQUE
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS problem_tags (
        problem_id INTEGER NOT NULL REFERENCES problems(id) ON DELETE CASCADE,
        tag_id INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
        PRIMARY KEY (problem_id, tag_id)
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS user_solves (
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        problem_id INTEGER NOT NULL REFERENCES problems(id) ON DELETE CASCADE,
        solved_at INTEGER NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW())::integer,
        PRIMARY KEY (user_id, problem_id)
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS lists (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        created_at INTEGER NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW())::integer
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS list_problems (
        list_id INTEGER NOT NULL REFERENCES lists(id) ON DELETE CASCADE,
        problem_id INTEGER NOT NULL REFERENCES problems(id) ON DELETE CASCADE,
        PRIMARY KEY (list_id, problem_id)
      );
    `);

    await client.query("COMMIT");
    await seed(client);
  } catch (e) {
    await client.query("ROLLBACK");
    console.error("Migration failed:", e);
    throw e;
  } finally {
    client.release();
  }
}

async function seed(client) {
  const countRes = await client.query("SELECT COUNT(*) AS c FROM users");
  if (parseInt(countRes.rows[0].c, 10) > 0) return;

  // Seed tags
  const tagNames = ["Coding", "SQL", "ML", "Stats", "System Design", "Pandas", "Algorithms", "DP"];
  for (const t of tagNames) {
    await client.query("INSERT INTO tags (name) VALUES ($1) ON CONFLICT (name) DO NOTHING", [t]);
  }

  // Seed users
  const hashPw = (pw) => {
    const salt = crypto.randomBytes(16).toString("hex");
    const hash = crypto.scryptSync(pw, salt, 64).toString("hex");
    return `${salt}:${hash}`;
  };
  await client.query("INSERT INTO users (username, password_hash, streak) VALUES ($1, $2, $3)", ["alex", hashPw("alex123"), 12]);
  await client.query("INSERT INTO users (username, password_hash, streak) VALUES ($1, $2, $3)", ["sarah", hashPw("sarah123"), 9]);

  // Seed problems
  const seedProblems = [
    { title: "Two Sum / variant with duplicate handling", category: "Coding", firm: "QuantumBlack", difficulty: "easy", points: 2, statement: "Given an array of integers nums and an integer target, return indices of two numbers such that they add up to target.", hints: JSON.stringify(["Use a hash map to store seen values and their indices.", "For the variant: iterate through and collect all unique pairs.", "Time complexity: O(n) expected."]), examples: "Input: nums = [2,7,11,15], target = 9\nOutput: [0,1]", constraints: "Array length up to 10^5." },
    { title: "Reverse a linked list, then detect a cycle", category: "Coding", firm: "BCG X", difficulty: "easy", points: 2, statement: "Part 1: Reverse a singly linked list. Part 2: Detect if a linked list has a cycle using Floyd's algorithm.", hints: JSON.stringify(["Use three pointers for reversal: prev, current, next.", "For cycle detection: slow pointer moves 1 step, fast pointer moves 2 steps."]), examples: "Input: 1 -> 2 -> 3 -> 4 -> null\nReversed: 4 -> 3 -> 2 -> 1 -> null", constraints: "Solve it using O(1) memory." },
    { title: "Implement LRU cache", category: "Coding", firm: "BCG X", difficulty: "medium", points: 5, statement: "Design a data structure that follows the constraints of a Least Recently Used (LRU) cache.", hints: JSON.stringify(["Use a doubly-linked list + hash map.", "On get/put, move the node to the head (most recent)."]), examples: "LRUCache(2) → put(1,1) put(2,2) get(1)=1 put(3,3)→evicts 2 get(2)=-1", constraints: "1 ≤ capacity ≤ 3000." },
    { title: "Merge intervals (scheduling-style)", category: "Coding", firm: "QuantumBlack", difficulty: "medium", points: 5, statement: "Given an array of intervals, merge all overlapping intervals.", hints: JSON.stringify(["Sort by start time first.", "Iterate and merge if current interval overlaps with the last merged one."]), examples: "Input: [[1,3],[2,6],[8,10],[15,18]]\nOutput: [[1,6],[8,10],[15,18]]", constraints: "1 ≤ intervals.length ≤ 10^4." },
    { title: "Valid parentheses / balanced brackets", category: "Coding", firm: "Pfizer", difficulty: "easy", points: 2, statement: "Given a string containing '(', ')', '{', '}', '[' and ']', determine if the string is valid.", hints: JSON.stringify(["Use a stack.", "Push open brackets, pop and match on close brackets."]), examples: "'()[]{}'  → true\n'(]'     → false", constraints: "1 ≤ s.length ≤ 10^4." },
    { title: "Self-join: employees earning more than manager", category: "SQL", firm: "Pfizer", difficulty: "easy", points: 2, statement: "Employee table with id, name, salary, manager_id. Find employees earning more than their direct manager.", hints: JSON.stringify(["Self-join: e.manager_id = m.id.", "Filter: e.salary > m.salary."]), examples: "SELECT e.name FROM Employee e JOIN Employee m ON e.manager_id = m.id WHERE e.salary > m.salary;", constraints: "Return employee name, salary, manager name, manager salary." },
    { title: "Top 3 drugs by region using window functions", category: "SQL", firm: "BCG X", difficulty: "medium", points: 5, statement: "DrugSales: region, drug_name, sales_amount. Find top 3 best-selling drugs per region using RANK().", hints: JSON.stringify(["RANK() OVER (PARTITION BY region ORDER BY SUM(sales_amount) DESC).", "Wrap in CTE, filter WHERE rank <= 3."]), examples: "WITH ranked AS (...) SELECT * FROM ranked WHERE rnk <= 3;", constraints: "Discuss which ranking function to use and why." },
    { title: "Detect duplicate patient records", category: "SQL", firm: "Pfizer", difficulty: "easy", points: 2, statement: "Patients table. Identify duplicates by name, DOB, email. Write de-duplication query keeping earliest patient_id.", hints: JSON.stringify(["GROUP BY with HAVING COUNT(*) > 1.", "For de-dup: use ROW_NUMBER() or MIN(patient_id)."]), examples: "SELECT first_name, last_name, COUNT(*) FROM Patients GROUP BY first_name, last_name HAVING COUNT(*) > 1;", constraints: "Keep record with earliest patient_id." },
    { title: "Handle missing values with three imputation strategies", category: "Coding", firm: "QuantumBlack", difficulty: "medium", points: 5, statement: "Implement mean/median for numeric, mode for categorical, forward-fill for time-series. Write a function that applies the right strategy per column.", hints: JSON.stringify(["Use df.select_dtypes() to separate numeric/categorical.", "fillna() with method='ffill'/'bfill' for time-series."]), examples: "def impute(df): ...", constraints: "Justify each imputation choice." },
    { title: "Find k-th largest element (heap-based)", category: "Coding", firm: "QuantumBlack", difficulty: "medium", points: 5, statement: "Given an integer array nums and integer k, return the kth largest element.", hints: JSON.stringify(["Use min-heap of size k.", "Or quickselect for O(n) average."]), examples: "[3,2,1,5,6,4], k=2 → 5\n[3,2,3,1,2,4,5,5,6], k=4 → 4", constraints: "1 ≤ k ≤ nums.length ≤ 10^5." },
  ];

  for (const p of seedProblems) {
    const hyperlink = p.hyperlink || "";
    const res = await client.query(`
      INSERT INTO problems (title, category, firm, difficulty, points, statement, hints, examples, constraints, hyperlink)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING id
    `, [p.title, p.category, p.firm, p.difficulty, p.points, p.statement, p.hints, p.examples, p.constraints, hyperlink]);

    const probId = res.rows[0].id;
    const tagRes = await client.query("SELECT id FROM tags WHERE name = $1", [p.category]);
    if (tagRes.rows.length > 0) {
      await client.query("INSERT INTO problem_tags (problem_id, tag_id) VALUES ($1, $2) ON CONFLICT DO NOTHING", [probId, tagRes.rows[0].id]);
    }
  }
}

export function getDb() {
  if (!migrationPromise) {
    migrationPromise = runMigration();
  }
  return {
    query: async (text, params) => {
      await migrationPromise;
      return pool.query(text, params);
    },
    pool,
    transaction: (fn) => {
      return async (...args) => {
        await migrationPromise;
        const client = await pool.connect();
        try {
          await client.query("BEGIN");
          const res = await fn(client, ...args);
          await client.query("COMMIT");
          return res;
        } catch (e) {
          await client.query("ROLLBACK");
          throw e;
        } finally {
          client.release();
        }
      };
    }
  };
}

export async function createSession(db, userId) {
  const sessionId = crypto.randomBytes(32).toString("hex");
  const expiresAt = Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7; // 7 days
  await db.query("INSERT INTO sessions (session_id, user_id, expires_at) VALUES ($1, $2, $3)", [sessionId, userId, expiresAt]);
  return sessionId;
}

export async function getSessionUser(db, sessionId) {
  if (!sessionId) return null;
  const now = Math.floor(Date.now() / 1000);
  const res = await db.query(`
    SELECT u.id, u.username, u.streak
    FROM sessions s
    JOIN users u ON s.user_id = u.id
    WHERE s.session_id = $1 AND s.expires_at > $2
  `, [sessionId, now]);
  return res.rows[0] || null;
}

export async function deleteSession(db, sessionId) {
  await db.query("DELETE FROM sessions WHERE session_id = $1", [sessionId]);
}

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password, stored) {
  const [salt, hash] = stored.split(":");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return derived === hash;
}
