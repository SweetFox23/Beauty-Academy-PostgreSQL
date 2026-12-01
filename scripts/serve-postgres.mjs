import { createServer } from "node:http";
import { Readable } from "node:stream";
import pg from "pg";
import { postgresAdapter } from "./postgres-adapter.mjs";
import { postgresOwner, setupPostgres } from "./postgres-catalog.mjs";
import { readSecret } from "./terminal-password.mjs";
import application from "../dist/server/index.js";
import { createMilaChat, loadMilaConfig } from "./mila-openrouter.mjs";

const database = {
  host: process.env.PGHOST || "127.0.0.1",
  port: Number(process.env.PGPORT || 5432),
  database: process.env.PGDATABASE || "beauty_academy",
  user: process.env.PGUSER || "beauty_app",
  connectionTimeoutMillis: 5000,
  max: 5,
};
const port = Number(process.env.BEAUTY_PORT || 8471);

const password =
  process.env.PGPASSWORD ||
  (await readSecret(`PostgreSQL password for ${database.user}: `));
const pool = new pg.Pool({ ...database, password });
try {
  await setupPostgres(pool);
} catch (error) {
  await pool.end();
  const hint = {
    "28P01": "The PostgreSQL role or password was rejected.",
    "3D000":
      "Use first-time setup in start-postgres.cmd to create beauty_academy.",
    42501: "Connect as the beauty_app database owner.",
    ECONNREFUSED: "Check that PostgreSQL is running.",
  }[error.code];
  console.error(
    `PostgreSQL setup failed (${error.code || "connection"}). ${hint || "Check the PostgreSQL connection settings and try again."}`,
  );
  process.exit(1);
}
const env = { DB: postgresAdapter(pool), authoritativeCatalog: true,
  milaChat: createMilaChat(await loadMilaConfig()) };
const hosts = new Set([`localhost:${port}`, `127.0.0.1:${port}`]);

const server = createServer(async (incoming, outgoing) => {
  const host = incoming.headers.host;
  if (
    !hosts.has(host) ||
    !incoming.url?.startsWith("/") ||
    incoming.url.startsWith("//")
  ) {
    outgoing.writeHead(400).end("Invalid local address.");
    return;
  }
  try {
    const headers = new Headers(incoming.headers);
    // The listener is loopback-only. The caller cannot choose this account scope.
    headers.set("oai-authenticated-user-id", postgresOwner);
    const hasBody = !["GET", "HEAD"].includes(incoming.method);
    const request = new Request(`http://${host}${incoming.url}`, {
      method: incoming.method,
      headers,
      ...(hasBody ? { body: Readable.toWeb(incoming), duplex: "half" } : {}),
    });
    const response = await application.fetch(request, env);
    const resultHeaders = Object.fromEntries(response.headers);
    const cookies = response.headers.getSetCookie();
    if (cookies.length) resultHeaders["set-cookie"] = cookies;
    outgoing.writeHead(response.status, resultHeaders);
    if (response.body) Readable.fromWeb(response.body).pipe(outgoing);
    else outgoing.end();
  } catch {
    if (!outgoing.headersSent) outgoing.writeHead(500);
    outgoing.end("Could not complete this request.");
  }
});
server.on("error", async (error) => {
  console.error(
    `Could not start the local website (${error.code || "error"}).`,
  );
  await pool.end();
  process.exitCode = 1;
});
server.listen(port, "127.0.0.1", () => {
  console.log(`Beauty Academy: http://localhost:${port}/#/`);
  console.log(
    `PostgreSQL: ${database.host}:${database.port}/${database.database}`,
  );
});
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, () => server.close(() => pool.end()));
}
