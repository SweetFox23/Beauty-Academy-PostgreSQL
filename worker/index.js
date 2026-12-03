function json(body, status = 200, headers = {}) {
  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...headers,
    },
  });
}

function storedJson(value) {
  return typeof value === "string" ? JSON.parse(value) : value;
}

async function parseBody(request, maxBytes) {
  if (!/^application\/json\b/i.test(request.headers.get("content-type") ?? ""))
    return null;
  if (!request.body || Number(request.headers.get("content-length")) > maxBytes)
    return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let length = 0;
  let text = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > maxBytes) {
        await reader.cancel();
        return null;
      }
      text += decoder.decode(value, { stream: true });
    }
    const data = JSON.parse(text + decoder.decode());
    return data && typeof data === "object" && !Array.isArray(data)
      ? data
      : null;
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

async function courseApi(request, db, url, owner, session, authoritative) {
  if (request.method === "GET") {
    const { results } = await db
      .prepare(
        "SELECT payload, revision FROM course_edits WHERE owner_id = ? ORDER BY course_id",
      )
      .bind(owner)
      .all();
    const courses = results.map((row) => ({
      ...storedJson(row.payload),
      revision: row.revision,
    }));
    if (mayEditCourses(session, owner)) return json({ courses, authoritative });
    return json({
      authoritative,
      courses: courses.filter(({ status }) => status === "published"),
      hidden: courses
        .filter(({ status }) => status !== "published")
        .map(({ id }) => id),
    });
  }
  if (request.method !== "PUT")
    return json({ error: "Method not allowed." }, 405);
  if (!session)
    return json({ error: "Sign in before changing a course." }, 401);
  if (!mayEditCourses(session, owner))
    return json({ error: "This account does not have permission to edit courses." }, 403);
  if (!sameOrigin(request, url))
    return json({ error: "Invalid request origin." }, 403);
  const course = await parseBody(request, 350_000);
  const error = courseError(course);
  if (error) return json({ error }, 400);
  const { revision, ...data } = course;
  if (!Number.isSafeInteger(revision) || revision < 0)
    return json({ error: "Invalid revision." }, 400);
  const payload = JSON.stringify(data);
  const change =
    revision === 0
      ? await db
          .prepare(
            "INSERT INTO course_edits (owner_id, course_id, payload, revision) VALUES (?, ?, ?, 1) ON CONFLICT (owner_id, course_id) DO NOTHING",
          )
          .bind(owner, course.id, payload)
          .run()
      : await db
          .prepare(
            "UPDATE course_edits SET payload = ?, revision = revision + 1 WHERE owner_id = ? AND course_id = ? AND revision = ?",
          )
          .bind(payload, owner, course.id, revision)
          .run();
  if (!change.meta.changes)
    return json(
      {
        error:
          "This course was updated on another device. Copy your unsaved changes and reload before editing it again.",
      },
      409,
    );
  return json({ course: { ...data, revision: revision + 1 } });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) {
      // The hosting gateway supplies identity for a signed-in site visitor.
      const owner = request.headers.get("oai-authenticated-user-id");
      if (!owner)
        return json(
          { error: "Open the private site through ChatGPT first." },
          401,
        );
      if (!env.DB) return json({ error: "Site database is unavailable." }, 503);
      if (env.readOnly && request.method !== "GET")
        return json({ error: "This address only supports browsing the catalog." }, 403);
      try {
        if (
          url.pathname === "/api/session" ||
          url.pathname.startsWith("/api/auth/")
        )
          return await authApi(request, env, url, owner);
        const session = await getSession(request, env, owner);
        if (url.pathname === "/api/mila") {
          if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);
          if (!sameOrigin(request, url)) return json({ error: "Invalid request origin." }, 403);
          const body = await parseBody(request, 250_000);
          if (!body) return json({ error: "Invalid message." }, 400);
          if (!env.milaChat) return json({ error: "Мила ещё не настроена на сервере." }, 503);
          const { status, ...result } = await env.milaChat(body, env.DB, owner);
          return json(result, status);
        }
        if (url.pathname === "/api/courses")
          return await courseApi(
            request,
            env.DB,
            url,
            owner,
            session,
            env.authoritativeCatalog === true,
          );
        if (["/api/learning", "/api/profile"].includes(url.pathname))
          return await learningApi(request, env.DB, url, session?.owner_id, session);
        return json({ error: "Not found." }, 404);
      } catch {
        return json(
          { error: "The site database is unavailable. Try again in a moment." },
          503,
        );
      }
    }
    if (!["GET", "HEAD"].includes(request.method))
      return new Response("Method not allowed", { status: 405 });
    const file = SITE_FILES[url.pathname];
    if (!Array.isArray(file)) return new Response("Not found", { status: 404 });
    const [type, encoded] = file;
    const bytes =
      request.method === "HEAD"
        ? null
        : Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0));
    return new Response(bytes, {
      headers: {
        "Content-Type": type,
        "Cache-Control": "no-cache",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "strict-origin-when-cross-origin",
      },
    });
  },
};
