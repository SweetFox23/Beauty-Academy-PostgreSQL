import { spawn } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";

const folder = new URL("../.academy-local/", import.meta.url);
const loadDpapi =
  "$ErrorActionPreference='Stop'; [void][Reflection.Assembly]::Load('System.Security, Version=4.0.0.0, Culture=neutral, PublicKeyToken=b03f5f7f11d50a3a'); ";

function powershell(command, input) {
  return new Promise((resolve, reject) => {
    const child = spawn(
      "powershell.exe",
        ["-NoProfile", "-NonInteractive", "-Command", loadDpapi + command],
      {
        windowsHide: true,
        stdio: ["pipe", "pipe", "ignore"],
      },
    );
    let value = "";
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (data) => {
      value += data;
    });
    child.once("error", reject);
    child.stdin.on("error", reject);
    child.once("close", (code) =>
      code === 0 && value.trim()
        ? resolve(value.trim())
        : reject(
            new Error(
              "Windows could not protect the generated database password.",
            ),
          ),
    );
    child.stdin.end(input);
  });
}

export async function getGeneratedPassword(connection, keyFolder = folder) {
  if (process.platform !== "win32") return "";
  try {
    const record = JSON.parse(
      await readFile(new URL("postgres-key.json", keyFolder), "utf8"),
    );
    if (
      record.host !== connection.host ||
      record.port !== connection.port ||
      typeof record.cipher !== "string" ||
      !/^[\w+/]+={0,2}$/.test(record.cipher)
    )
      return "";
    return await powershell(
      "$bytes = [Convert]::FromBase64String([Console]::In.ReadToEnd()); $plain = [Security.Cryptography.ProtectedData]::Unprotect($bytes,$null,[Security.Cryptography.DataProtectionScope]::CurrentUser); [Console]::Write([Text.Encoding]::UTF8.GetString($plain))",
      record.cipher,
    );
  } catch {
    return "";
  }
}

export async function rememberGeneratedPassword(
  connection,
  password,
  keyFolder = folder,
) {
  const cipher = await powershell(
    "$plain = [Text.Encoding]::UTF8.GetBytes([Console]::In.ReadToEnd()); $bytes = [Security.Cryptography.ProtectedData]::Protect($plain,$null,[Security.Cryptography.DataProtectionScope]::CurrentUser); [Console]::Write([Convert]::ToBase64String($bytes))",
    password,
  );
  await mkdir(keyFolder, { recursive: true });
  await writeFile(
    new URL("postgres-key.json", keyFolder),
    JSON.stringify({ host: connection.host, port: connection.port, cipher }),
    { mode: 0o600 },
  );
}
