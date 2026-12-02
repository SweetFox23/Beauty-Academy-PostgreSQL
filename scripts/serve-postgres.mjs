import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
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
const publicAddress = process.env.BEAUTY_PUBLIC_ORIGIN;
const publicOrigin = publicAddress ? new URL(publicAddress) : null;
if (publicOrigin && (publicOrigin.origin !== publicAddress ||
  !["http:", "https:"].includes(publicOrigin.protocol)))
  throw new Error("BEAUTY_PUBLIC_ORIGIN must be an HTTP(S) origin without a trailing slash.");
const allowPrivateHttp = process.env.BEAUTY_ALLOW_PRIVATE_HTTP_AUTH === "1";
if (allowPrivateHttp && (publicOrigin?.protocol !== "http:" ||
  !/^(?:10\.\d+|192\.168|172\.(?:1[6-9]|2\d|3[01]))\.\d+\.\d+$/.test(publicOrigin.hostname)))
  throw new Error("BEAUTY_ALLOW_PRIVATE_HTTP_AUTH requires a private IPv4 BEAUTY_PUBLIC_ORIGIN.");

const credentialsDirectory = process.env.CREDENTIALS_DIRECTORY;
const password = process.env.PGPASSWORD ||
  (credentialsDirectory && (await readFile(join(credentialsDirectory, "pg-password"), "utf8")).replace(/\r?\n$/, "")) ||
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
const env = { DB: postgresAdapter(pool), authoritativeCatalog: true, multipleAccounts: true,
  milaChat: createMilaChat(await loadMilaConfig()) };
const localHosts = new Set([`localhost:${port}`, `127.0.0.1:${port}`]);
const publicEnv = {
  ...env,
  readOnly: publicOrigin?.protocol === "http:" && !allowPrivateHttp,
  allowSignup: allowPrivateHttp,
  privateHttpAuth: allowPrivateHttp,
};

const server = createServer(async (incoming, outgoing) => {
  const host = incoming.headers.host;
  const isPublic = publicOrigin !== null && host === publicOrigin.host;
  if (
    (!localHosts.has(host) && !isPublic) ||
    !incoming.url?.startsWith("/") ||
    incoming.url.startsWith("//")
  ) {
    outgoing.writeHead(400).end("Invalid local address.");
    return;
  }
  try {
    const origin = isPublic ? publicOrigin.origin : `http://${host}`;
    const url = new URL(incoming.url, origin);
    if (url.origin !== origin) {
      outgoing.writeHead(400).end("Invalid local address.");
      return;
    }
    const headers = new Headers(incoming.headers);
    // The reverse proxy forwards the public Host. All requests use this site's owner.
    headers.set("oai-authenticated-user-id", postgresOwner);
    if (isPublic && publicEnv.readOnly) headers.delete("cookie");
    const hasBody = !["GET", "HEAD"].includes(incoming.method);
    const request = new Request(url, {
      method: incoming.method,
      headers,
      ...(hasBody ? { body: Readable.toWeb(incoming), duplex: "half" } : {}),
    });
    const response = await application.fetch(request, isPublic ? publicEnv : env);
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
