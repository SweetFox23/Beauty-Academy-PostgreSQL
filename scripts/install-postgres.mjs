import { createHash, createHmac, pbkdf2Sync, randomBytes } from "node:crypto";
import pg from "pg";

const appRole = "beauty_app";
const appDatabase = "beauty_academy";

function scramVerifier(password) {
  const iterations = 4096;
  const salt = randomBytes(16);
  const salted = pbkdf2Sync(password, salt, iterations, 32, "sha256");
  const hmac = (label) => createHmac("sha256", salted).update(label).digest();
  const stored = createHash("sha256")
    .update(hmac("Client Key"))
    .digest("base64");
  return `SCRAM-SHA-256$${iterations}:${salt.toString("base64")}$${stored}:${hmac("Server Key").toString("base64")}`;
}

export async function installPostgres({
  admin,
  knownPassword,
  askExisting,
  rememberGenerated,
}) {
  const client = new pg.Client({ ...admin, database: "postgres" });
  await client.connect();
  try {
    await client.query("SELECT pg_advisory_lock(1062663171)");
    const {
      rows: [existing],
    } = await client.query(
      "SELECT pg_get_userbyid(datdba) AS owner FROM pg_database WHERE datname = $1",
      [appDatabase],
    );
    if (existing && existing.owner !== appRole)
      throw new Error(
        "Database beauty_academy already belongs to another role. Check its owner in pgAdmin.",
      );
    const { rowCount } = await client.query(
      "SELECT 1 FROM pg_roles WHERE rolname = $1",
      [appRole],
    );
    let password;
    if (rowCount) {
      password = knownPassword || (await askExisting());
      if (!password)
        throw new Error("Enter the existing password for beauty_app.");
      const check = new pg.Client({
        ...admin,
        user: appRole,
        password,
        database: existing ? appDatabase : "postgres",
      });
      await check.connect();
      await check.end();
    } else {
      password = randomBytes(32).toString("base64url");
      await rememberGenerated(password);
      const verifier = scramVerifier(password);
      await client.query(
        "CREATE ROLE beauty_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION PASSWORD " +
          client.escapeLiteral(verifier),
      );
    }
    if (!existing)
      await client.query("CREATE DATABASE beauty_academy OWNER beauty_app");
    return password;
  } finally {
    // Disconnecting releases the session-scoped lock even after an interrupted setup.
    await client.end();
  }
}
