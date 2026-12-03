let account = {
  hasAccount: false,
  user: null,
  local: false,
  error: "",
  needsImport: false,
};
let authMode = "";
let recoverCode = "";
let authReturnTo = "#/profile";
let authBusy = false;
let learningQueue = Promise.resolve();
let quizResults = {};

async function api(path, payload) {
  const response = await fetch(path, {
    cache: "no-store",
    ...(payload === undefined
      ? {}
      : {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }),
    signal: AbortSignal.timeout(15_000),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(
      data.error || "The server could not complete this request.",
    );
    error.status = response.status;
    throw error;
  }
  return data;
}

function applyLearning(data) {
  favorites.clear();
  completed.clear();
  for (const id of data?.favorites ?? []) favorites.add(id);
  for (const id of data?.completed ?? []) completed.add(id);
  viewTimes = data?.viewTimes ?? [];
  localActivity = data?.activity ?? [];
  quizResults = data?.quizzes ?? {};
}

async function readSiteSession() {
  const localFile = location.protocol === "file:";
  const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(
    location.hostname,
  );
  try {
    if (location.protocol === "file:") throw new Error("Local file");
    const state = await api("/api/session");
    account = { ...state, local: false, error: "" };
    profileName = account.user?.displayName ?? "";
    applyLearning(state.learning);
  } catch (error) {
    const localPreview = localFile || (loopback && error.status === 404);
    account = {
      hasAccount: false,
      user: null,
      local: localPreview,
      error: localPreview
        ? ""
        : "The account service is unavailable. Reload to try again.",
    };
    if (!localPreview) {
      profileName = "";
      applyLearning(null);
    }
  }
}

function sendLearning(action, data = {}) {
  if (account.local || !account.user) return Promise.resolve();
  const task = learningQueue.then(async () => {
    const result = await api("/api/learning", { action, ...data });
    applyLearning(result.learning);
  });
  learningQueue = task.catch(() => {});
  return task;
}

async function importLocalProgress() {
  if (!account.needsImport) return;
  const legacy = {
    favorites: read("favorites", []),
    completed: read("lessons", []),
    viewTimes: read("view-times", []),
    activity: read("activity", []),
  };
  if (
    Object.values(legacy).some((value) => Array.isArray(value) && value.length)
  )
    await sendLearning("import", legacy);
}

function visitAuth(destination = "#/profile", mode = "") {
  authReturnTo = destination;
  authMode = mode;
  const address = mode ? "#/auth?mode=" + mode : "#/auth";
  if (location.hash === address) route();
  else location.hash = address;
}

function afterAuth() {
  recoverCode = "";
  authMode = "";
  const destination = authReturnTo;
  authReturnTo = "#/profile";
  location.replace(destination);
}

function renderAuth(requestedMode = "") {
  const signupAllowed = account.allowSignup !== false && (account.multipleAccounts || !account.hasAccount);
  const mode = requestedMode || authMode || (signupAllowed ? "signup" : "login");
  const externalHttp = location.protocol === "http:" &&
    !["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
  const title = {
    signup: "Create Your Account",
    login: "Sign In",
    recover: "Reset Your Password",
    password: "Change Your Password",
  }[mode];
  const passwordLabel =
    mode === "recover" || mode === "password" ? "New password" : "Password";
  const newPassword = mode !== "login";
  const suggestedName = mode === "signup" ? read("profile", "") : "";

  app.innerHTML = `<div class="inner">${header("auth")}<main class="account-layout">
    <section class="account-art" aria-label="Beauty Academy"></section>
    <section class="account-card">
      ${
        recoverCode
          ? `<h1>Save Your Recovery Code</h1>
        <p>Keep this code somewhere safe. You’ll need it to reset your password if you forget it.</p>
        <code class="recovery-code" aria-label="Recovery code">${escapeHtml(recoverCode)}</code>
        <div class="account-actions"><button class="pill outline" data-account="copy">Copy Code</button>
          <button class="pill dark" data-account="continue">${account.user ? "Continue to My Profile →" : "Continue to Sign In →"}</button></div>
        <p id="account-status" role="status"></p>`
          : mode === "signup" && account.hasAccount && !account.multipleAccounts
            ? `<h1>Create Your Account</h1><p>An account already exists. This installation supports one account.</p><a class="pill outline" href="#/auth?mode=login">Sign In →</a>`
            : account.readOnly || (externalHttp && !account.privateHttpAuth)
            ? `<h1>${title}</h1><p>Use an HTTPS address or an SSH tunnel to create an account or sign in.</p><a class="pill outline" href="#/courses">Browse Courses →</a>`
            : account.local
            ? `<h1>Account Sign-In</h1><p>Sign-in is available on the hosted site. You’re viewing the offline copy.</p><a class="pill outline" href="#/courses">Browse Courses →</a>`
            : mode === "signup" && account.allowSignup === false
            ? `<h1>Create Your Account</h1><p>Account creation is available from the local address.</p><a class="pill outline" href="#/auth?mode=login">Sign In →</a>`
            : `<h1>${title}</h1>
      <p>${mode === "signup" ? "Create a username and password for Beauty Academy." : mode === "recover" ? "Enter the recovery code you saved when you created your account." : mode === "password" ? "Changing your password signs out your other devices." : "Access your courses, progress and profile."}</p>
      <form id="account-form" data-mode="${mode}">
        ${mode !== "password" ? '<label>Username<input name="username" autocomplete="username" required maxlength="32" autocapitalize="none" spellcheck="false"></label>' : ""}
        ${mode === "signup" ? `<label>Display name <span>(optional)</span><input name="displayName" autocomplete="nickname" value="${escapeHtml(suggestedName)}" maxlength="80"></label>` : ""}
        ${mode === "recover" ? '<label>Recovery code<input name="recoveryCode" autocomplete="off" required spellcheck="false" maxlength="70"></label>' : ""}
        ${mode === "password" ? '<label>Current password<input name="currentPassword" type="password" required autocomplete="current-password" maxlength="512"></label>' : ""}
        <label>${passwordLabel}<input name="password" type="password" required maxlength="512" autocomplete="${newPassword ? "new-password" : "current-password"}" ${newPassword ? "minlength=12" : ""}></label>
        ${newPassword ? '<label>Confirm password<input name="confirmation" type="password" required minlength="12" maxlength="512" autocomplete="new-password"></label><p class="account-hint">Use at least 12 characters.</p>' : ""}
        <p id="account-status" role="status">${escapeHtml(account.error)}</p>
        <button class="pill dark" type="submit">${{ signup: "Create Account", login: "Sign In", recover: "Reset Password", password: "Change Password" }[mode]} →</button>
      </form>
      ${
        mode === "login"
          ? `<button class="account-link" data-account="recover">Forgot your password?</button>
            ${signupAllowed ? '<a class="account-link" href="#/auth?mode=signup">Create Account</a>' : ""}`
          : mode === "recover"
            ? '<button class="account-link" data-account="login">Back to Sign In</button>'
            : mode === "password"
              ? '<a class="account-link" href="#/profile/settings">Back to Settings</a>'
              : '<a class="account-link" href="#/auth?mode=login">Already have an account? Sign In</a>'
      }
      `
      }
    </section>
  </main></div>`;
}

function canManageCourses() {
  return account.local || (!!account.user && account.canManageCourses !== false);
}

document.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-account]");
  if (!button || authBusy) return;
  const action = button.dataset.account;
  if (action === "continue") {
    if (account.user) afterAuth();
    else {
      recoverCode = "";
      authMode = "login";
      if (location.hash === "#/auth?mode=login") renderAuth("login");
      else location.hash = "#/auth?mode=login";
    }
    return;
  }
  if (action === "copy") {
    try {
      await navigator.clipboard.writeText(recoverCode);
      document.querySelector("#account-status").textContent =
        "Recovery code copied.";
    } catch {
      document.querySelector("#account-status").textContent =
        "Select and copy the recovery code.";
    }
    return;
  }
  if (action === "change-password") {
    authMode = "password";
    authReturnTo = "#/profile/settings";
    location.hash = "#/auth";
    return;
  }
  authMode = action;
  renderAuth();
});

document.addEventListener("submit", async (event) => {
  const form = event.target;
  if (form.id !== "account-form") return;
  event.preventDefault();
  if (authBusy) return;
  const mode = form.dataset.mode;
  const values = Object.fromEntries(new FormData(form));
  const status = document.querySelector("#account-status");
  if (mode !== "login" && values.password !== values.confirmation) {
    status.textContent = "The passwords do not match.";
    return;
  }
  delete values.confirmation;
  const submit = form.querySelector('button[type="submit"]');
  submit.disabled = true;
  authBusy = true;
  status.textContent = "Please wait…";
  try {
    const result = await api("/api/auth/" + mode, values);
    form.reset();
    recoverCode = result.recoveryCode ?? "";
    await readSiteSession();
    if (!account.user && recoverCode) {
      renderAuth();
      document.querySelector("#account-status").textContent =
        "Save your recovery code, then sign in again.";
      return;
    }
    if (!account.user)
      throw new Error(
        "The account was updated, but the session was not opened. Sign in again.",
      );
    try {
      await importLocalProgress();
    } catch {
      /* The next sign-in can retry importing earlier browser progress. */
    }
    await loadCourseLibrary();
    if (recoverCode) renderAuth();
    else afterAuth();
  } catch (error) {
    status.textContent = error.message;
  } finally {
    authBusy = false;
    submit.disabled = false;
  }
});

async function signOut() {
  await learningQueue;
  await api("/api/auth/logout", {});
  recoverCode = "";
  authMode = "";
  account.user = null;
  profileName = "";
  applyLearning(null);
  editorSessions.clear();
  await loadCourseLibrary();
  location.hash = "#/";
}
