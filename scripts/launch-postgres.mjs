import pg from "pg";
import { installPostgres } from "./install-postgres.mjs";
import { readSecret } from "./terminal-password.mjs";
import {
  getGeneratedPassword,
  rememberGeneratedPassword,
} from "./windows-app-key.mjs";

const connection = {
  host: process.env.PGHOST || "127.0.0.1",
  port: Number(process.env.PGPORT || 5432),
  user: process.env.PGUSER || "beauty_app",
  database: process.env.PGDATABASE || "beauty_academy",
  connectionTimeoutMillis: 5000,
};

async function start() {
  if (
    process.env.PGPASSWORD ||
    process.platform !== "win32" ||
    !["localhost", "127.0.0.1", "::1"].includes(connection.host) ||
    connection.user !== "beauty_app" ||
    connection.database !== "beauty_academy"
  ) {
    await import("./serve-postgres.mjs");
    return;
  }

  let cached = await getGeneratedPassword(connection);
  if (cached) {
    const check = new pg.Client({ ...connection, password: cached });
    try {
      await check.connect();
      await check.end();
      process.env.PGPASSWORD = cached;
      await import("./serve-postgres.mjs");
      return;
    } catch (error) {
      await check.end().catch(() => {});
      if (!["28P01", "3D000"].includes(error.code)) throw error;
      if (error.code === "28P01") cached = "";
    }
  }

  console.log("Beauty Academy · PostgreSQL");
  const existingPassword = await readSecret(
    "Already have a beauty_app password? Enter it, or press Enter for first-time setup: ",
  );
  if (existingPassword) {
    process.env.PGPASSWORD = existingPassword;
  } else {
    console.log(
      "First-time setup creates a separate database and a limited application role.",
    );
    const adminUser = process.env.BEAUTY_PG_ADMIN || "postgres";
    const adminPassword = await readSecret(
      `Existing PostgreSQL password for ${adminUser}: `,
    );
    process.env.PGPASSWORD = await installPostgres({
      admin: { ...connection, user: adminUser, password: adminPassword },
      knownPassword: cached,
      askExisting: () =>
        readSecret(
          "The beauty_app role already exists. Enter its current password: ",
        ),
      rememberGenerated: (password) =>
        rememberGeneratedPassword(connection, password),
    });
    console.log("Database beauty_academy is ready.");
  }
  await import("./serve-postgres.mjs");
}

try {
  await start();
} catch (error) {
  const hint = {
    "28P01":
      "PostgreSQL rejected the password. Open pgAdmin to verify your database login.",
    ECONNREFUSED:
      "PostgreSQL is not responding. Start its Windows service and try again.",
    42501:
      "The admin account needs permission to create the database and role.",
  }[error.code];
  console.error(hint || error.message);
  process.exitCode = 1;
}
