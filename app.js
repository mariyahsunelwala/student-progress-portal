(() => {
  "use strict";

  const config = window.PORTAL_CONFIG || {};
  const API_URL = String(config.API_URL || "").trim();

  const $ = (id) => document.getElementById(id);
  const loginView = $("loginView");
  const dashboardView = $("dashboardView");
  const loginForm = $("loginForm");
  const loginButton = $("loginButton");
  const loginError = $("loginError");

  const subjects = [
    { key: "Hifzul_Quran", title: "Hifzul Quran", icon: "✦" },
    { key: "Taleemul_Quran", title: "Taleemul Quran", icon: "◈" },
    { key: "Kitabat", title: "Kitabat", icon: "✎" },
    { key: "Tadrees", title: "Tadrees", icon: "⌂" }
  ];

  let sessionToken = null;

  function showLogin(message = "") {
    sessionToken = null;
    dashboardView.classList.add("hidden");
    loginView.classList.remove("hidden");
    $("password").value = "";
    loginError.textContent = message;
  }

  function showDashboard() {
    loginView.classList.add("hidden");
    dashboardView.classList.remove("hidden");
  }

  function setBusy(busy) {
    loginButton.disabled = busy;
    loginButton.querySelector("span:first-child").textContent = busy
      ? "Signing in…" : "Sign in securely";
  }

  async function apiRequest(payload) {
    if (!API_URL) {
      throw new Error("The portal backend URL has not been configured yet. Please contact the portal administrator.");
    }

    // Apps Script web apps can redirect POST responses. text/plain avoids
    // triggering a browser CORS preflight. The deployment must allow access.
    const response = await fetch(API_URL, {
      method: "POST",
      redirect: "follow",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      throw new Error("The portal service could not be reached. Please try again.");
    }

    let data;
    try {
      data = await response.json();
    } catch (_) {
      throw new Error("The portal returned an unreadable response. Please contact the administrator.");
    }

    if (!data || data.success === false) {
      throw new Error((data && data.error) || "The request could not be completed.");
    }

    return data;
  }

  function numberOrNull(value) {
    if (value === "" || value === null || value === undefined) return null;
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[char]);
  }

  function getLatestResult(results) {
    if (!Array.isArray(results) || !results.length) return null;
    return results[0];
  }

  function renderDashboard(data) {
    const student = data.student || {};
    const results = Array.isArray(data.results) ? data.results : [];
    const remarks = Array.isArray(data.remarks) ? data.remarks : [];

    $("welcomeName").textContent = student.Student_Name
      ? `Hello, ${student.Student_Name}` : "Welcome";
    $("studentMeta").textContent = [
      student.Class ? `Class ${student.Class}` : "",
      student.ITS_Number ? `ITS ${student.ITS_Number}` : ""
    ].filter(Boolean).join("  ·  ") || "Weekly progress overview";

    const latest = getLatestResult(results);
    if (!latest) {
      $("latestTotal").innerHTML = `—<small>/ 40</small>`;
      $("latestWeek").textContent = "No results published yet";
      $("scorePercent").textContent = "—";
      $("scoreRing").style.background = "transparent";
    } else {
      const total = numberOrNull(latest.Total_40);
      $("latestTotal").innerHTML = `${total === null ? "—" : total}<small>/ 40</small>`;
      $("latestWeek").textContent = latest.Week_Start || latest.Week_ID
        ? `Week ${latest.Week_ID || ""}${latest.Week_Start ? ` · ${latest.Week_Start}` : ""}${latest.Week_End ? ` – ${latest.Week_End}` : ""}`
        : "Latest published results";
      $("scorePercent").textContent = total === null ? "—" : `${Math.round(total / 40 * 100)}%`;
    }

    $("weekLabel").textContent = (data.settings && data.settings.currentWeek)
      ? `Current week · ${data.settings.currentWeek}` : "Weekly results";

    $("subjectGrid").innerHTML = subjects.map((subject) => {
      const score = latest ? numberOrNull(latest[subject.key]) : null;
      const safeScore = score === null ? "—" : score;
      const width = score === null ? 0 : Math.max(0, Math.min(100, score * 10));
      return `
        <article class="subject-card">
          <div class="subject-top"><span class="subject-icon">${subject.icon}</span></div>
          <h3>${subject.title}</h3>
          <div class="subject-score">${safeScore}<small> / 10</small></div>
          <div class="bar"><span style="width:${width}%"></span></div>
        </article>`;
    }).join("");

    $("historyList").innerHTML = results.length ? results.map((row) => {
      const total = numberOrNull(row.Total_40);
      const week = row.Week_ID ? `Week ${escapeHtml(row.Week_ID)}` : "Weekly result";
      const dates = [row.Week_Start, row.Week_End].filter(Boolean).map(escapeHtml).join(" – ");
      return `<div class="history-item">
        <div><div class="history-date">${week}</div><div class="history-sub">${dates || "Published result"}</div></div>
        <div class="history-total">${total === null ? "—" : total}<small> / 40</small></div>
      </div>`;
    }).join("") : `<div class="empty-state">Your child's weekly results will appear here once published.</div>`;

    $("remarksList").innerHTML = remarks.length ? remarks.map((remark) => `
      <div class="remark-item">
        <div class="remark-text">${escapeHtml(remark.Teacher_Remarks || "No written remark.")}</div>
        <div class="remark-by">${escapeHtml(remark.Teacher_Name || "Teacher")}${remark.Week_ID ? ` · Week ${escapeHtml(remark.Week_ID)}` : ""}</div>
      </div>
    `).join("") : `<div class="empty-state">Teacher remarks will appear here.</div>`;
  }

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    loginError.textContent = "";

    const its = $("its").value.trim();
    const password = $("password").value;

    if (!its || !password) {
      loginError.textContent = "Enter both your ITS Number and password.";
      return;
    }

    setBusy(true);
    try {
      const login = await apiRequest({ action: "login", its, password });
      if (!login.sessionToken) throw new Error("Login response did not include a session. Please contact the administrator.");

      sessionToken = login.sessionToken;
      const dashboard = await apiRequest({
        action: "dashboard",
        sessionToken
      });

      if (dashboard.resultsVisible === false) {
        renderDashboard({ ...dashboard, results: [], remarks: [] });
      } else {
        renderDashboard(dashboard);
      }
      showDashboard();
    } catch (error) {
      sessionToken = null;
      loginError.textContent = error.message || "Unable to sign in. Please try again.";
    } finally {
      setBusy(false);
    }
  });

  $("togglePassword").addEventListener("click", () => {
    const password = $("password");
    const visible = password.type === "password";
    password.type = visible ? "text" : "password";
    $("togglePassword").textContent = visible ? "Hide" : "Show";
    $("togglePassword").setAttribute("aria-label", visible ? "Hide password" : "Show password");
  });

  $("logoutButton").addEventListener("click", async () => {
    const token = sessionToken;
    showLogin();
    if (token) {
      try {
        await apiRequest({ action: "logout", sessionToken: token });
      } catch (_) {
        // Local session is cleared even if the server is temporarily unreachable.
      }
    }
  });

  // Do not store the session token in localStorage or expose it in the URL.
  showLogin();
})();
