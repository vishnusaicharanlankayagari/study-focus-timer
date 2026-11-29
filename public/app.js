const API = "/api";
const $ = (id) => document.getElementById(id);
const CIRCUMFERENCE = 2 * Math.PI * 116;
let appData = { tasks: [], sessions: [], settings: { focusMinutes: 25, shortBreakMinutes: 5, longBreakMinutes: 15, longBreakEvery: 4 } };
let mode = "focus";
let remainingSeconds = 25 * 60;
let totalSeconds = remainingSeconds;
let timerInterval = null;
let isRunning = false;
let completedFocusCount = 0;
let toastTimer;

const modeInfo = {
  focus: { label: "FOCUS TIME", hint: "One thing at a time.", button: "Start focus", status: "Ready" },
  short: { label: "SHORT BREAK", hint: "Take a moment to recharge.", button: "Start break", status: "Break ready" },
  long: { label: "LONG BREAK", hint: "You have earned a longer rest.", button: "Start long break", status: "Break ready" }
};
function durationFor(which) {
  const s = appData.settings;
  return (which === "focus" ? s.focusMinutes : which === "short" ? s.shortBreakMinutes : s.longBreakMinutes) * 60;
}
function formatTime(seconds) {
  const m = Math.floor(seconds / 60).toString().padStart(2, "0");
  const s = (seconds % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}
function showToast(message) {
  $("toast").textContent = message;
  $("toast").classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("toast").classList.remove("show"), 2600);
}
async function api(path, options = {}) {
  const response = await fetch(`${API}${path}`, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Something went wrong.");
  return data;
}
function updateTimerDisplay() {
  $("time-display").textContent = formatTime(remainingSeconds);
  $("timer-mode-label").textContent = modeInfo[mode].label;
  $("timer-hint").textContent = modeInfo[mode].hint;
  $("start-btn").innerHTML = isRunning ? "<span>Ⅱ</span> Pause" : `<span>▶</span> ${modeInfo[mode].button}`;
  $("timer-status").textContent = isRunning ? "In progress" : (remainingSeconds === 0 ? "Completed" : modeInfo[mode].status);
  $("session-caption").textContent = `Focus sessions completed: ${completedFocusCount} · ${mode === "focus" ? "Stay with your goal." : "Enjoy your break."}`;
  const progress = totalSeconds ? remainingSeconds / totalSeconds : 1;
  $("ring-progress").style.strokeDasharray = CIRCUMFERENCE;
  $("ring-progress").style.strokeDashoffset = CIRCUMFERENCE * (1 - progress);
  document.title = `${formatTime(remainingSeconds)} · Study Focus Timer`;
}
function stopTimer() {
  clearInterval(timerInterval);
  timerInterval = null;
  isRunning = false;
  updateTimerDisplay();
}
function selectMode(nextMode, reset = true) {
  stopTimer();
  mode = nextMode;
  if (reset) remainingSeconds = durationFor(mode);
  totalSeconds = durationFor(mode);
  document.querySelectorAll(".timer-tab").forEach(tab => tab.classList.toggle("selected", tab.dataset.mode === mode));
  updateTimerDisplay();
}
function startTimer() {
  if (remainingSeconds <= 0) remainingSeconds = durationFor(mode);
  isRunning = true;
  updateTimerDisplay();
  timerInterval = setInterval(() => {
    remainingSeconds = Math.max(0, remainingSeconds - 1);
    updateTimerDisplay();
    if (remainingSeconds === 0) finishTimer();
  }, 1000);
}
async function finishTimer() {
  stopTimer();
  playNotification();
  if (mode === "focus") {
    const minutes = Math.max(1, Math.round(totalSeconds / 60));
    const selected = $("active-task")?.value || "";
    const task = appData.tasks.find(t => t.id === selected);
    try {
      await api("/sessions", { method: "POST", body: JSON.stringify({ durationMinutes: minutes, taskTitle: task ? task.title : "" }) });
      appData = await api("/data");
      completedFocusCount++;
      renderAll();
      showToast("Focus session completed. Great work!");
    } catch (error) { showToast(error.message); }
    const next = completedFocusCount > 0 && completedFocusCount % appData.settings.longBreakEvery === 0 ? "long" : "short";
    selectMode(next);
  } else {
    showToast("Break complete. Ready for another focus session?");
    selectMode("focus");
  }
}
function playNotification() {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();
    [660, 880, 660].forEach((frequency, i) => {
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.frequency.value = frequency;
      oscillator.connect(gain); gain.connect(ctx.destination);
      gain.gain.setValueAtTime(0.0001, ctx.currentTime + i * .2);
      gain.gain.exponentialRampToValueAtTime(.12, ctx.currentTime + i * .2 + .02);
      gain.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + i * .2 + .16);
      oscillator.start(ctx.currentTime + i * .2);
      oscillator.stop(ctx.currentTime + i * .2 + .18);
    });
    setTimeout(() => ctx.close(), 1000);
  } catch (_) {}
}
function renderTaskRow(task) {
  return `<div class="task-row">
    <input class="task-check" type="checkbox" aria-label="Mark ${escapeHtml(task.title)} complete" data-task-check="${task.id}" ${task.completed ? "checked" : ""}>
    <span class="task-title ${task.completed ? "done" : ""}">${escapeHtml(task.title)}</span>
    <button class="task-delete" data-task-delete="${task.id}" aria-label="Delete task">×</button>
  </div>`;
}
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
}
function renderTasks() {
  const pending = appData.tasks.filter(t => !t.completed);
  $("dashboard-task-list").innerHTML = pending.length ? pending.slice(0, 4).map(renderTaskRow).join("") : '<div class="empty-state">No pending tasks. Add one to get started.</div>';
  $("all-task-list").innerHTML = appData.tasks.length ? appData.tasks.map(renderTaskRow).join("") : '<div class="empty-state">Your task list is clear. Add your first task above.</div>';
  const done = appData.tasks.filter(t => t.completed).length;
  $("task-count-label").textContent = `${appData.tasks.length} task${appData.tasks.length === 1 ? "" : "s"}`;
  $("task-progress-label").textContent = `${done} completed`;
  $("tasks-completed").textContent = done;
  $("tasks-total").textContent = `${appData.tasks.length} tasks in your list`;
}
function dateKey(date) {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
}
function renderStats() {
  const today = dateKey(new Date());
  const todaySessions = appData.sessions.filter(s => dateKey(s.completedAt) === today);
  const todayMinutes = todaySessions.reduce((sum, s) => sum + s.durationMinutes, 0);
  const allMinutes = appData.sessions.reduce((sum, s) => sum + s.durationMinutes, 0);
  $("today-focus").textContent = `${todayMinutes} min`;
  $("today-sessions").textContent = todaySessions.length;
  $("all-focus").textContent = `${allMinutes} min`;
  $("all-sessions").textContent = appData.sessions.length;
  $("avg-session").textContent = `${appData.sessions.length ? Math.round(allMinutes / appData.sessions.length) : 0} min`;
  $("session-history").innerHTML = appData.sessions.length ? appData.sessions.slice(0, 12).map(s => {
    const d = new Date(s.completedAt);
    return `<div class="history-row"><div class="history-mark">✓</div><div class="history-info"><strong>${escapeHtml(s.taskTitle || "Focus session")}</strong><small>${d.toLocaleDateString()} · ${d.toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"})}</small></div><span class="history-duration">${s.durationMinutes} min</span></div>`;
  }).join("") : '<div class="empty-state">Completed sessions will appear here.</div>';
  const days = Array.from({length:7}, (_, i) => { const d = new Date(); d.setDate(d.getDate() - (6-i)); return d; });
  const values = days.map(d => appData.sessions.filter(s => dateKey(s.completedAt) === dateKey(d)).reduce((sum,s) => sum+s.durationMinutes,0));
  const max = Math.max(60, ...values);
  $("weekly-chart").innerHTML = days.map((d,i) => `<div class="chart-day"><span class="bar-value">${values[i] ? values[i] : ""}</span><div class="bar-track"><div class="bar-fill" style="height:${Math.max(values[i] ? 3 : 0, values[i]/max*100)}%"></div></div><span class="bar-label">${d.toLocaleDateString(undefined,{weekday:"short"})}</span></div>`).join("");
}
function renderSettings() {
  $("focus-minutes").value = appData.settings.focusMinutes;
  $("short-minutes").value = appData.settings.shortBreakMinutes;
  $("long-minutes").value = appData.settings.longBreakMinutes;
  $("long-every").value = appData.settings.longBreakEvery;
}
function renderAll() {
  renderTasks(); renderStats();
}
async function addTask(input) {
  const title = input.value.trim();
  if (!title) return;
  try {
    await api("/tasks", { method: "POST", body: JSON.stringify({ title }) });
    input.value = "";
    appData = await api("/data");
    renderAll();
    showToast("Task added.");
  } catch (error) { showToast(error.message); }
}
async function taskAction(event) {
  const check = event.target.closest("[data-task-check]");
  const del = event.target.closest("[data-task-delete]");
  try {
    if (check) await api(`/tasks/${check.dataset.taskCheck}`, { method: "PATCH", body: JSON.stringify({ completed: check.checked }) });
    if (del) await api(`/tasks/${del.dataset.taskDelete}`, { method: "DELETE" });
    if (check || del) { appData = await api("/data"); renderAll(); }
  } catch (error) { showToast(error.message); }
}
function navigate(view) {
  document.querySelectorAll(".view").forEach(el => el.classList.toggle("active", el.id === `${view}-view`));
  document.querySelectorAll(".nav-item").forEach(el => el.classList.toggle("active", el.dataset.view === view));
  const titles = { dashboard: "Good study session.", tasks: "Your study tasks.", stats: "Your progress, at a glance.", settings: "Set your focus rhythm." };
  $("page-title").textContent = titles[view] || titles.dashboard;
  if (view === "stats") renderStats();
}
async function init() {
  try {
    appData = await api("/data");
  } catch (error) {
    showToast("Could not connect to the server. Please refresh.");
    return;
  }
  const now = new Date();
  $("today-label").textContent = now.toLocaleDateString(undefined, {weekday:"long", month:"long", day:"numeric"}).toUpperCase();
  $("date-chip").textContent = now.toLocaleDateString(undefined, {month:"short", day:"numeric", year:"numeric"});
  renderAll(); renderSettings();
  remainingSeconds = durationFor("focus"); totalSeconds = remainingSeconds; updateTimerDisplay();
  document.querySelectorAll(".timer-tab").forEach(tab => tab.addEventListener("click", () => selectMode(tab.dataset.mode)));
  $("start-btn").addEventListener("click", () => isRunning ? stopTimer() : startTimer());
  $("reset-btn").addEventListener("click", () => { stopTimer(); remainingSeconds = durationFor(mode); totalSeconds = remainingSeconds; updateTimerDisplay(); });
  $("quick-task-form").addEventListener("submit", e => { e.preventDefault(); addTask($("quick-task-input")); });
  $("task-form").addEventListener("submit", e => { e.preventDefault(); addTask($("task-input")); });
  $("dashboard-task-list").addEventListener("click", taskAction);
  $("all-task-list").addEventListener("click", taskAction);
  document.querySelectorAll(".nav-item").forEach(el => el.addEventListener("click", () => navigate(el.dataset.view)));
  document.querySelectorAll("[data-go]").forEach(el => el.addEventListener("click", () => navigate(el.dataset.go)));
  $("settings-form").addEventListener("submit", async e => {
    e.preventDefault();
    const settings = { focusMinutes: Number($("focus-minutes").value), shortBreakMinutes: Number($("short-minutes").value), longBreakMinutes: Number($("long-minutes").value), longBreakEvery: Number($("long-every").value) };
    try {
      appData.settings = await api("/settings", { method: "PUT", body: JSON.stringify(settings) });
      stopTimer(); remainingSeconds = durationFor(mode); totalSeconds = remainingSeconds; updateTimerDisplay();
      $("settings-message").textContent = "Settings saved successfully.";
      showToast("Your timer settings have been saved.");
    } catch (error) { $("settings-message").textContent = error.message; }
  });
}
init();
