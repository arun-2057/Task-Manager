const API_BASE = "http://127.0.0.1:8000";
const PAGE_SIZE = 6;

let currentPage = 0;
let totalFetched = 0;
let currentQuery = "";
let currentFilter = "";

function token() { return localStorage.getItem("tm_token"); }
function setToken(t) { localStorage.setItem("tm_token", t); }
function clearToken() { localStorage.removeItem("tm_token"); }

async function apiFetch(path, opts = {}) {
  opts.headers = opts.headers || {};
  if (token()) opts.headers["Authorization"] = `Bearer ${token()}`;
  opts.headers["Content-Type"] = opts.headers["Content-Type"] || "application/json";
  const res = await fetch(API_BASE + path, opts);
  if (res.status === 401) {
    // token invalid
    clearToken();
    updateAuthUI();
  }
  return res;
}

/* ---------- Auth UI ---------- */
const authModal = new bootstrap.Modal(document.getElementById("authModal"));
const authTitle = document.getElementById("authTitle");
const registerFields = document.getElementById("registerFields");
const authForm = document.getElementById("authForm");
const btnShowLogin = document.getElementById("btnShowLogin");
const btnShowRegister = document.getElementById("btnShowRegister");
const btnLogout = document.getElementById("btnLogout");
const statusText = document.getElementById("statusText");

btnShowLogin.addEventListener("click", () => openAuth("login"));
btnShowRegister.addEventListener("click", () => openAuth("register"));
btnLogout.addEventListener("click", () => { clearToken(); updateAuthUI(); });

function openAuth(mode) {
  authForm.dataset.mode = mode;
  authTitle.textContent = mode === "login" ? "Login" : "Register";
  registerFields.classList.toggle("d-none", mode === "login");
  authModal.show();
}

authForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const mode = authForm.dataset.mode || "login";
  const username = document.getElementById("usernameInput").value.trim();
  const password = document.getElementById("passwordInput").value.trim();
  const email = document.getElementById("emailInput").value.trim();

  if (mode === "register") {
    // Register first
    const res = await apiFetch("/register", {
      method: "POST",
      body: JSON.stringify({ username, password, email })
    });
    if (!res.ok) {
      alert("Register failed: " + (await res.text()));
      return;
    }
    alert("Registered! Now login.");
    openAuth("login");
    return;
  } else {
    // Login -> token
    const body = new URLSearchParams();
    body.append("username", username);
    body.append("password", password);

    const res = await fetch(API_BASE + "/token", {
      method: "POST",
      body,
    });
    if (!res.ok) {
      alert("Login failed: " + (await res.text()));
      return;
    }
    const data = await res.json();
    setToken(data.access_token);
    authModal.hide();
    updateAuthUI();
    loadTasks(0); // reload tasks
  }
});

/* ---------- Task list ---------- */
const tasksContainer = document.getElementById("tasksContainer");
const createBtn = document.getElementById("createBtn");
const titleInput = document.getElementById("titleInput");
const descInput = document.getElementById("descInput");
const searchInput = document.getElementById("searchInput");
const searchBtn = document.getElementById("searchBtn");
const filterSelect = document.getElementById("filterSelect");
const pagination = document.getElementById("pagination");

createBtn.addEventListener("click", createTask);
searchBtn.addEventListener("click", () => {
  currentQuery = searchInput.value.trim();
  currentFilter = filterSelect.value;
  loadTasks(0);
});

async function loadTasks(page = 0) {
  currentPage = page;
  tasksContainer.innerHTML = "<div class='text-center py-3 text-muted'>Loading...</div>";
  const skip = page * PAGE_SIZE;
  const qparam = currentQuery ? `&q=${encodeURIComponent(currentQuery)}` : "";
  const completedParam = currentFilter ? `&completed=${currentFilter}` : "";
  const res = await apiFetch(`/tasks?skip=${skip}&limit=${PAGE_SIZE}${qparam}${completedParam}`);
  if (!res.ok) {
    tasksContainer.innerHTML = "<div class='text-danger p-3'>Failed to load tasks.</div>";
    return;
  }
  const data = await res.json();
  renderTasks(data);
  renderPagination(data.length, page);
}

function renderTasks(tasks) {
  if (!tasks.length) {
    tasksContainer.innerHTML = "<div class='p-3 text-muted'>No tasks found.</div>";
    return;
  }
  tasksContainer.innerHTML = "";
  tasks.forEach(t => {
    const item = document.createElement("div");
    item.className = "list-group-item d-flex justify-content-between align-items-start";
    item.innerHTML = `
      <div class="ms-2 me-auto">
        <div class="task-title">${escapeHtml(t.title)}</div>
        <div class="task-meta">${escapeHtml(t.description)}</div>
      </div>
      <div class="d-flex flex-column align-items-end">
        <div>
          <span class="badge ${t.completed ? 'badge-complete' : 'badge-incomplete'} text-white me-2">${t.completed ? 'Done' : 'Todo'}</span>
        </div>
        <div class="mt-2">
          <button class="btn btn-sm btn-outline-success me-1" data-action="toggle">${t.completed ? 'Mark Incomplete' : 'Mark Complete'}</button>
          <button class="btn btn-sm btn-outline-danger" data-action="delete">Delete</button>
        </div>
      </div>
    `;
    // events
    item.querySelector('[data-action="toggle"]').addEventListener("click", () => toggleStatus(t.id, t.completed));
    item.querySelector('[data-action="delete"]').addEventListener("click", () => deleteTask(t.id));
    tasksContainer.appendChild(item);
  });
}

function renderPagination(length, page) {
  // Simplified: show previous/next only
  pagination.innerHTML = "";
  const prevLi = document.createElement("li");
  prevLi.className = `page-item ${page === 0 ? 'disabled' : ''}`;
  prevLi.innerHTML = `<a class="page-link" href="#">Previous</a>`;
  prevLi.addEventListener("click", (e) => { e.preventDefault(); if (page > 0) loadTasks(page - 1); });
  pagination.appendChild(prevLi);

  const curLi = document.createElement("li");
  curLi.className = "page-item active";
  curLi.innerHTML = `<a class="page-link" href="#">Page ${page + 1}</a>`;
  pagination.appendChild(curLi);

  const nextLi = document.createElement("li");
  nextLi.className = `page-item ${length < PAGE_SIZE ? 'disabled' : ''}`;
  nextLi.innerHTML = `<a class="page-link" href="#">Next</a>`;
  nextLi.addEventListener("click", (e) => { e.preventDefault(); if (length >= PAGE_SIZE) loadTasks(page + 1); });
  pagination.appendChild(nextLi);
}

/* ---------- Task actions ---------- */
async function createTask() {
  const title = titleInput.value.trim();
  const desc = descInput.value.trim();
  if (!title) { alert("Title required"); return; }

  const res = await apiFetch("/tasks", {
    method: "POST",
    body: JSON.stringify({ title, description: desc })
  });

  if (res.status === 401) {
    alert("You must login to create tasks.");
    openAuth("login");
    return;
  }

  if (!res.ok) {
    alert("Create failed: " + await res.text());
    return;
  }

  titleInput.value = "";
  descInput.value = "";
  loadTasks(0);
}

async function deleteTask(id) {
  if (!confirm("Delete task?")) return;
  const res = await apiFetch(`/tasks/${id}`, { method: "DELETE" });
  if (!res.ok) { alert("Delete failed: " + await res.text()); return; }
  loadTasks(currentPage);
}

async function toggleStatus(id, completed) {
  const url = completed ? `/tasks/${id}/incomplete` : `/tasks/${id}/complete`;
  const res = await apiFetch(url, { method: "PUT" });
  if (!res.ok) { alert("Update failed: " + await res.text()); return; }
  loadTasks(currentPage);
}

/* ---------- Helpers ---------- */
function updateAuthUI() {
  const t = token();
  document.getElementById("btnLogout").classList.toggle("d-none", !t);
  document.getElementById("btnShowLogin").classList.toggle("d-none", !!t);
  document.getElementById("btnShowRegister").classList.toggle("d-none", !!t);
  statusText.textContent = t ? "Logged in" : "Not logged in";
}

function escapeHtml(unsafe) {
  return unsafe
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

/* ---------- Init ---------- */
updateAuthUI();
loadTasks(0);
