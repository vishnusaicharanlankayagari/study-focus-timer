const express = require("express");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, "data");
const DATA_FILE = path.join(DATA_DIR, "store.json");

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

function initialStore() {
  return { tasks: [], sessions: [], settings: { focusMinutes: 25, shortBreakMinutes: 5, longBreakMinutes: 15, longBreakEvery: 4 } };
}
function readStore() {
  try {
    if (!fs.existsSync(DATA_FILE)) return initialStore();
    return { ...initialStore(), ...JSON.parse(fs.readFileSync(DATA_FILE, "utf8")) };
  } catch (error) {
    console.error("Could not read data store:", error);
    return initialStore();
  }
}
function writeStore(store) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(DATA_FILE, JSON.stringify(store, null, 2));
}
let store = readStore();

app.get("/api/data", (req, res) => res.json(store));

app.post("/api/tasks", (req, res) => {
  const title = String(req.body.title || "").trim();
  if (!title) return res.status(400).json({ error: "Task title is required." });
  const task = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), title: title.slice(0, 120), completed: false, createdAt: new Date().toISOString() };
  store.tasks.unshift(task);
  writeStore(store);
  res.status(201).json(task);
});

app.patch("/api/tasks/:id", (req, res) => {
  const task = store.tasks.find(item => item.id === req.params.id);
  if (!task) return res.status(404).json({ error: "Task not found." });
  if (typeof req.body.completed === "boolean") task.completed = req.body.completed;
  if (typeof req.body.title === "string" && req.body.title.trim()) task.title = req.body.title.trim().slice(0, 120);
  writeStore(store);
  res.json(task);
});

app.delete("/api/tasks/:id", (req, res) => {
  const before = store.tasks.length;
  store.tasks = store.tasks.filter(item => item.id !== req.params.id);
  if (before === store.tasks.length) return res.status(404).json({ error: "Task not found." });
  writeStore(store);
  res.json({ success: true });
});

app.post("/api/sessions", (req, res) => {
  const durationMinutes = Number(req.body.durationMinutes);
  if (!Number.isFinite(durationMinutes) || durationMinutes < 1 || durationMinutes > 240) {
    return res.status(400).json({ error: "Session duration must be between 1 and 240 minutes." });
  }
  const session = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
    durationMinutes: Math.round(durationMinutes),
    completedAt: new Date().toISOString(),
    taskTitle: String(req.body.taskTitle || "").slice(0, 120)
  };
  store.sessions.unshift(session);
  writeStore(store);
  res.status(201).json(session);
});

app.put("/api/settings", (req, res) => {
  const values = ["focusMinutes", "shortBreakMinutes", "longBreakMinutes", "longBreakEvery"];
  for (const key of values) {
    if (req.body[key] !== undefined) {
      const value = Number(req.body[key]);
      const max = key === "longBreakEvery" ? 12 : 120;
      if (!Number.isInteger(value) || value < 1 || value > max) return res.status(400).json({ error: `Invalid ${key}.` });
      store.settings[key] = value;
    }
  }
  writeStore(store);
  res.json(store.settings);
});

app.listen(PORT, () => console.log(`Study Focus Timer running at http://localhost:${PORT}`));
