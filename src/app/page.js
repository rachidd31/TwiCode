"use client";
/* eslint-disable react-hooks/set-state-in-effect */


import { useState, useEffect, useCallback } from "react";

// ─── Utility ────────────────────────────────────────────────────────────────
const api = (url, opts = {}) =>
  fetch(url, { headers: { "Content-Type": "application/json" }, ...opts }).then((r) => r.json());

// ─── Components ─────────────────────────────────────────────────────────────

function Modal({ title, onClose, children, footer }) {
  return (
    <div className="modal-overlay active" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-section">
            <div className="modal-title">{title}</div>
          </div>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-footer">{footer}</div>}
      </div>
    </div>
  );
}

function AuthModal({ onClose, onAuth }) {
  const [mode, setMode] = useState("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/signup";
    const data = await api(endpoint, { method: "POST", body: JSON.stringify({ username, password }) });
    setLoading(false);
    if (data.error) { setError(data.error); return; }
    onAuth(data.user);
    onClose();
  };

  return (
    <Modal title={mode === "login" ? "Sign In" : "Create Account"} onClose={onClose}
      footer={
        <>
          <button className="modal-btn" onClick={() => { setMode(m => m === "login" ? "signup" : "login"); setError(""); }}>
            {mode === "login" ? "Need an account? Sign up" : "Already have an account? Sign in"}
          </button>
          <button className="modal-btn primary" onClick={submit} disabled={loading}>
            {loading ? "Loading…" : mode === "login" ? "Sign In" : "Sign Up"}
          </button>
        </>
      }>
      <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
        {error && <div style={{ color: "var(--hard)", background: "rgba(255,55,95,0.1)", padding: "10px 14px", borderRadius: "6px", fontSize: "13px" }}>{error}</div>}
        <div>
          <label style={{ display: "block", color: "var(--muted)", fontSize: "12px", marginBottom: "6px", textTransform: "uppercase", letterSpacing: "0.5px" }}>Username</label>
          <input className="search-box" style={{ width: "100%" }} value={username} onChange={e => setUsername(e.target.value)} placeholder="username" autoFocus />
        </div>
        <div>
          <label style={{ display: "block", color: "var(--muted)", fontSize: "12px", marginBottom: "6px", textTransform: "uppercase", letterSpacing: "0.5px" }}>Password</label>
          <input className="search-box" style={{ width: "100%" }} type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="password" />
        </div>
      </form>
    </Modal>
  );
}

function ProblemModal({ problem, user, onClose, onSolveToggle }) {
  const isSolved = problem.solved;
  return (
    <Modal
      title=""
      onClose={onClose}
      footer={
        <>
          <button className="modal-btn" onClick={onClose}>Close</button>
          {user && (
            <button
              className={`modal-btn ${isSolved ? "" : "p1-btn"}`}
              onClick={() => onSolveToggle(problem.id)}
            >
              {isSolved ? "✓ Solved — Unmark" : "Mark as Solved"}
            </button>
          )}
        </>
      }
    >
      <div style={{ marginBottom: "6px", color: "var(--muted)", fontSize: "13px" }}>Problem #{problem.id}</div>
      <div style={{ fontSize: "20px", fontWeight: 700, color: "#fff", marginBottom: "12px" }}>{problem.title}</div>
      <div className="modal-meta" style={{ marginBottom: "20px" }}>
        <div className="modal-meta-item">📂 {problem.category}</div>
        <div className="modal-meta-item">🏢 {problem.firm}</div>
        <div className="modal-meta-item"><span className={`difficulty ${problem.difficulty}`}>{problem.difficulty}</span></div>
        <div className="modal-meta-item">⚡ {problem.points} pts</div>
        {problem.tags?.length > 0 && (
          <div className="modal-meta-item">🏷️ {problem.tags.map(t => t.name).join(", ")}</div>
        )}
      </div>

      {problem.statement && (
        <div className="modal-section">
          <h3>📝 Problem Statement</h3>
          <p className="statement-text" dangerouslySetInnerHTML={{ __html: problem.statement }} />
        </div>
      )}
      {problem.examples && (
        <div className="modal-section">
          <h3>💡 Examples</h3>
          <pre style={{ background: "var(--card-2)", padding: "16px", borderRadius: "8px", overflow: "auto", border: "1px solid var(--border)", color: "var(--text)", fontSize: "13px" }}>
            {problem.examples}
          </pre>
        </div>
      )}
      {problem.constraints && (
        <div className="modal-section">
          <h3>⚙️ Constraints</h3>
          <p>{problem.constraints}</p>
        </div>
      )}
      {Array.isArray(problem.hints) && problem.hints.length > 0 && (
        <div className="modal-section">
          <h3>🔑 Hints</h3>
          <ul>
            {problem.hints.map((h, i) => <li key={i}>{h}</li>)}
          </ul>
        </div>
      )}
    </Modal>
  );
}

function ProblemForm({ problem, tags, onSave, onClose }) {
  const [form, setForm] = useState({
    title: problem?.title || "",
    category: problem?.category || "",
    firm: problem?.firm || "",
    difficulty: problem?.difficulty || "medium",
    statement: problem?.statement || "",
    hints: Array.isArray(problem?.hints) ? problem.hints.join("\n") : "",
    examples: problem?.examples || "",
    constraints: problem?.constraints || "",
    tagIds: problem?.tags?.map(t => t.id) || [],
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const toggleTag = (id) => {
    setForm(f => ({
      ...f,
      tagIds: f.tagIds.includes(id) ? f.tagIds.filter(t => t !== id) : [...f.tagIds, id]
    }));
  };

  const submit = async () => {
    setError("");
    if (!form.title.trim()) { setError("Title is required"); return; }
    setLoading(true);
    const body = { ...form, hints: form.hints.split("\n").filter(Boolean) };
    const url = problem ? `/api/problems/${problem.id}` : "/api/problems";
    const method = problem ? "PUT" : "POST";
    const data = await api(url, { method, body: JSON.stringify(body) });
    setLoading(false);
    if (data.error) { setError(data.error); return; }
    onSave();
  };

  const field = (label, key, type = "text") => (
    <div style={{ marginBottom: "14px" }}>
      <label style={{ display: "block", color: "var(--muted)", fontSize: "11px", marginBottom: "6px", textTransform: "uppercase", letterSpacing: "0.5px" }}>{label}</label>
      {type === "textarea" ? (
        <textarea
          className="search-box"
          style={{ width: "100%", minHeight: "80px", resize: "vertical" }}
          value={form[key]}
          onChange={e => set(key, e.target.value)}
        />
      ) : type === "select" ? (
        <select className="search-box" style={{ width: "100%" }} value={form[key]} onChange={e => set(key, e.target.value)}>
          <option value="easy">Easy</option>
          <option value="medium">Medium</option>
          <option value="hard">Hard</option>
        </select>
      ) : (
        <input className="search-box" style={{ width: "100%" }} type="text" value={form[key]} onChange={e => set(key, e.target.value)} />
      )}
    </div>
  );

  return (
    <Modal
      title={problem ? "Edit Problem" : "New Problem"}
      onClose={onClose}
      footer={
        <>
          {error && <span style={{ color: "var(--hard)", fontSize: "12px" }}>{error}</span>}
          <button className="modal-btn" onClick={onClose}>Cancel</button>
          <button className="modal-btn primary" onClick={submit} disabled={loading}>{loading ? "Saving…" : "Save"}</button>
        </>
      }
    >
      {field("Title", "title")}
      {field("Category", "category")}
      {field("Firm / Source", "firm")}
      {field("Difficulty", "difficulty", "select")}
      {field("Problem Statement", "statement", "textarea")}
      {field("Examples", "examples", "textarea")}
      {field("Constraints / Follow-ups", "constraints")}
      {field("Hints (one per line)", "hints", "textarea")}
      <div style={{ marginBottom: "14px" }}>
        <label style={{ display: "block", color: "var(--muted)", fontSize: "11px", marginBottom: "8px", textTransform: "uppercase", letterSpacing: "0.5px" }}>Tags</label>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
          {tags.map(t => (
            <span
              key={t.id}
              className={`filter-chip ${form.tagIds.includes(t.id) ? "active" : ""}`}
              style={{ cursor: "pointer" }}
              onClick={() => toggleTag(t.id)}
            >
              {t.name}
            </span>
          ))}
        </div>
      </div>
    </Modal>
  );
}

function TagsManager({ tags, onUpdate }) {
  const [newName, setNewName] = useState("");
  const [editId, setEditId] = useState(null);
  const [editName, setEditName] = useState("");
  const [error, setError] = useState("");

  const createTag = async () => {
    if (!newName.trim()) return;
    setError("");
    const data = await api("/api/tags", { method: "POST", body: JSON.stringify({ name: newName.trim() }) });
    if (data.error) { setError(data.error); return; }
    setNewName("");
    onUpdate();
  };

  const updateTag = async (id) => {
    if (!editName.trim()) return;
    await api(`/api/tags/${id}`, { method: "PUT", body: JSON.stringify({ name: editName.trim() }) });
    setEditId(null);
    onUpdate();
  };

  const deleteTag = async (id) => {
    if (!confirm("Delete this tag?")) return;
    await api(`/api/tags/${id}`, { method: "DELETE" });
    onUpdate();
  };

  return (
    <div>
      <div style={{ display: "flex", gap: "8px", marginBottom: "16px" }}>
        <input className="search-box" style={{ flex: 1 }} placeholder="New tag name…" value={newName} onChange={e => setNewName(e.target.value)} onKeyDown={e => e.key === "Enter" && createTag()} />
        <button className="modal-btn primary" onClick={createTag}>Add Tag</button>
      </div>
      {error && <div style={{ color: "var(--hard)", fontSize: "12px", marginBottom: "10px" }}>{error}</div>}
      <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
        {tags.map(t => (
          <div key={t.id} style={{ display: "flex", alignItems: "center", gap: "8px", background: "var(--card-2)", padding: "10px 14px", borderRadius: "8px" }}>
            {editId === t.id ? (
              <>
                <input className="search-box" style={{ flex: 1 }} value={editName} onChange={e => setEditName(e.target.value)} onKeyDown={e => e.key === "Enter" && updateTag(t.id)} autoFocus />
                <button className="modal-btn primary" onClick={() => updateTag(t.id)}>Save</button>
                <button className="modal-btn" onClick={() => setEditId(null)}>Cancel</button>
              </>
            ) : (
              <>
                <span style={{ flex: 1, color: "#fff" }}>{t.name}</span>
                <button className="modal-btn" onClick={() => { setEditId(t.id); setEditName(t.name); }}>Edit</button>
                <button className="modal-btn" style={{ color: "var(--hard)", borderColor: "var(--hard)" }} onClick={() => deleteTag(t.id)}>Delete</button>
              </>
            )}
          </div>
        ))}
        {tags.length === 0 && <div style={{ color: "var(--muted)", textAlign: "center", padding: "20px" }}>No tags yet. Create one above.</div>}
      </div>
    </div>
  );
}

function ListsManager({ lists, problems, onUpdate }) {
  const [newName, setNewName] = useState("");
  const [selectedList, setSelectedList] = useState(null);
  const [loading, setLoading] = useState(false);

  const createList = async () => {
    if (!newName.trim()) return;
    setLoading(true);
    const data = await api("/api/lists", { method: "POST", body: JSON.stringify({ name: newName.trim() }) });
    setLoading(false);
    if (!data.error) { setNewName(""); onUpdate(); }
  };

  const deleteList = async (id) => {
    if (!confirm("Delete this list?")) return;
    await api(`/api/lists/${id}`, { method: "DELETE" });
    if (selectedList?.id === id) setSelectedList(null);
    onUpdate();
  };

  const toggleProblem = async (listId, problemId, inList) => {
    const method = inList ? "DELETE" : "POST";
    await api(`/api/lists/${listId}/problems`, { method, body: JSON.stringify({ problemId }) });
    onUpdate();
  };

  const activeList = lists.find(l => l.id === selectedList?.id);

  return (
    <div>
      {/* Create new list */}
      <div style={{ display: "flex", gap: "8px", marginBottom: "16px" }}>
        <input className="search-box" style={{ flex: 1 }} placeholder="New list name…" value={newName} onChange={e => setNewName(e.target.value)} onKeyDown={e => e.key === "Enter" && createList()} />
        <button className="modal-btn primary" onClick={createList} disabled={loading}>Create List</button>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: selectedList ? "200px 1fr" : "1fr", gap: "16px" }}>
        {/* Lists sidebar */}
        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
          {lists.map(l => (
            <div key={l.id} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "10px 12px", background: selectedList?.id === l.id ? "rgba(255,107,53,0.15)" : "var(--card-2)", borderRadius: "8px", border: selectedList?.id === l.id ? "1px solid var(--accent)" : "1px solid transparent", cursor: "pointer" }}
              onClick={() => setSelectedList(l)}>
              <span style={{ flex: 1, color: "#fff", fontSize: "13px" }}>📋 {l.name}</span>
              <span style={{ color: "var(--muted)", fontSize: "11px" }}>{l.problem_count}</span>
              <button className="solve-btn" style={{ marginRight: 0 }} onClick={e => { e.stopPropagation(); deleteList(l.id); }}>✕</button>
            </div>
          ))}
          {lists.length === 0 && <div style={{ color: "var(--muted)", fontSize: "13px", padding: "10px" }}>No lists yet.</div>}
        </div>

        {/* Problem picker for selected list */}
        {activeList && (
          <div>
            <div style={{ color: "var(--accent)", fontWeight: 600, marginBottom: "10px", fontSize: "13px" }}>
              Manage problems in &quot;{activeList.name}&quot;
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "6px", maxHeight: "300px", overflowY: "auto" }}>
              {problems.map(p => {
                const inList = activeList.problemIds?.includes(p.id);
                return (
                  <div key={p.id} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "8px 12px", background: inList ? "rgba(74,144,226,0.1)" : "var(--card-2)", borderRadius: "6px", border: inList ? "1px solid var(--blue)" : "1px solid transparent" }}>
                    <span style={{ flex: 1, fontSize: "13px", color: inList ? "#fff" : "var(--muted)" }}>#{p.id} {p.title}</span>
                    <span className={`difficulty ${p.difficulty}`}>{p.difficulty}</span>
                    <button className={`solve-btn ${inList ? "p1-solved" : ""}`} onClick={() => toggleProblem(activeList.id, p.id, inList)}>
                      {inList ? "Remove" : "Add"}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function BulkImportModal({ user, onClose, onImportSuccess }) {
  const [jsonText, setJsonText] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [isValidJson, setIsValidJson] = useState(null);

  const handleJsonChange = (e) => {
    const val = e.target.value;
    setJsonText(val);
    if (!val.trim()) {
      setIsValidJson(null);
      setError("");
      return;
    }
    try {
      const parsed = JSON.parse(val);
      if (!parsed.listName) {
        setIsValidJson(false);
        setError("Missing 'listName' property in JSON.");
      } else if (!Array.isArray(parsed.problems)) {
        setIsValidJson(false);
        setError("Missing 'problems' array in JSON.");
      } else {
        setIsValidJson(true);
        setError("");
      }
    } catch (err) {
      setIsValidJson(false);
      setError("Invalid JSON format: " + err.message);
    }
  };

  const populateTemplate = () => {
    const template = {
      listName: "ddh1ub7t",
      problems: [
        {
          id: 146,
          title: "LRU Cache",
          category: "Design",
          firm: "Amazon",
          difficulty: "medium",
          statement: "Design a data structure that follows the constraints of a Least Recently Used (LRU) cache supporting get and put in O(1) time.",
          hints: [
            "Use a hash map combined with a doubly linked list.",
            "The hash map links keys to node references in the list for O(1) lookups.",
            "Move accessed or updated nodes to the head (most recently used position).",
            "Evict nodes from the tail (least recently used position) when the capacity is exceeded."
          ],
          examples: "<pre><code>cache = LRUCache(2)\ncache.put(1, 1)\ncache.put(2, 2)\ncache.get(1) # returns 1\ncache.put(3, 3) # evicts key 2\ncache.get(2) # returns -1</code></pre>",
          constraints: "Capacity >= 1. Both get and put operations must run in O(1) average time complexity.",
          hyperlink: "https://leetcode.com/problems/lru-cache"
        },
        {
          id: 206,
          title: "Reverse Linked List",
          category: "Linked List",
          firm: "Microsoft",
          difficulty: "easy",
          statement: "Given the head of a singly linked list, reverse the list and return its new head.",
          hints: [
            "This problem can be solved iteratively or recursively.",
            "Iterative approach: use three pointers (prev, curr, next) to reverse the next links on the fly."
          ],
          examples: "<pre><code>Input: 1 -> 2 -> 3 -> Null\nOutput: 3 -> 2 -> 1 -> Null</code></pre>",
          constraints: "The number of nodes in the list is in the range [0, 5000]. Node values are between -5000 and 5000.",
          hyperlink: "https://leetcode.com/problems/reverse-linked-list"
        }
      ]
    };
    setJsonText(JSON.stringify(template, null, 2));
    setIsValidJson(true);
    setError("");
  };

  const submit = async () => {
    setError("");
    setSuccessMessage("");
    if (!jsonText.trim()) {
      setError("Please paste your JSON payload first.");
      return;
    }

    let parsed;
    try {
      parsed = JSON.parse(jsonText);
    } catch (err) {
      setError("Invalid JSON format. Please correct it before submitting.");
      return;
    }

    if (!parsed.listName?.trim()) {
      setError("JSON must contain a non-empty 'listName' property.");
      return;
    }

    if (!Array.isArray(parsed.problems) || parsed.problems.length === 0) {
      setError("JSON must contain a non-empty 'problems' array.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/problems/bulk", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(parsed),
      });

      const result = await response.json();
      setLoading(false);

      if (!response.ok || result.error) {
        setError(result.error || "An error occurred during bulk import.");
      } else {
        setSuccessMessage(result.message);
        setTimeout(() => {
          onImportSuccess();
          onClose();
        }, 2000);
      }
    } catch (err) {
      setLoading(false);
      setError("Network or system error: " + err.message);
    }
  };

  return (
    <Modal
      title="📥 Bulk Import Problems"
      onClose={onClose}
      footer={
        <>
          <button className="modal-btn" onClick={populateTemplate} style={{ marginRight: "auto" }}>
            📋 Load Sample Template
          </button>
          <button className="modal-btn" onClick={onClose}>
            Cancel
          </button>
          <button
            className="modal-btn primary"
            onClick={submit}
            disabled={loading || isValidJson === false || !jsonText.trim()}
          >
            {loading ? "Importing…" : "Import Problems"}
          </button>
        </>
      }
    >
      <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
        <p style={{ color: "var(--muted)", fontSize: "13px", lineHeight: "1.5" }}>
          Paste a JSON payload containing a <code>listName</code> and an array of <code>problems</code> to create or update a list in bulk.
        </p>

        {error && (
          <div style={{ color: "var(--hard)", background: "rgba(255,55,95,0.1)", padding: "10px 14px", borderRadius: "6px", fontSize: "13px" }}>
            ⚠️ {error}
          </div>
        )}

        {successMessage && (
          <div style={{ color: "var(--easy)", background: "rgba(0,184,163,0.1)", padding: "10px 14px", borderRadius: "6px", fontSize: "13px" }}>
            ✅ {successMessage}
          </div>
        )}

        <div style={{ position: "relative" }}>
          <label style={{ display: "flex", justifyContent: "space-between", color: "var(--muted)", fontSize: "11px", marginBottom: "6px", textTransform: "uppercase", letterSpacing: "0.5px" }}>
            <span>JSON Payload</span>
            {isValidJson === true && <span style={{ color: "var(--easy)" }}>Valid JSON format ✓</span>}
            {isValidJson === false && <span style={{ color: "var(--hard)" }}>Invalid JSON format ✗</span>}
          </label>
          <textarea
            className="search-box"
            style={{
              width: "100%",
              minHeight: "260px",
              fontFamily: "'Courier New', Courier, monospace",
              fontSize: "12px",
              resize: "vertical",
              borderColor: isValidJson === true ? "var(--easy)" : isValidJson === false ? "var(--hard)" : "var(--border)"
            }}
            value={jsonText}
            onChange={handleJsonChange}
            placeholder='{
  "listName": "My List",
  "problems": [
    {
      "id": 101,
      "title": "Example Problem",
      "category": "Algorithms",
      "firm": "Google",
      "difficulty": "medium",
      "statement": "Example statement...",
      "hints": ["Hint 1"],
      "examples": "Example 1",
      "constraints": "Constraints...",
      "hyperlink": "https://leetcode.com/..."
    }
  ]
}'
          />
        </div>
      </div>
    </Modal>
  );
}

// ─── Main Page ───────────────────────────────────────────────────────────────
export default function Home() {
  const [activeTab, setActiveTab] = useState("problems");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState("all");

  // Data
  const [problems, setProblems] = useState([]);
  const [tags, setTags] = useState([]);
  const [lists, setLists] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [user, setUser] = useState(null);

  // Modals
  const [modalProblem, setModalProblem] = useState(null); // detail view
  const [showAuth, setShowAuth] = useState(false);
  const [showProblemForm, setShowProblemForm] = useState(false);
  const [editingProblem, setEditingProblem] = useState(null);
  const [showTagsManager, setShowTagsManager] = useState(false);
  const [showListsManager, setShowListsManager] = useState(false);
  const [showBulkImport, setShowBulkImport] = useState(false);

  // Active list filter
  const [activeListId, setActiveListId] = useState(null);

  // Load data
  const loadProblems = useCallback(() => api("/api/problems").then(res => setProblems(Array.isArray(res) ? res : [])), []);
  const loadTags = useCallback(() => api("/api/tags").then(res => setTags(Array.isArray(res) ? res : [])), []);
  const loadLists = useCallback(() => user ? api("/api/lists").then(res => setLists(Array.isArray(res) ? res : [])) : setLists([]), [user]);
  const loadLeaderboard = useCallback(() => api("/api/leaderboard").then(res => setLeaderboard(Array.isArray(res) ? res : [])), []);
  const loadMe = useCallback(async () => {
    const data = await api("/api/auth/me");
    setUser(data.user || null);
  }, []);

  useEffect(() => { loadMe(); loadProblems(); loadTags(); loadLeaderboard(); }, [loadMe, loadProblems, loadTags, loadLeaderboard]);
  useEffect(() => { loadLists(); }, [user, loadLists]);

  const handleAuth = (u) => { setUser(u); loadProblems(); loadLeaderboard(); };

  const handleLogout = async () => {
    await api("/api/auth/logout", { method: "POST" });
    setUser(null);
    setLists([]);
    loadProblems();
    loadLeaderboard();
  };

  const handleSolveToggle = async (problemId) => {
    if (!user) { setShowAuth(true); return; }
    await api(`/api/problems/${problemId}/solve`, { method: "POST" });
    await loadProblems();
    await loadLeaderboard();
    // update modal problem
    setModalProblem(prev => prev ? { ...prev, solved: !prev.solved } : null);
  };

  const handleDeleteProblem = async (problemId) => {
    if (!confirm("Delete this problem?")) return;
    await api(`/api/problems/${problemId}`, { method: "DELETE" });
    loadProblems();
  };

  // Filtered problems
  const activeListObj = lists.find(l => l.id === activeListId);

  const filteredProblems = problems.filter((p) => {
    const matchesSearch =
      !searchQuery ||
      p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.firm.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.tags?.some(t => t.name.toLowerCase().includes(searchQuery.toLowerCase()));

    if (!matchesSearch) return false;

    if (activeListId && activeListObj) {
      if (!activeListObj.problemIds?.includes(p.id)) return false;
    }

    if (activeFilter === "all") return true;
    if (["easy", "medium", "hard"].includes(activeFilter)) return p.difficulty === activeFilter;

    // tag filter
    const tag = tags.find(t => t.name.toLowerCase() === activeFilter.toLowerCase());
    if (tag) return p.tags?.some(t => t.id === tag.id);

    return p.firm?.toLowerCase().includes(activeFilter.toLowerCase()) ||
      p.category?.toLowerCase().includes(activeFilter.toLowerCase());
  });

  const totalProblems = problems.length;
  const easyCount = problems.filter(p => p.difficulty === "easy").length;
  const mediumCount = problems.filter(p => p.difficulty === "medium").length;
  const hardCount = problems.filter(p => p.difficulty === "hard").length;
  const maxScore = easyCount * 2 + mediumCount * 5 + hardCount * 10;

  return (
    <div>
      {/* ── Header ── */}
      <header>
        <div className="logo">
          <div className="logo-icon">T</div>
          <div>Tech<span>Prep</span></div>
        </div>
        <nav>
          {[["problems", "📋 Problems"], ["resources", "📚 Resources"], ["leaderboard", "🏆 Leaderboard"]].map(([tab, label]) => (
            <button key={tab} className={`tab-btn ${activeTab === tab ? "active" : ""}`} onClick={() => setActiveTab(tab)}>{label}</button>
          ))}
        </nav>
        <div className="header-right">
          <span className="fire">⚡ SWE/DS Track</span>
          {user ? (
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <span style={{ color: "var(--accent)", fontWeight: 600 }}>👤 {user.username}</span>
              <button className="solve-btn" onClick={handleLogout}>Logout</button>
            </div>
          ) : (
            <button className="modal-btn primary" style={{ padding: "6px 14px", fontSize: "13px" }} onClick={() => setShowAuth(true)}>Sign In</button>
          )}
        </div>
      </header>

      {/* ── Modals ── */}
      {showAuth && <AuthModal onClose={() => setShowAuth(false)} onAuth={handleAuth} />}

      {modalProblem && (
        <ProblemModal
          problem={problems.find(p => p.id === modalProblem.id) || modalProblem}
          user={user}
          onClose={() => setModalProblem(null)}
          onSolveToggle={handleSolveToggle}
        />
      )}

      {(showProblemForm || editingProblem) && (
        <ProblemForm
          problem={editingProblem}
          tags={tags}
          onClose={() => { setShowProblemForm(false); setEditingProblem(null); }}
          onSave={() => { loadProblems(); setShowProblemForm(false); setEditingProblem(null); }}
        />
      )}

      {showTagsManager && (
        <Modal title="🏷️ Manage Tags" onClose={() => setShowTagsManager(false)}>
          <TagsManager tags={tags} onUpdate={loadTags} />
        </Modal>
      )}

      {showListsManager && user && (
        <Modal title="📋 My Lists" onClose={() => setShowListsManager(false)}>
          <ListsManager lists={lists} problems={problems} onUpdate={() => { loadLists(); }} />
        </Modal>
      )}

      {showBulkImport && user && (
        <BulkImportModal
          user={user}
          onClose={() => setShowBulkImport(false)}
          onImportSuccess={() => {
            loadProblems();
            loadLists();
            loadTags();
          }}
        />
      )}

      {/* ── Container ── */}
      <div className="container">
        {/* Intro Banner */}
        <div className="intro-banner">
          <h3>Technical Interview Prep Kit — SWE / Data Scientist Track</h3>
          <p>Compiled July 2026 — for McKinsey QuantumBlack · BCG X · Pfizer · Boehringer Ingelheim · Merck KGaA · Bayer · IQVIA/ZS-style pharma-tech roles.</p>
          <div className="targets">
            {["QuantumBlack", "BCG X", "Pfizer", "Boehringer Ingelheim", "Merck KGaA", "Bayer", "IQVIA", "ZS Associates"].map(t => (
              <span key={t} className="target-tag">{t}</span>
            ))}
          </div>
        </div>

        {/* Stats bar */}
        <div className="stats-bar">
          <div className="stat-card"><div className="stat-label">Total Problems</div><div className="stat-value">{totalProblems}</div><div className="stat-sub">Curated for SWE/DS roles</div></div>
          <div className="stat-card"><div className="stat-label">Easy</div><div className="stat-value" style={{ color: "var(--easy)" }}>{easyCount}</div><div className="stat-sub">2 pts each</div></div>
          <div className="stat-card"><div className="stat-label">Medium</div><div className="stat-value" style={{ color: "var(--medium)" }}>{mediumCount}</div><div className="stat-sub">5 pts each</div></div>
          <div className="stat-card"><div className="stat-label">Hard</div><div className="stat-value" style={{ color: "var(--hard)" }}>{hardCount}</div><div className="stat-sub">10 pts each</div></div>
          <div className="stat-card"><div className="stat-label">Max Score</div><div className="stat-value" style={{ color: "var(--accent)" }}>{maxScore}</div><div className="stat-sub">Solve all {totalProblems}</div></div>
        </div>

        {/* ── Tab: Problems ── */}
        <div className={`tab-content ${activeTab === "problems" ? "active" : ""}`}>
          {/* Admin toolbar */}
          {user && (
            <div style={{ display: "flex", gap: "8px", marginBottom: "12px", flexWrap: "wrap" }}>
              <button className="modal-btn primary" onClick={() => { setEditingProblem(null); setShowProblemForm(true); }}>+ New Problem</button>
              <button className="modal-btn" onClick={() => setShowBulkImport(true)}>📥 Bulk Import</button>
              <button className="modal-btn" onClick={() => setShowTagsManager(true)}>🏷️ Manage Tags</button>
              <button className="modal-btn" onClick={() => setShowListsManager(true)}>📋 My Lists</button>
            </div>
          )}

          {/* List filter pills */}
          {user && lists.length > 0 && (
            <div style={{ display: "flex", gap: "8px", marginBottom: "10px", flexWrap: "wrap" }}>
              <span style={{ color: "var(--muted)", fontSize: "12px", alignSelf: "center" }}>Lists:</span>
              <span
                className={`filter-chip ${!activeListId ? "active" : ""}`}
                onClick={() => setActiveListId(null)}
              >All</span>
              {lists.map(l => (
                <span key={l.id} className={`filter-chip ${activeListId === l.id ? "active" : ""}`} onClick={() => setActiveListId(l.id)}>
                  📋 {l.name} ({l.problem_count})
                </span>
              ))}
            </div>
          )}

          <div className="filters">
            <input type="text" className="search-box" placeholder="🔍 Search problems by title, category, firm, or tag…" value={searchQuery} onChange={e => setSearchQuery(e.target.value)} />
            {["all", "easy", "medium", "hard", "Coding", "SQL", "ML", "Pandas", "Algorithms"].map(f => (
              <div key={f} className={`filter-chip ${activeFilter === f ? "active" : ""}`} onClick={() => setActiveFilter(f)}>
                {f.charAt(0).toUpperCase() + f.slice(1)}
              </div>
            ))}
            {tags.filter(t => !["Coding", "SQL", "ML", "Pandas", "Algorithms"].includes(t.name)).map(t => (
              <div key={t.id} className={`filter-chip ${activeFilter === t.name ? "active" : ""}`} onClick={() => setActiveFilter(t.name)}>
                {t.name}
              </div>
            ))}
          </div>

          <div className="problems-table">
            <div className="problems-header">
              <div>#</div>
              <div>Title</div>
              <div>Category</div>
              <div>Firm / Source</div>
              <div>Difficulty</div>
              <div className="hide-mobile">Points</div>
              <div>Actions</div>
            </div>
            <div>
              {filteredProblems.length === 0 ? (
                <div className="empty-state">No problems match your filters.</div>
              ) : filteredProblems.map((p) => {
                let rowClass = "problem-row";
                if (p.solved) rowClass += " solved-p1";
                return (
                  <div key={p.id} className={rowClass} onClick={() => setModalProblem(p)}>
                    <div className="problem-id">{p.id}</div>
                    <div className="problem-title">
                      {p.solved && <span style={{ color: "var(--easy)", fontSize: "12px" }}>✓</span>}
                      {p.title}
                      {p.tags?.length > 0 && (
                        <span style={{ marginLeft: "4px" }}>
                          {p.tags.map(t => <span key={t.id} className="tag" style={{ marginLeft: "2px" }}>{t.name}</span>)}
                        </span>
                      )}
                    </div>
                    <div>{p.category}</div>
                    <div>{p.firm}</div>
                    <div><span className={`difficulty ${p.difficulty}`}>{p.difficulty}</span></div>
                    <div className="weight hide-mobile">{p.points}</div>
                    <div onClick={e => e.stopPropagation()} style={{ display: "flex", gap: "4px", flexWrap: "wrap" }}>
                      {user ? (
                        <>
                          <button className={`solve-btn ${p.solved ? "p1-solved" : ""}`} onClick={() => handleSolveToggle(p.id)} title="Toggle solved">
                            {p.solved ? "✓" : "Solve"}
                          </button>
                          <button className="solve-btn" onClick={() => { setEditingProblem(p); setShowProblemForm(false); }} title="Edit">✏️</button>
                          <button className="solve-btn" style={{ color: "var(--hard)" }} onClick={() => handleDeleteProblem(p.id)} title="Delete">🗑️</button>
                        </>
                      ) : (
                        <button className="solve-btn" onClick={() => setShowAuth(true)}>Login to solve</button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* ── Tab: Resources ── */}
        <div className={`tab-content ${activeTab === "resources" ? "active" : ""}`}>
          {[
            { title: "📺 YouTube Channels & Playlists", items: [
              { title: "NeetCode", author: "Navdeep Singh", desc: "Exceptional coding interview walkthroughs and structured roadmaps.", tags: ["Coding", "Algorithms", "Interview"], badge: "YouTube" },
              { title: "StatQuest with Josh Starmer", author: "Josh Starmer", desc: "Intuitive breakdowns of statistics, machine learning, and math concepts.", tags: ["Statistics", "ML", "Math"], badge: "YouTube" },
              { title: "System Design with Alex Xu", author: "Alex Xu", desc: "Visual explanations of scale, microservices, and distributed systems.", tags: ["System Design", "Architecture"], badge: "Playlist" },
            ]},
            { title: "📖 Essential Books", items: [
              { title: "Designing Data-Intensive Applications", author: "Martin Kleppmann", desc: "The definitive guide to storage, processing, and distributed systems.", tags: ["System Design", "NoSQL", "Distributed"], badge: "Book" },
              { title: "Cracking the Coding Interview", author: "Gayle Laakmann McDowell", desc: "189 programming questions and solutions, plus walkthroughs of major tech companies.", tags: ["Algorithms", "Coding", "Interview"], badge: "Book" },
              { title: "Introduction to Probability", author: "Joseph K. Blitzstein", desc: "Excellent for core statistics and probability needed in DS interviews.", tags: ["Stats", "Probability", "Data Science"], badge: "Book" },
            ]},
            { title: "🌐 Websites & Platforms", items: [
              { title: "LeetCode", author: "LeetCode Team", desc: "Industry-standard platform for practicing coding interview problems.", tags: ["Coding", "Practice"], badge: "Platform" },
              { title: "Stratascratch", author: "StrataScratch Team", desc: "Real SQL and Pandas questions asked in DS interviews.", tags: ["SQL", "Pandas", "Data Science"], badge: "Website" },
              { title: "SQLZoo", author: "SQLZoo Team", desc: "Interactive SQL tutorial with tests for basic to advanced queries.", tags: ["SQL", "Interactive"], badge: "Website" },
            ]},
          ].map(sec => (
            <div className="resources-section" key={sec.title}>
              <div className="section-header"><h2>{sec.title}</h2></div>
              <div className="resources-grid">
                {sec.items.map((item, i) => (
                  <div className="resource-card" key={i}>
                    <div className="resource-thumb">
                      <span className="placeholder">{Array.from(sec.title)[0]}</span>
                      <span className="resource-type-badge">{item.badge}</span>
                    </div>
                    <div className="resource-body">
                      <div className="resource-title">{item.title}</div>
                      <div className="resource-author">{item.author}</div>
                      <div className="resource-desc">{item.desc}</div>
                      <div className="resource-tags">{item.tags.map(t => <span className="tag" key={t}>{t}</span>)}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* ── Tab: Leaderboard ── */}
        <div className={`tab-content ${activeTab === "leaderboard" ? "active" : ""}`}>
          {leaderboard.length > 1 && (
            <div className="winner-banner show" style={{ marginBottom: "24px" }}>
              <h2>🏆 {leaderboard[0].username} is winning!</h2>
              <p>Score: {leaderboard[0].score} pts · {leaderboard[0].solved_count} problems solved</p>
            </div>
          )}

          <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            {leaderboard.map((u, i) => (
              <div key={u.id} className={`contender-card ${user?.id === u.id ? "p1" : ""}`} style={{ borderTop: `3px solid ${i === 0 ? "var(--accent)" : i === 1 ? "var(--blue)" : "var(--border)"}` }}>
                <div className="contender-header">
                  <div className="avatar" style={{ background: i === 0 ? "linear-gradient(135deg, var(--accent), #ff375f)" : i === 1 ? "linear-gradient(135deg, #4a90e2, #357abd)" : "var(--card-2)", fontSize: "16px" }}>
                    {u.username.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <div className="contender-name">{u.username} {user?.id === u.id && <span style={{ color: "var(--accent)", fontSize: "12px" }}>(you)</span>}</div>
                    <div className="contender-role">🔥 {u.streak} day streak · {u.solved_count} solved</div>
                  </div>
                  <div className="rank-badge">#{i + 1}</div>
                </div>
                <div className="score-display">
                  <div className="score-label">Total Score</div>
                  <div className="score-value" style={{ color: i === 0 ? "var(--accent)" : i === 1 ? "var(--blue)" : "#fff" }}>{u.score}</div>
                </div>
                <div style={{ marginBottom: "8px", fontSize: "12px", color: "var(--muted)" }}>
                  Progress: {totalProblems > 0 ? Math.round((u.solved_count / totalProblems) * 100) : 0}% of {totalProblems} problems
                </div>
                <div className="progress-bar">
                  <div className="progress-fill" style={{ width: `${totalProblems > 0 ? (u.solved_count / totalProblems) * 100 : 0}%`, background: i === 0 ? "linear-gradient(90deg, var(--accent), #ff8c5a)" : "linear-gradient(90deg, #4a90e2, #6ba3e8)" }}></div>
                </div>
              </div>
            ))}
            {leaderboard.length === 0 && (
              <div className="empty-state">No users yet. <button className="filter-chip" onClick={() => setShowAuth(true)}>Sign up</button> to appear on the leaderboard!</div>
            )}
          </div>

          <div className="rules-card" style={{ marginTop: "24px" }}>
            <h3>⚖️ Scoring Rules</h3>
            <div className="rules-grid">
              {[["E", "Easy", "2 points", "easy"], ["M", "Medium", "5 points", "medium"], ["H", "Hard", "10 points", "hard"]].map(([icon, name, pts, cls]) => (
                <div className="rule-item" key={name}>
                  <div className={`rule-icon ${cls}`}>{icon}</div>
                  <div className="rule-info"><div className="rule-name">{name}</div><div className="rule-points">{pts}</div></div>
                </div>
              ))}
              <div className="rule-item">
                <div className="rule-icon" style={{ background: "rgba(255,107,53,0.15)", color: "var(--accent)" }}>🔥</div>
                <div className="rule-info"><div className="rule-name">Daily Streak</div><div className="rule-points">+1 bonus / day</div></div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <footer>
        TechPrep © 2026 — SWE/DS Technical Interview Prep. Not affiliated with any listed firm.
      </footer>
    </div>
  );
}
