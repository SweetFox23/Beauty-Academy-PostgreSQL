import { argon2idAsync } from "@noble/hashes/argon2.js";

const sessionCookie = "__Host-beauty_session";
const sessionDuration = 7 * 24 * 60 * 60;
const authWindow = 15 * 60_000;
const dummySalt = "00000000000000000000000000000000";
const encoder = new TextEncoder();

function hex(bytes) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
    "",
  );
}

function unhex(value) {
  return Uint8Array.from(value.match(/../g) ?? [], (pair) =>
    parseInt(pair, 16),
  );
}

function randomHex(length) {
  return hex(crypto.getRandomValues(new Uint8Array(length)));
}

async function digest(value) {
  return hex(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", encoder.encode(value)),
    ),
  );
}

async function hashPassword(password, salt) {
  const bytes = await argon2idAsync(encoder.encode(password), unhex(salt), {
    m: 19 * 1024,
    t: 2,
    p: 1,
    dkLen: 32,
  });
  return hex(bytes);
}

function secureEqual(a, b) {
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let i = 0; i < a.length; i++)
    difference |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return difference === 0;
}

function usernameFor(value) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

function validUsername(username) {
  return /^[a-z0-9][a-z0-9._-]{2,31}$/.test(username);
}

function validNewPassword(password) {
  return (
    typeof password === "string" &&
    [...password].length >= 12 &&
    encoder.encode(password).length <= 512
  );
}

function usablePassword(password) {
  return (
    typeof password === "string" &&
    password.length > 0 &&
    encoder.encode(password).length <= 512
  );
}

function displayNameFor(value) {
  return typeof value === "string" ? value.trim() : "";
}

const accountColumns = "owner_id, username, display_name, password_hash, password_salt, recovery_hash, password_epoch";

function accountQuery(db, owner) {
  return db
    .prepare(`SELECT ${accountColumns} FROM site_accounts WHERE owner_id = ?`)
    .bind(owner)
    .first();
}

function academyAccountQuery(db, academy, username) {
  return db
    .prepare(`SELECT ${accountColumns} FROM site_accounts WHERE academy_id = ? AND username = ?`)
    .bind(academy, username)
    .first();
}

function cleanUser(row) {
  return { username: row.username, displayName: row.display_name };
}

function cookie(request, privateHttpAuth) {
  const pattern = privateHttpAuth
    ? /(?:^|;\s*)beauty_lan_session=([a-f0-9]{64})(?:;|$)/
    : /(?:^|;\s*)__Host-beauty_session=([a-f0-9]{64})(?:;|$)/;
  const match = (request.headers.get("cookie") ?? "").match(pattern);
  return match?.[1];
}

function sessionHeader(value, privateHttpAuth, maxAge = sessionDuration) {
  const name = privateHttpAuth ? "beauty_lan_session" : sessionCookie;
  const secure = privateHttpAuth ? "" : "; Secure";
  return `${name}=${value}; Path=/; Max-Age=${maxAge}${secure}; HttpOnly; SameSite=Lax`;
}

async function getSession(request, env, owner) {
  const token = cookie(request, env.privateHttpAuth);
  if (!token || !owner) return null;
  const scope = env.multipleAccounts ? "a.academy_id" : "s.owner_id";
  const editorColumn = env.multipleAccounts ? ", a.course_editor" : "";
  return env.DB
    .prepare(
      `SELECT a.owner_id, a.username, a.display_name, a.password_epoch${editorColumn} FROM site_sessions s JOIN site_accounts a ON a.owner_id = s.owner_id AND a.password_epoch = s.password_epoch WHERE s.token_hash = ? AND ${scope} = ? AND s.expires_at > ?`,
    )
    .bind(await digest(token), owner, Date.now())
    .first();
}

function mayEditCourses(session, owner) {
  return session?.owner_id === owner || session?.course_editor === true;
}

function sameOrigin(request, url) {
  const origin = request.headers.get("origin");
  const site = request.headers.get("sec-fetch-site");
  return (
    (!origin || origin === url.origin) && (!site || site === "same-origin")
  );
}

async function authBudget(db, owner) {
  const now = Date.now();
  const row = await db
    .prepare(
      "INSERT INTO site_auth_attempts (owner_id, attempts, window_until) VALUES (?, 1, ?) ON CONFLICT (owner_id) DO UPDATE SET attempts = CASE WHEN site_auth_attempts.window_until <= ? THEN 1 WHEN site_auth_attempts.attempts >= 9 THEN 9 ELSE site_auth_attempts.attempts + 1 END, window_until = CASE WHEN site_auth_attempts.window_until <= ? THEN excluded.window_until ELSE site_auth_attempts.window_until END RETURNING attempts, window_until",
    )
    .bind(owner, now + authWindow, now, now)
    .first();
  return row.attempts <= 8
    ? 0
    : Math.max(1, Math.ceil((row.window_until - now) / 1000));
}

async function mintSession(db, owner, epoch, request, privateHttpAuth) {
  const token = randomHex(32);
  const now = Date.now();
  const previous = cookie(request, privateHttpAuth);
  const statements = [
    db
      .prepare(
        "DELETE FROM site_sessions WHERE owner_id = ? AND (expires_at <= ? OR password_epoch < ?)",
      )
      .bind(owner, now, epoch),
  ];
  if (previous)
    statements.push(
      db
        .prepare(
          "DELETE FROM site_sessions WHERE owner_id = ? AND token_hash = ?",
        )
        .bind(owner, await digest(previous)),
    );
  statements.push(
    db
      .prepare(
        "INSERT INTO site_sessions (token_hash, owner_id, password_epoch, expires_at) VALUES (?, ?, ?, ?)",
      )
      .bind(await digest(token), owner, epoch, now + sessionDuration * 1000),
  );
  statements.push(
    db.prepare("DELETE FROM site_auth_attempts WHERE owner_id = ?").bind(owner),
  );
  await db.batch(statements);
  return sessionHeader(token, privateHttpAuth);
}

function recoveryParts() {
  const token = randomHex(24);
  return { formatted: token.match(/.{6}/g).join("-"), token };
}

function recoveryValue(value) {
  if (typeof value !== "string" || value.length > 70) return "";
  const clean = value.toLowerCase().replace(/[\s-]/g, "");
  return /^[a-f0-9]{48}$/.test(clean) ? clean : "";
}

async function signup(env, owner, request, input, account) {
  const { DB: db, privateHttpAuth, multipleAccounts } = env;
  if (!multipleAccounts && account)
    return json(
      {
        error: "An account already exists. Sign in or use your recovery code.",
      },
      409,
    );
  const username = usernameFor(input.username);
  const displayName = displayNameFor(input.displayName) || username;
  if (!validUsername(username))
    return json(
      {
        error:
          "Use 3–32 letters, numbers, dots, dashes or underscores for the username.",
      },
      400,
    );
  if (displayName.length > 80)
    return json(
      { error: "Use up to 80 characters for the display name." },
      400,
    );
  if (!validNewPassword(input.password))
    return json(
      { error: "Use at least 12 characters for your password." },
      400,
    );
  const salt = randomHex(16);
  const recovery = recoveryParts();
  const hash = await hashPassword(input.password, salt);
  const values = [username, displayName, hash, salt, await digest(recovery.token)];
  let accountOwner = owner;
  if (multipleAccounts) {
    const ownerAccount = await db.prepare(
      "INSERT INTO site_accounts (owner_id, academy_id, username, display_name, password_hash, password_salt, recovery_hash) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING",
    ).bind(owner, owner, ...values).run();
    if (!ownerAccount.meta.changes) {
      accountOwner = "student-" + randomHex(16);
      try {
        await db.prepare(
          "WITH new_owner AS (INSERT INTO academy_owners (owner_id) VALUES (?) RETURNING owner_id) INSERT INTO site_accounts (owner_id, academy_id, username, display_name, password_hash, password_salt, recovery_hash) SELECT owner_id, ?, ?, ?, ?, ?, ? FROM new_owner",
        ).bind(accountOwner, owner, ...values).run();
      } catch (error) {
        if (error.code !== "23505" || error.constraint !== "site_accounts_academy_username") throw error;
        return json({ error: "This username is already registered. Sign in or choose another username." }, 409);
      }
    }
  } else {
    const result = await db.prepare(
      "INSERT INTO site_accounts (owner_id, username, display_name, password_hash, password_salt, recovery_hash) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(owner_id) DO NOTHING",
    ).bind(owner, ...values).run();
    if (!result.meta.changes)
      return json({ error: "An account already exists. Sign in." }, 409);
  }
  const header = await mintSession(db, accountOwner, 1, request, privateHttpAuth);
  return json(
    { user: { username, displayName }, recoveryCode: recovery.formatted },
    201,
    { "Set-Cookie": header },
  );
}

async function login(db, owner, request, input, account, privateHttpAuth) {
  if (!usablePassword(input.password))
    return json({ error: "Enter a username and password." }, 400);
  const hash = await hashPassword(
    input.password,
    account?.password_salt ?? dummySalt,
  );
  if (
    !account ||
    !secureEqual(hash, account.password_hash) ||
    usernameFor(input.username) !== account.username
  ) {
    return json({ error: "The username or password is incorrect." }, 401);
  }
  const header = await mintSession(db, owner, account.password_epoch, request, privateHttpAuth);
  return json({ user: cleanUser(account) }, 200, { "Set-Cookie": header });
}

async function replacePassword(db, owner, request, input, account, recover, privateHttpAuth) {
  if (!account) return json({ error: "No account has been created yet." }, 404);
  if (!validNewPassword(input.password))
    return json(
      { error: "Use at least 12 characters for the new password." },
      400,
    );
  if (recover) {
    const code = recoveryValue(input.recoveryCode);
    if (
      usernameFor(input.username) !== account.username ||
      !code ||
      !secureEqual(await digest(code), account.recovery_hash)
    ) {
      return json(
        { error: "The username or recovery code is incorrect." },
        401,
      );
    }
  } else {
    if (
      !usablePassword(input.currentPassword) ||
      !secureEqual(
        await hashPassword(input.currentPassword, account.password_salt),
        account.password_hash,
      )
    ) {
      return json({ error: "The current password is incorrect." }, 401);
    }
  }
  const salt = randomHex(16);
  const recovery = recoveryParts();
  const hash = await hashPassword(input.password, salt);
  const result = await db
    .prepare(
      "UPDATE site_accounts SET password_hash = ?, password_salt = ?, recovery_hash = ?, password_epoch = password_epoch + 1 WHERE owner_id = ? AND password_epoch = ?",
    )
    .bind(
      hash,
      salt,
      await digest(recovery.token),
      owner,
      account.password_epoch,
    )
    .run();
  if (!result.meta.changes)
    return json({ error: "The account changed. Sign in again." }, 409);
  const header = await mintSession(
    db,
    owner,
    account.password_epoch + 1,
    request,
    privateHttpAuth,
  );
  return json(
    { user: cleanUser(account), recoveryCode: recovery.formatted },
    200,
    { "Set-Cookie": header },
  );
}

async function authApi(request, env, url, owner) {
  const { DB: db, privateHttpAuth, multipleAccounts } = env;
  if (url.pathname === "/api/session") {
    if (request.method !== "GET")
      return json({ error: "Method not allowed." }, 405);
    const session = await getSession(request, env, owner);
    const account = session || (await accountQuery(db, owner));
    const accountOwner = session?.owner_id;
    const learning = accountOwner ? await readLearning(db, accountOwner) : null;
    return json({
      hasAccount: !!account,
      user: session ? cleanUser(session) : null,
      learning: learning?.state ?? null,
      needsImport: !!learning && accountOwner === owner && learning.revision === 0,
      ...(multipleAccounts ? { multipleAccounts: true, canManageCourses: mayEditCourses(session, owner) } : {}),
      ...(env.readOnly ? { readOnly: true } : {}),
      ...(env.allowSignup === false ? { allowSignup: false } : {}),
      ...(privateHttpAuth ? { privateHttpAuth: true } : {}),
    });
  }
  if (request.method !== "POST")
    return json({ error: "Method not allowed." }, 405);
  if (!sameOrigin(request, url))
    return json({ error: "Invalid request origin." }, 403);
  const action = url.pathname.split("/").at(-1);
  if (action === "signup" && env.allowSignup === false)
    return json({ error: "The site owner creates the account from the local address." }, 403);
  if (action === "logout") {
    const token = cookie(request, privateHttpAuth);
    const session = token && await getSession(request, env, owner);
    if (session)
      await db
        .prepare(
          "DELETE FROM site_sessions WHERE owner_id = ? AND token_hash = ?",
        )
        .bind(session.owner_id, await digest(token))
        .run();
    return json({ ok: true }, 200, { "Set-Cookie": sessionHeader("", privateHttpAuth, 0) });
  }
  if (!["signup", "login", "recover", "password"].includes(action))
    return json({ error: "Not found." }, 404);
  const input = await parseBody(request, 4096);
  if (!input) return json({ error: "Invalid request." }, 400);
  let account;
  if (action === "password") {
    const session = await getSession(request, env, owner);
    if (!session) return json({ error: "Sign in again first." }, 401);
    account = await accountQuery(db, session.owner_id);
  } else if (multipleAccounts) {
    if (action !== "signup") account = await academyAccountQuery(db, owner, usernameFor(input.username));
  } else {
    account = await accountQuery(db, owner);
  }
  const accountOwner = account?.owner_id || owner;
  const retry = await authBudget(db, accountOwner);
  if (retry)
    return json(
      { error: "Too many attempts. Try again in a few minutes." },
      429,
      { "Retry-After": String(retry) },
    );
  if (action === "signup") return signup(env, owner, request, input, account);
  if (action === "login") return login(db, accountOwner, request, input, account, privateHttpAuth);
  return replacePassword(
    db,
    accountOwner,
    request,
    input,
    account,
    action === "recover",
    privateHttpAuth,
  );
}
