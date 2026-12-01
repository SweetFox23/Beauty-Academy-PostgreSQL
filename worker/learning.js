const emptyLearning = () => ({
  favorites: [],
  completed: [],
  viewTimes: [],
  activity: [],
  quizzes: {},
});
const keyPattern = /^[A-Za-z0-9_-]{1,161}$/;
const activityIcons = new Set(["play", "check", "upload"]);
const days = 90 * 24 * 60 * 60 * 1000;

function validKey(value) {
  return typeof value === "string" && keyPattern.test(value);
}

async function readLearning(db, owner) {
  const row = await db
    .prepare("SELECT state, revision FROM site_learning WHERE owner_id = ?")
    .bind(owner)
    .first();
  return row
    ? { state: storedJson(row.state), revision: row.revision }
    : { state: emptyLearning(), revision: 0 };
}

function trimViews(views, now) {
  return (Array.isArray(views) ? views : [])
    .filter(
      (value) =>
        Number.isSafeInteger(value) && value > now - days && value <= now,
    )
    .slice(0, 5000);
}

function sanitiseLegacy(input, now) {
  const keys = (values, max) =>
    Array.isArray(values)
      ? [...new Set(values.filter(validKey))].slice(0, max)
      : [];
  return {
    ...emptyLearning(),
    favorites: keys(input.favorites, 250),
    completed: keys(input.completed, 3000),
    viewTimes: trimViews(input.viewTimes, now),
    activity: (Array.isArray(input.activity) ? input.activity : [])
      .filter(
        (row) =>
          Array.isArray(row) &&
          activityIcons.has(row[0]) &&
          typeof row[1] === "string" &&
          row[1].length <= 120 &&
          Number.isSafeInteger(row[2]) &&
          row[2] <= now &&
          row[2] >= now - days,
      )
      .slice(0, 30)
      .map(([icon, title, date]) => [icon, title, date]),
  };
}

function markActivity(state, symbol, title, now) {
  state.activity = [[symbol, title, now], ...state.activity].slice(0, 30);
}

function mutateLearning(state, input, revision) {
  const now = Date.now();
  const { action, key, enabled } = input;
  if (action === "import")
    return revision === 0 ? sanitiseLegacy(input, now) : state;
  if (action === "favorite" || action === "complete") {
    if (!validKey(key) || typeof enabled !== "boolean") return null;
    const field = action === "favorite" ? "favorites" : "completed";
    const added = enabled && !state[field].includes(key);
    if (added)
      state[field] = [key, ...state[field]].slice(
        0,
        action === "favorite" ? 250 : 3000,
      );
    if (!enabled) state[field] = state[field].filter((value) => value !== key);
    if (added && action === "complete")
      markActivity(state, "check", "You completed a lesson", now);
    return state;
  }
  if (action === "view") {
    state.viewTimes = trimViews([now, ...state.viewTimes], now);
    return state;
  }
  if (action === "course-saved") {
    markActivity(state, "upload", "You saved a course", now);
    return state;
  }
  if (action === "quiz") {
    const { score, total } = input;
    if (
      !validKey(key) ||
      !Number.isInteger(score) ||
      !Number.isInteger(total) ||
      total < 1 ||
      total > 20 ||
      score < 0 ||
      score > total
    )
      return null;
    const quizzes = Object.entries(state.quizzes).filter(([id]) => id !== key);
    state.quizzes = Object.fromEntries(
      [[key, { score, total, date: now }], ...quizzes].slice(0, 250),
    );
    markActivity(state, "check", "You completed a quiz", now);
    return state;
  }
  return null;
}

async function learningApi(request, db, url, owner, session) {
  if (!session) return json({ error: "Sign in first." }, 401);
  const isProfile = url.pathname === "/api/profile";
  if (request.method !== "POST")
    return json({ error: "Method not allowed." }, 405);
  if (!sameOrigin(request, url))
    return json({ error: "Invalid request origin." }, 403);
  const input = await parseBody(request, 380_000);
  if (!input) return json({ error: "Invalid request." }, 400);
  if (isProfile) {
    const displayName = displayNameFor(input.displayName);
    if (!displayName || displayName.length > 80)
      return json(
        { error: "Enter a display name of up to 80 characters." },
        400,
      );
    await db
      .prepare("UPDATE site_accounts SET display_name = ? WHERE owner_id = ?")
      .bind(displayName, owner)
      .run();
    return json({ user: { username: session.username, displayName } });
  }
  for (let attempt = 0; attempt < 5; attempt++) {
    const { state, revision } = await readLearning(db, owner);
    if (input.action === "import" && revision !== 0)
      return json({ learning: state });
    const next = mutateLearning(state, input, revision);
    if (!next) return json({ error: "Invalid progress update." }, 400);
    const encoded = JSON.stringify(next);
    const result =
      revision === 0
        ? await db
            .prepare(
              "INSERT INTO site_learning (owner_id, revision, state) VALUES (?, 1, ?) ON CONFLICT(owner_id) DO NOTHING",
            )
            .bind(owner, encoded)
            .run()
        : await db
            .prepare(
              "UPDATE site_learning SET state = ?, revision = revision + 1 WHERE owner_id = ? AND revision = ?",
            )
            .bind(encoded, owner, revision)
            .run();
    if (result.meta.changes) return json({ learning: next });
  }
  return json({ error: "Another update is still saving. Try again." }, 409);
}
