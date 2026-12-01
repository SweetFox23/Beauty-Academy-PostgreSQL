import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const root = new URL("../", import.meta.url);
const types = {
  html: "text/html; charset=utf-8",
  js: "text/javascript; charset=utf-8",
  css: "text/css; charset=utf-8",
  webp: "image/webp",
  png: "image/png",
};
const files = Object.create(null);
for (const folder of ["", "assets/"]) {
  for (const entry of await readdir(new URL("dist/" + folder, root), {
    withFileTypes: true,
  })) {
    if (!entry.isFile()) continue;
    const type = types[entry.name.split(".").pop()];
    if (!type) continue;
    const bytes = await readFile(new URL("dist/" + folder + entry.name, root));
    files["/" + folder + entry.name] = [type, bytes.toString("base64")];
  }
}
files["/"] = files["/index.html"];
const model = await readFile(new URL("dist/course-model.js", root), "utf8");
const worker = await Promise.all(
  ["auth.js", "learning.js", "index.js"].map((name) =>
    readFile(new URL("worker/" + name, root), "utf8"),
  ),
);
const bundle = await build({
  stdin: {
    contents: `const SITE_FILES = ${JSON.stringify(files)};\n${model}\n${worker.join("\n")}`,
    resolveDir: fileURLToPath(root),
    sourcefile: "beauty-academy-worker.js",
  },
  platform: "browser",
  format: "esm",
  target: "es2022",
  bundle: true,
  legalComments: "inline",
  write: false,
});
await mkdir(new URL("dist/server/", root), { recursive: true });
await writeFile(
  new URL("dist/server/index.js", root),
  bundle.outputFiles[0].text,
);
