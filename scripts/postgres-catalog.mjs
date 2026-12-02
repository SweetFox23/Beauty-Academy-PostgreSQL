import { readFile } from "node:fs/promises";
import { createContext, runInContext } from "node:vm";

export const postgresOwner = "beauty-academy-local";
const root = new URL("../", import.meta.url);

export async function setupPostgres(pool) {
  const schema = await readFile(
    new URL("postgres/001_schema.sql", root),
    "utf8",
  );
  const upgrade = await readFile(
    new URL("postgres/002_owner_relationships.sql", root),
    "utf8",
  );
  const accounts = await readFile(
    new URL("postgres/003_multiple_accounts.sql", root),
    "utf8",
  );
  const context = createContext({ URL });
  for (const file of [
    "content.js",
    "quiz.js",
    "course-model.js",
    "tutorials.js",
    "library.js",
  ]) {
    runInContext(
      await readFile(new URL("dist/" + file, root), "utf8"),
      context,
      { filename: file },
    );
  }
  const courses = runInContext("presetCourses", context);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(1062663162)");
    await client.query(schema);
    await client.query(upgrade);
    await client.query(accounts);
    await client.query(
      "INSERT INTO academy_owners(owner_id) VALUES ($1) ON CONFLICT DO NOTHING",
      [postgresOwner],
    );
    const seed = await client.query(
      "INSERT INTO academy_metadata(key, value) VALUES ('initial-catalog', '1') ON CONFLICT DO NOTHING",
    );
    if (seed.rowCount) {
      const saved =
        "INSERT INTO course_edits(owner_id, course_id, payload, revision) VALUES ($1, $2, $3, 1) ON CONFLICT DO NOTHING";
      for (const { revision, ...course } of courses) {
        await client.query(saved, [
          postgresOwner,
          course.id,
          JSON.stringify(course),
        ]);
      }
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}
