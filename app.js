(() => {
  "use strict";

  const STORAGE_KEY = "reforge-static-v1";
  const THEME_KEY = "reforge-static-theme";
  const COLORS = ["#6366f1", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#06b6d4", "#ec4899", "#14b8a6"];

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const uid = () => crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const todayKey = () => new Date().toISOString().slice(0, 10);
  const nowIso = () => new Date().toISOString();
  const escapeHtml = (value = "") => String(value).replace(/[&<>'"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[c]);
  const icon = (name, size = 18) => `<i data-lucide="${name}" style="width:${size}px;height:${size}px"></i>`;
  const formatDate = (value) => new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(new Date(`${value}T12:00:00`));
  const relativeTime = (value) => {
    const diff = Date.now() - new Date(value).getTime();
    if (diff < 60_000) return "Just now";
    if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} min ago`;
    if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)} hr ago`;
    return formatDate(value.slice(0, 10));
  };

  const initialState = () => ({
    profile: { name: "You" },
    habits: [
      { id: uid(), name: "Exercise", category: "Fitness", target: "30 minutes", color: COLORS[0], logs: {}, createdAt: nowIso() },
      { id: uid(), name: "Reading", category: "Learning", target: "20 pages", color: COLORS[1], logs: {}, createdAt: nowIso() },
      { id: uid(), name: "Focused study", category: "Studies", target: "60 minutes", color: COLORS[2], logs: {}, createdAt: nowIso() },
      { id: uid(), name: "Evening walk", category: "Fitness", target: "20 minutes", color: COLORS[3], logs: {}, createdAt: nowIso() },
      { id: uid(), name: "Journal", category: "Reflection", target: "1 entry", color: COLORS[4], logs: {}, createdAt: nowIso() },
    ],
    tasks: [
      { id: uid(), title: "Plan the week", due: todayKey(), priority: "high", complete: false, createdAt: nowIso() },
      { id: uid(), title: "Finish one focused work block", due: todayKey(), priority: "medium", complete: false, createdAt: nowIso() },
      { id: uid(), title: "Review current habits", due: "", priority: "low", complete: true, createdAt: nowIso() },
    ],
    journal: [],
    conversations: [],
    activeConversationId: null,
  });

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return initialState();
      const parsed = JSON.parse(raw);
      return { ...initialState(), ...parsed };
    } catch (_) {
      return initialState();
    }
  }

  let state = loadState();
  let taskFilter = "all";
  let habitFilter = "all";
  let selectedJournalDate = todayKey();

  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function refreshIcons() {
    if (window.lucide) window.lucide.createIcons({ attrs: { "aria-hidden": "true" } });
  }

  function toast(message) {
    const node = document.createElement("div");
    node.className = "toast";
    node.textContent = message;
    $("#toast-region").append(node);
    setTimeout(() => node.remove(), 2600);
  }

  function route() {
    return (location.hash.replace(/^#\/?/, "") || "dashboard").split("?")[0];
  }

  function setActiveNavigation(current) {
    $$('[data-route]').forEach((item) => item.classList.toggle("active", item.dataset.route === current));
  }

  function header(title, subtitle, actions = "") {
    return `<div class="page-header"><div><h1>${title}</h1><p>${subtitle}</p></div>${actions ? `<div class="header-actions">${actions}</div>` : ""}</div>`;
  }

  function calculateStreak(habit) {
    let streak = 0;
    const cursor = new Date();
    while (true) {
      const key = cursor.toISOString().slice(0, 10);
      if (!habit.logs?.[key]) break;
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    }
    return streak;
  }

  function habitRate(habit, days = 7) {
    let count = 0;
    const cursor = new Date();
    for (let i = 0; i < days; i += 1) {
      if (habit.logs?.[cursor.toISOString().slice(0, 10)]) count += 1;
      cursor.setDate(cursor.getDate() - 1);
    }
    return Math.round((count / days) * 100);
  }

  function dashboardData() {
    const today = todayKey();
    const habitDone = state.habits.filter((h) => h.logs?.[today]).length;
    const taskDone = state.tasks.filter((t) => t.complete).length;
    const total = state.habits.length + state.tasks.length;
    const done = habitDone + taskDone;
    const score = total ? Math.round((done / total) * 100) : 0;
    return { today, habitDone, taskDone, score };
  }

  function renderDashboard() {
    const d = dashboardData();
    const todaysTasks = state.tasks.filter((t) => !t.complete || t.due === d.today).slice(0, 5);
    const todaysHabits = state.habits.slice(0, 5);
    const greeting = new Date().getHours() < 12 ? "Good morning" : new Date().getHours() < 18 ? "Good afternoon" : "Good evening";
    return `
      ${header(`${greeting}, ${escapeHtml(state.profile.name)}`, new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" }).format(new Date()), `<a class="button" href="#habits">${icon("plus", 16)} Add progress</a>`)}
      <div class="stat-grid">
        ${statCard("Today score", `${d.score}%`, "Your completed habits and tasks", "gauge")}
        ${statCard("Habits", `${d.habitDone}/${state.habits.length}`, "Completed today", "repeat-2")}
        ${statCard("Tasks done", `${d.taskDone}/${state.tasks.length}`, "Across your task list", "square-check-big")}
        ${statCard("Reflections", state.journal.length, "Journal entries saved", "notebook-pen")}
      </div>
      <div class="section-title"><div><h2>Today</h2><p>Keep the list short enough to finish.</p></div></div>
      <div class="dashboard-grid">
        <section class="card today-card">
          <span class="eyebrow">${icon("calendar-check", 14)} Daily plan</span>
          <div class="today-list">
            ${todaysHabits.map((h) => todayHabit(h)).join("")}
            ${todaysTasks.map((t) => todayTask(t)).join("") || `<div class="empty-state"><p>No active tasks. Your runway is clear.</p></div>`}
          </div>
        </section>
        <aside class="card progress-card">
          <div><span class="eyebrow">${icon("activity", 14)} Momentum</span><div class="score-ring" style="--score:${d.score}"><span><strong>${d.score}</strong><small>today score</small></span></div></div>
          <div class="insight-box">${icon("lightbulb", 18)}<span>${dashboardInsight(d)}</span></div>
        </aside>
      </div>`;
  }

  function statCard(label, value, detail, iconName) {
    return `<article class="card stat-card"><span class="stat-icon">${icon(iconName)}</span><span class="stat-label">${label}</span><strong class="stat-number">${value}</strong><span class="stat-detail">${detail}</span></article>`;
  }

  function todayHabit(habit) {
    const complete = !!habit.logs?.[todayKey()];
    return `<div class="today-item ${complete ? "complete" : ""}"><button class="check-button ${complete ? "checked" : ""}" data-toggle-habit="${habit.id}">${icon("check", 15)}</button><span><strong>${escapeHtml(habit.name)}</strong><small>Habit · ${escapeHtml(habit.target)}</small></span><a href="#habits" class="more-button">${icon("chevron-right", 16)}</a></div>`;
  }

  function todayTask(task) {
    return `<div class="today-item ${task.complete ? "complete" : ""}"><button class="check-button ${task.complete ? "checked" : ""}" data-toggle-task="${task.id}">${icon("check", 15)}</button><span><strong>${escapeHtml(task.title)}</strong><small>Task${task.due ? ` · ${formatDate(task.due)}` : ""}</small></span><a href="#tasks" class="more-button">${icon("chevron-right", 16)}</a></div>`;
  }

  function dashboardInsight(d) {
    if (!state.habits.length && !state.tasks.length) return "Add one small habit or task to begin building a useful daily view.";
    if (d.score >= 80) return "Strong day. Protect what worked and avoid adding unnecessary work.";
    if (d.score >= 45) return "You have momentum. Finish one more small action before expanding the plan.";
    return "Start with the easiest meaningful action. Momentum usually follows completion, not motivation.";
  }

  function renderHabits() {
    const actions = `<button class="button" data-new-habit>${icon("plus", 16)} New habit</button>`;
    const visibleHabits = state.habits.filter((h) => habitFilter === "all" || (habitFilter === "done" ? h.logs?.[todayKey()] : !h.logs?.[todayKey()]));
    return `
      ${header("Habits", "Build consistency with a small list you can actually maintain.", actions)}
      <div class="toolbar"><div class="segmented"><button class="${habitFilter === "all" ? "active" : ""}" data-habit-filter="all">All</button><button class="${habitFilter === "remaining" ? "active" : ""}" data-habit-filter="remaining">Remaining</button><button class="${habitFilter === "done" ? "active" : ""}" data-habit-filter="done">Done today</button></div></div>
      ${visibleHabits.length ? `<div class="habit-grid">${visibleHabits.map(habitCard).join("")}</div>` : state.habits.length ? emptyState("circle-check-big", "Nothing in this filter", "Switch filters to see your other habits.") : emptyState("repeat-2", "No habits yet", "Create one habit small enough to complete today.", `<button class="button" data-new-habit>New habit</button>`)}`;
  }

  function habitCard(habit) {
    const complete = !!habit.logs?.[todayKey()];
    const streak = calculateStreak(habit);
    const rate = habitRate(habit);
    return `<article class="card habit-card" style="--habit:${escapeHtml(habit.color)}">
      <div class="habit-head"><div><h3>${escapeHtml(habit.name)}</h3><p class="habit-meta">Daily · ${escapeHtml(habit.target)}</p></div><button class="more-button" data-edit-habit="${habit.id}" aria-label="Edit ${escapeHtml(habit.name)}">${icon("ellipsis-vertical", 17)}</button></div>
      ${habit.category ? `<span class="category">${escapeHtml(habit.category)}</span>` : ""}
      <button class="habit-done ${complete ? "checked" : ""}" data-toggle-habit="${habit.id}">${complete ? `${icon("check", 16)} Done today` : "Mark done today"}</button>
      <div class="habit-stats"><span>${icon("flame", 13)} ${streak} day${streak === 1 ? "" : "s"}</span><span>${complete ? "Completed" : "Not done"}</span></div>
      <div class="progress-label"><span>7-day consistency</span><strong>${rate}%</strong></div><div class="progress"><span style="width:${rate}%"></span></div>
    </article>`;
  }

  function renderTasks() {
    const filtered = state.tasks.filter((t) => taskFilter === "all" || (taskFilter === "active" ? !t.complete : t.complete));
    return `
      ${header("Tasks", "Capture what matters, then keep the plan realistic.", `<button class="button" data-new-task>${icon("plus", 16)} New task</button>`)}
      <div class="toolbar"><div class="segmented"><button class="${taskFilter === "all" ? "active" : ""}" data-task-filter="all">All</button><button class="${taskFilter === "active" ? "active" : ""}" data-task-filter="active">Active</button><button class="${taskFilter === "done" ? "active" : ""}" data-task-filter="done">Done</button></div></div>
      ${filtered.length ? `<section class="card task-list">${filtered.map(taskRow).join("")}</section>` : emptyState("square-check-big", "Nothing here", "Add a task or switch the current filter.", `<button class="button" data-new-task>New task</button>`)}`;
  }

  function taskRow(task) {
    return `<div class="task-row ${task.complete ? "complete" : ""}"><button class="check-button ${task.complete ? "checked" : ""}" data-toggle-task="${task.id}">${icon("check", 15)}</button><div><div class="task-name">${escapeHtml(task.title)}</div><div class="task-meta">${task.due ? `Due ${formatDate(task.due)}` : "No due date"}</div></div><span class="priority ${task.priority}">${escapeHtml(task.priority)}</span><button class="more-button" data-edit-task="${task.id}" aria-label="Edit task">${icon("ellipsis-vertical", 17)}</button></div>`;
  }

  function renderJournal() {
    const current = state.journal.find((entry) => entry.date === selectedJournalDate);
    const recent = [...state.journal].sort((a, b) => b.date.localeCompare(a.date));
    return `
      ${header("Journal", "A private place to notice what happened and decide what to do next.")}
      <div class="journal-layout">
        <section class="card journal-editor">
          <div class="field"><label for="journal-date">Date</label><input class="input" id="journal-date" type="date" value="${selectedJournalDate}" /></div>
          <div class="field"><label for="journal-content">Reflection</label><textarea class="textarea" id="journal-content" placeholder="What happened? What worked? What would you change?">${escapeHtml(current?.content || "")}</textarea></div>
          <div class="form-actions"><button class="button" id="save-journal">${icon("save", 16)} Save reflection</button></div>
        </section>
        <aside class="card history-list"><div class="section-title" style="margin:8px 10px 5px"><div><h2>Recent entries</h2><p>Your data never leaves this browser.</p></div></div>${recent.length ? recent.map((entry) => `<button class="history-item ${entry.date === selectedJournalDate ? "active" : ""}" data-journal-date="${entry.date}"><strong>${formatDate(entry.date)}</strong><small>${escapeHtml(entry.content.slice(0, 70) || "Empty reflection")}</small></button>`).join("") : `<div class="empty-state"><p>No entries yet.</p></div>`}</aside>
      </div>`;
  }

  function renderCoach() {
    const active = state.conversations.find((c) => c.id === state.activeConversationId) || state.conversations[0] || null;
    if (active && active.id !== state.activeConversationId) state.activeConversationId = active.id;
    return `
      ${header("AI Coach", "A private, built-in reflection coach. It works without an API key.")}
      <div class="coach-layout">
        <aside class="card coach-sidebar"><button class="button" data-new-conversation>${icon("plus", 16)} New chat</button><span class="coach-side-label">Your conversations</span><div class="conversation-list">${state.conversations.length ? state.conversations.map((c) => `<button class="conversation-item ${active?.id === c.id ? "active" : ""}" data-conversation="${c.id}">${icon("message-circle", 15)}<span>${escapeHtml(c.title)}</span></button>`).join("") : `<p style="padding:10px;color:var(--muted);font-size:13px">No conversations yet.</p>`}</div></aside>
        <section class="card coach-main">
          <div class="coach-note">${icon("shield-check", 16)}<span>This coach uses your saved habits and tasks only. It is not medical or mental-health advice. <a href="https://developer.puter.com" target="_blank" rel="noreferrer">Powered by Puter</a>.</span></div>
          <div class="coach-thread" id="coach-thread">${active ? renderMessages(active.messages) : coachWelcome()}</div>
          <form class="coach-composer" id="coach-form"><textarea class="textarea" id="coach-input" placeholder="Ask about your habits, tasks, focus, or next step..."></textarea><button class="button icon" aria-label="Send">${icon("arrow-up", 18)}</button></form>
        </section>
      </div>`;
  }

  function coachWelcome() {
    return `<div class="coach-welcome"><span class="eyebrow">${icon("sparkles", 14)} Built-in coach</span><h2>Make sense of your week</h2><p>Choose a starting question or write your own. Follow-up messages remember the current conversation.</p><div class="prompt-grid">${[
      "What pattern should I pay attention to?",
      "Help me plan a realistic week.",
      "Help me fix a habit I keep missing.",
    ].map((p) => `<button class="prompt-chip" data-coach-prompt="${escapeHtml(p)}"><span>${escapeHtml(p)}</span>${icon("arrow-right", 15)}</button>`).join("")}</div></div>`;
  }

  function renderMessages(messages = []) {
    if (!messages.length) return coachWelcome();
    return messages.map((m) => `<div class="message ${m.role}"><div class="bubble">${escapeHtml(m.content)}</div></div>`).join("");
  }

  function renderSettings() {
    return `
      ${header("Settings", "Customize this browser-only edition and manage your local data.")}
      <div class="settings-grid">
        <section class="card setting-card"><h2>Appearance</h2><p>Choose the look that is most comfortable for you.</p><div class="setting-row"><span><strong>Color theme</strong><small>Light or dark</small></span><div class="segmented"><button data-theme-choice="light" class="${document.documentElement.dataset.theme === "light" ? "active" : ""}">Light</button><button data-theme-choice="dark" class="${document.documentElement.dataset.theme === "dark" ? "active" : ""}">Dark</button></div></div><div class="setting-row"><span><strong>Your name</strong><small>Used in the dashboard greeting</small></span><button class="button secondary small" data-edit-name>Edit</button></div></section>
        <section class="card setting-card"><h2>Local data</h2><p>Export a backup or clear everything stored by this website.</p><div class="setting-row"><span><strong>Export backup</strong><small>Download habits, tasks, journal, and chats</small></span><button class="button secondary small" data-export>${icon("download", 15)} Export</button></div><div class="setting-row"><span><strong>Import backup</strong><small>Restore a Reforge JSON backup</small></span><button class="button secondary small" data-import>${icon("upload", 15)} Import</button></div><div class="setting-row"><span><strong>Reset all data</strong><small>This cannot be undone</small></span><button class="button danger small" data-reset>${icon("trash-2", 15)} Reset</button></div></section>
      </div><input type="file" id="import-file" accept="application/json" hidden />`;
  }

  function emptyState(iconName, title, text, action = "") {
    return `<section class="card empty-state"><span class="empty-icon">${icon(iconName, 24)}</span><h3>${title}</h3><p>${text}</p>${action}</section>`;
  }

  function render() {
    const current = route();
    setActiveNavigation(current);
    const pages = { dashboard: renderDashboard, habits: renderHabits, tasks: renderTasks, journal: renderJournal, coach: renderCoach, settings: renderSettings };
    $("#app-content").innerHTML = (pages[current] || renderDashboard)();
    bindPageEvents(current);
    refreshIcons();
    document.title = `${current[0].toUpperCase()}${current.slice(1)} - Reforge`;
    closeSidebar();
  }

  function bindPageEvents(current) {
    $$('[data-toggle-habit]').forEach((el) => el.addEventListener("click", () => toggleHabit(el.dataset.toggleHabit)));
    $$('[data-toggle-task]').forEach((el) => el.addEventListener("click", () => toggleTask(el.dataset.toggleTask)));
    $$('[data-new-habit]').forEach((el) => el.addEventListener("click", () => openHabitModal()));
    $$('[data-edit-habit]').forEach((el) => el.addEventListener("click", () => openHabitModal(el.dataset.editHabit)));
    $$('[data-new-task]').forEach((el) => el.addEventListener("click", () => openTaskModal()));
    $$('[data-edit-task]').forEach((el) => el.addEventListener("click", () => openTaskModal(el.dataset.editTask)));
    $$('[data-habit-filter]').forEach((el) => el.addEventListener("click", () => { habitFilter = el.dataset.habitFilter; render(); }));
    $$('[data-task-filter]').forEach((el) => el.addEventListener("click", () => { taskFilter = el.dataset.taskFilter; render(); }));
    $$('[data-journal-date]').forEach((el) => el.addEventListener("click", () => { selectedJournalDate = el.dataset.journalDate; render(); }));

    if (current === "journal") {
      $("#journal-date")?.addEventListener("change", (e) => { selectedJournalDate = e.target.value; render(); });
      $("#save-journal")?.addEventListener("click", saveJournal);
    }
    if (current === "coach") bindCoach();
    if (current === "settings") bindSettings();
  }

  function toggleHabit(id) {
    const habit = state.habits.find((h) => h.id === id);
    if (!habit) return;
    habit.logs ||= {};
    habit.logs[todayKey()] = !habit.logs[todayKey()];
    if (!habit.logs[todayKey()]) delete habit.logs[todayKey()];
    saveState();
    render();
  }

  function toggleTask(id) {
    const task = state.tasks.find((t) => t.id === id);
    if (!task) return;
    task.complete = !task.complete;
    saveState();
    render();
  }

  function openModal(title, body) {
    $("#modal-title").textContent = title;
    $("#modal-body").innerHTML = body;
    $("#modal-backdrop").hidden = false;
    refreshIcons();
    setTimeout(() => $("#modal-body input")?.focus(), 20);
  }

  function closeModal() {
    $("#modal-backdrop").hidden = true;
    $("#modal-body").innerHTML = "";
  }

  function openHabitModal(id = null) {
    const habit = id ? state.habits.find((h) => h.id === id) : null;
    openModal(habit ? "Edit habit" : "New habit", `<form id="habit-form">
      <div class="field"><label for="habit-name">Name</label><input class="input" id="habit-name" required maxlength="80" value="${escapeHtml(habit?.name || "")}" placeholder="Morning walk" /></div>
      <div class="form-grid"><div class="field"><label for="habit-category">Category</label><input class="input" id="habit-category" maxlength="40" value="${escapeHtml(habit?.category || "")}" placeholder="Fitness" /></div><div class="field"><label for="habit-target">Daily target</label><input class="input" id="habit-target" maxlength="40" value="${escapeHtml(habit?.target || "")}" placeholder="20 minutes" /></div></div>
      <div class="field"><label>Color</label><div style="display:flex;gap:8px;flex-wrap:wrap">${COLORS.map((c) => `<button type="button" data-color="${c}" aria-label="Choose ${c}" style="width:30px;height:30px;border-radius:50%;background:${c};border:${(habit?.color || COLORS[0]) === c ? "3px solid var(--text)" : "2px solid var(--border)"}"></button>`).join("")}</div><input type="hidden" id="habit-color" value="${habit?.color || COLORS[0]}" /></div>
      <div class="form-actions">${habit ? `<button type="button" class="button danger" id="delete-habit">Delete</button>` : ""}<button type="button" class="button secondary" data-close-modal>Cancel</button><button class="button">${habit ? "Save changes" : "Create habit"}</button></div>
    </form>`);
    $$('[data-color]', $("#modal-body")).forEach((el) => el.addEventListener("click", () => { $("#habit-color").value = el.dataset.color; $$('[data-color]', $("#modal-body")).forEach((x) => x.style.border = "2px solid var(--border)"); el.style.border = "3px solid var(--text)"; }));
    $("#habit-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const item = habit || { id: uid(), logs: {}, createdAt: nowIso() };
      item.name = $("#habit-name").value.trim();
      item.category = $("#habit-category").value.trim();
      item.target = $("#habit-target").value.trim() || "1 time";
      item.color = $("#habit-color").value;
      if (!habit) state.habits.push(item);
      saveState(); closeModal(); render(); toast(habit ? "Habit updated" : "Habit created");
    });
    $("#delete-habit")?.addEventListener("click", () => { if (confirm(`Delete ${habit.name}?`)) { state.habits = state.habits.filter((h) => h.id !== habit.id); saveState(); closeModal(); render(); } });
  }

  function openTaskModal(id = null) {
    const task = id ? state.tasks.find((t) => t.id === id) : null;
    openModal(task ? "Edit task" : "New task", `<form id="task-form">
      <div class="field"><label for="task-title">Task</label><input class="input" id="task-title" required maxlength="120" value="${escapeHtml(task?.title || "")}" placeholder="Finish one meaningful task" /></div>
      <div class="form-grid"><div class="field"><label for="task-due">Due date</label><input class="input" id="task-due" type="date" value="${task?.due || ""}" /></div><div class="field"><label for="task-priority">Priority</label><select class="select" id="task-priority">${["low", "medium", "high", "critical"].map((p) => `<option value="${p}" ${task?.priority === p ? "selected" : ""}>${p[0].toUpperCase() + p.slice(1)}</option>`).join("")}</select></div></div>
      <div class="form-actions">${task ? `<button type="button" class="button danger" id="delete-task">Delete</button>` : ""}<button type="button" class="button secondary" data-close-modal>Cancel</button><button class="button">${task ? "Save changes" : "Create task"}</button></div>
    </form>`);
    $("#task-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const item = task || { id: uid(), complete: false, createdAt: nowIso() };
      item.title = $("#task-title").value.trim();
      item.due = $("#task-due").value;
      item.priority = $("#task-priority").value;
      if (!task) state.tasks.push(item);
      saveState(); closeModal(); render(); toast(task ? "Task updated" : "Task created");
    });
    $("#delete-task")?.addEventListener("click", () => { if (confirm(`Delete ${task.title}?`)) { state.tasks = state.tasks.filter((t) => t.id !== task.id); saveState(); closeModal(); render(); } });
  }

  function saveJournal() {
    const content = $("#journal-content").value.trim();
    const existing = state.journal.find((e) => e.date === selectedJournalDate);
    if (existing) existing.content = content;
    else state.journal.push({ id: uid(), date: selectedJournalDate, content, createdAt: nowIso() });
    saveState(); render(); toast("Reflection saved");
  }

  function bindCoach() {
    $$('[data-new-conversation]').forEach((el) => el.addEventListener("click", newConversation));
    $$('[data-conversation]').forEach((el) => el.addEventListener("click", () => { state.activeConversationId = el.dataset.conversation; saveState(); render(); }));
    $$('[data-coach-prompt]').forEach((el) => el.addEventListener("click", () => { $("#coach-input").value = el.dataset.coachPrompt; $("#coach-input").focus(); }));
    $("#coach-form")?.addEventListener("submit", (e) => { e.preventDefault(); sendCoachMessage(); });
    $("#coach-input")?.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendCoachMessage(); } });
    const thread = $("#coach-thread");
    if (thread) thread.scrollTop = thread.scrollHeight;
  }

  function newConversation() {
    const conversation = { id: uid(), title: "New conversation", createdAt: nowIso(), messages: [] };
    state.conversations.unshift(conversation);
    state.activeConversationId = conversation.id;
    saveState(); render();
  }

  async function sendCoachMessage() {
    const input = $("#coach-input");
    const content = input?.value.trim();
    if (!content) return;
    let conversation = state.conversations.find((c) => c.id === state.activeConversationId);
    if (!conversation) {
      conversation = { id: uid(), title: content.slice(0, 48), createdAt: nowIso(), messages: [] };
      state.conversations.unshift(conversation);
      state.activeConversationId = conversation.id;
    }
    const previous = [...conversation.messages].reverse().find((m) => m.role === "user")?.content;
    conversation.messages.push({ id: uid(), role: "user", content, createdAt: nowIso() });
    if (conversation.title === "New conversation") conversation.title = content.slice(0, 48);
    saveState(); render();
    const reply = await getCoachReply(content, conversation);
    const current = state.conversations.find((item) => item.id === conversation.id);
    if (!current) return;
    current.messages.push({ id: uid(), role: "assistant", content: reply, createdAt: nowIso() });
    saveState(); render();
  }

  function coachPrompt(conversation) {
    const d = dashboardData();
    const habits = state.habits.map((h) => `${h.name}: ${habitRate(h)}% consistency, ${h.logs?.[todayKey()] ? "done today" : "not done today"}`).join("; ");
    const tasks = state.tasks.map((t) => `${t.title}: ${t.complete ? "complete" : "open"}${t.due ? `, due ${t.due}` : ""}`).join("; ");
    const history = conversation.messages.slice(-8).map((m) => ({ role: m.role, content: m.content }));
    return { system: `You are Reforge's practical habit coach. Give a warm, specific answer with a short explanation and 2-4 concrete next steps. Use the user's data as context, but never diagnose, shame, or claim causation. Keep responses under 220 words. Current score: ${d.score}%. Habits: ${habits || "none"}. Tasks: ${tasks || "none"}.`, history };
  }

  async function getCoachReply(question, conversation) {
    if (window.puter?.ai?.chat) {
      try {
        const prompt = coachPrompt(conversation);
        const response = await window.puter.ai.chat([{ role: "system", content: prompt.system }, ...prompt.history], { model: "gpt-5-nano", temperature: 0.4, max_tokens: 420 });
        const content = response?.message?.content;
        const text = Array.isArray(content) ? content.map((part) => part?.text || "").join("") : content || response?.text || "";
        if (text.trim()) return text.trim();
      } catch (error) {
        console.warn("Puter AI unavailable; using local coach", error);
      }
    }
    const previous = [...conversation.messages].reverse().find((m) => m.role === "user" && m.content !== question)?.content;
    return coachReply(question, previous);
  }

  function coachReply(question, previous) {
    const q = question.toLowerCase();
    const d = dashboardData();
    const rates = state.habits.map((h) => ({ name: h.name, rate: habitRate(h) })).sort((a, b) => b.rate - a.rate);
    const strongest = rates[0];
    const weakest = rates.at(-1);
    const openTasks = state.tasks.filter((t) => !t.complete).length;
    const context = previous ? `You previously said: “${previous.slice(0, 110)}”. I’m building on that.` : "I’m using the habits and tasks saved in this browser.";
    const mentionedHabit = state.habits.find((habit) => q.includes(habit.name.toLowerCase()));
    if (mentionedHabit && /habit|miss|skip|fail|consisten|change|improve/.test(q)) {
      const rate = habitRate(mentionedHabit);
      const doneToday = !!mentionedHabit.logs?.[todayKey()];
      return `${context}\n\nLet’s make ${mentionedHabit.name} easier to repeat. Its seven-day consistency is ${rate}%, and it is ${doneToday ? "already complete" : "still open"} today.\n\nTry this for the next seven days:\n1. Reduce the minimum version to something you can finish in five minutes.\n2. Attach it to a reliable cue, such as after breakfast or before plugging in your phone.\n3. Prepare the first step in advance so starting needs almost no decision.\n4. Count the small version as a win; doing more is optional.\n\nFor today, choose the exact cue and the five-minute version. What usually gets in the way: forgetting, low energy, or the habit feeling too large?`;
    }
    if (/pattern|notice|why|trend/.test(q)) {
      return `${context}\n\nYour current daily completion score is ${d.score}%. ${strongest ? `${strongest.name} is your strongest recent habit at ${strongest.rate}% over seven days.` : "You do not have enough habit history yet."} ${weakest && weakest !== strongest ? `${weakest.name} has the most room to improve at ${weakest.rate}%.` : ""}\n\nA useful experiment: make the weakest habit smaller for seven days, attach it to a routine you already do, and compare the result. This is an observed pattern, not a diagnosis.`;
    }
    if (/plan|week|tomorrow|schedule/.test(q)) {
      return `${context}\n\nA realistic seven-day plan:\n1. Keep your two most important habits visible and pause adding new ones.\n2. Choose one priority task each morning from your ${openTasks} open task${openTasks === 1 ? "" : "s"}.\n3. Use one 25-minute focus block before checking low-priority messages.\n4. Save a two-sentence journal note at the end of the day.\n\nReview the plan after seven days and keep only what was repeatable.`;
    }
    if (/focus|distract|procrast|stuck/.test(q)) {
      return `${context}\n\nTry a smaller focus reset:\n1. Write the single outcome for the next 25 minutes.\n2. Remove one obvious distraction, not every possible distraction.\n3. Stop when the timer ends and record whether the block worked.\n\nIf the same time of day keeps failing, move demanding work to an earlier energy window instead of relying on willpower.`;
    }
    if (/small|next step|start|overwhelm/.test(q)) {
      const next = state.tasks.find((t) => !t.complete)?.title || state.habits.find((h) => !h.logs?.[todayKey()])?.name || "write a two-minute reflection";
      return `${context}\n\nYour smallest useful next step is: ${next}.\n\nMake the first action take less than five minutes. After completing it, decide whether to continue. The goal is to create evidence of movement, not to solve the entire week at once.`;
    }
    return `${context}\n\nYour current score is ${d.score}%, with ${openTasks} open task${openTasks === 1 ? "" : "s"}. I would start by finishing one small task and one meaningful habit today.\n\nTell me what feels hardest—starting, staying focused, or choosing priorities—and I’ll turn it into a more specific plan.`;
  }

  function bindSettings() {
    $$('[data-theme-choice]').forEach((el) => el.addEventListener("click", () => setTheme(el.dataset.themeChoice)));
    $("[data-edit-name]")?.addEventListener("click", editName);
    $("[data-export]")?.addEventListener("click", exportData);
    $("[data-import]")?.addEventListener("click", () => $("#import-file").click());
    $("#import-file")?.addEventListener("change", importData);
    $("[data-reset]")?.addEventListener("click", resetData);
  }

  function setTheme(theme) {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem(THEME_KEY, theme);
    $("meta[name='theme-color']")?.setAttribute("content", theme === "dark" ? "#111512" : "#f5f3ee");
    render();
  }

  function editName() {
    openModal("Your name", `<form id="name-form"><div class="field"><label for="profile-name">Name</label><input class="input" id="profile-name" maxlength="50" value="${escapeHtml(state.profile.name)}" /></div><div class="form-actions"><button type="button" class="button secondary" data-close-modal>Cancel</button><button class="button">Save</button></div></form>`);
    $("#name-form").addEventListener("submit", (e) => { e.preventDefault(); state.profile.name = $("#profile-name").value.trim() || "You"; saveState(); closeModal(); render(); });
  }

  function exportData() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `reforge-backup-${todayKey()}.json`; a.click();
    URL.revokeObjectURL(url);
    toast("Backup downloaded");
  }

  function importData(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const imported = JSON.parse(reader.result);
        if (!Array.isArray(imported.habits) || !Array.isArray(imported.tasks)) throw new Error();
        state = { ...initialState(), ...imported };
        saveState(); render(); toast("Backup restored");
      } catch (_) { alert("That file is not a valid Reforge backup."); }
    };
    reader.readAsText(file);
  }

  function resetData() {
    if (!confirm("Reset every habit, task, journal entry, and coach conversation? This cannot be undone.")) return;
    state = initialState(); saveState(); render(); toast("Local data reset");
  }

  function openSidebar() {
    $("#sidebar").classList.add("open");
    $("#sidebar-backdrop").classList.add("show");
  }
  function closeSidebar() {
    $("#sidebar").classList.remove("open");
    $("#sidebar-backdrop").classList.remove("show");
  }

  function openCommand() {
    $("#command-backdrop").hidden = false;
    $("#command-input").value = "";
    renderCommandResults("");
    setTimeout(() => $("#command-input").focus(), 20);
  }
  function closeCommand() { $("#command-backdrop").hidden = true; }
  function renderCommandResults(query) {
    const q = query.trim().toLowerCase();
    const results = [
      ...state.habits.map((h) => ({ type: "Habit", title: h.name, subtitle: h.category || h.target, route: "habits", icon: "repeat-2" })),
      ...state.tasks.map((t) => ({ type: "Task", title: t.title, subtitle: t.complete ? "Completed" : t.due ? `Due ${formatDate(t.due)}` : "Active task", route: "tasks", icon: "square-check-big" })),
    ].filter((item) => !q || `${item.title} ${item.subtitle}`.toLowerCase().includes(q)).slice(0, 12);
    $("#command-results").innerHTML = results.length ? results.map((r) => `<button class="command-result" data-command-route="${r.route}">${icon(r.icon, 17)}<span><strong>${escapeHtml(r.title)}</strong><small>${escapeHtml(r.type)} · ${escapeHtml(r.subtitle)}</small></span>${icon("arrow-right", 15)}</button>`).join("") : `<div class="empty-state"><p>No matching habits or tasks.</p></div>`;
    $$('[data-command-route]').forEach((el) => el.addEventListener("click", () => { location.hash = el.dataset.commandRoute; closeCommand(); }));
    refreshIcons();
  }

  window.addEventListener("hashchange", render);
  $("#theme-button").addEventListener("click", () => setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark"));
  $("#menu-button").addEventListener("click", openSidebar);
  $("#mobile-more").addEventListener("click", openSidebar);
  $("#sidebar-backdrop").addEventListener("click", closeSidebar);
  $("#search-button").addEventListener("click", openCommand);
  $("#command-input").addEventListener("input", (e) => renderCommandResults(e.target.value));
  $("#command-backdrop").addEventListener("mousedown", (e) => { if (e.target === e.currentTarget) closeCommand(); });
  $("#modal-backdrop").addEventListener("mousedown", (e) => { if (e.target === e.currentTarget) closeModal(); });
  document.addEventListener("click", (e) => { if (e.target.closest("[data-close-modal]")) closeModal(); });
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); openCommand(); }
    if (e.key === "Escape") { closeModal(); closeCommand(); closeSidebar(); }
  });

  if (!location.hash) history.replaceState(null, "", "#dashboard");
  render();
  refreshIcons();
})();
