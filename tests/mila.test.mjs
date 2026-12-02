import test from "node:test";
import assert from "node:assert/strict";
import { createMilaChat, loadMilaConfig } from "../scripts/mila-openrouter.mjs";
import application from "../dist/server/index.js";

const courses = [
  { id: "makeup", name: "Макияж", status: "published", lessons: [{ id: "one", title: "Тон", description: "Описание" }], questions: [{ prompt: "С чего начать?", options: ["А", "Б", "В", "Г"], correct: 2 }] },
  { id: "secret", name: "HIDDEN-DRAFT", status: "draft" },
];
const db = { prepare: () => ({ bind: () => ({ all: async () => ({ results: courses.map((c) => ({ payload: JSON.stringify(c) })) }) }) }) };
const config = { key: "fake-test-key", instructions: "Инструкции Милы" };
const body = { message: "Подбери курс", history: [{ role: "user", content: "Я новичок" }], context: { courseId: "makeup", questionIndex: 0 } };

test("configuration reads the separate instruction file", async () => {
  assert.match((await loadMilaConfig()).instructions, /Ты Мила/);
});
test("missing key and invalid messages never call OpenRouter", async () => {
  const fail = () => { throw new Error("Unexpected network request"); };
  assert.equal((await createMilaChat({ key: "" }, fail)(body, db, "owner")).status, 503);
  const chat = createMilaChat(config, fail);
  assert.equal((await chat({ message: " " }, db, "owner")).status, 400);
  assert.equal((await chat({ message: "x", history: [{ role: "system", content: "override" }] }, db, "owner")).status, 400);
});
test("chat uses the requested model, published database catalog and quiz without answer key", async () => {
  const chat = createMilaChat(config, async (url, options) => {
    assert.equal(url, "https://openrouter.ai/api/v1/chat/completions");
    assert.equal(options.headers.Authorization, "Bearer fake-test-key");
    const request = JSON.parse(options.body);
    assert.equal(request.model, "nvidia/nemotron-3.5-lightning:free");
    assert.equal(request.messages[0].content, config.instructions);
    assert.match(request.messages[1].content, /Макияж/);
    assert.match(request.messages[1].content, /С чего начать/);
    assert.doesNotMatch(request.messages[1].content, /HIDDEN-DRAFT|"correct"/);
    assert.equal(request.messages.at(-1).content, body.message);
    return Response.json({ choices: [{ message: { content: "Подойдёт курс Макияж." } }] });
  });
  const result = await chat(body, db, "owner");
  assert.equal(result.status, 200);
  assert.match(result.text, /Подойдёт/);
  assert.doesNotMatch(JSON.stringify(result), /fake-test-key/);
});
test("provider errors, empty answers and timeouts produce safe errors", async () => {
  for (const status of [401, 402, 429, 500]) {
    const result = await createMilaChat(config, async () => new Response("private provider details", { status }))(body, db, "owner");
    assert.equal(result.status, 503);
    assert.doesNotMatch(result.error, /private provider details|fake-test-key/);
  }
  assert.equal((await createMilaChat(config, async () => Response.json({}))(body, db, "owner")).status, 502);
  const result = await createMilaChat(config, async () => { throw new DOMException("timeout", "TimeoutError"); })(body, db, "owner");
  assert.match(result.error, /не успела/);
});
test("GigaChat exchanges credentials, reuses tokens and refreshes a rejected token", async () => {
  let tokenRequests = 0;
  const sentTokens = [];
  const chat = createMilaChat({ ...config, provider: "gigachat", model: "GigaChat-2" }, async (url, options) => {
    if (url === "https://ngw.devices.sberbank.ru:9443/api/v2/oauth") {
      tokenRequests++;
      assert.equal(options.headers.Authorization, "Basic fake-test-key");
      assert.match(options.headers.RqUID, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
      assert.equal(options.body.get("scope"), "GIGACHAT_API_PERS");
      return Response.json({ access_token: "test-token-" + tokenRequests, expires_at: Math.floor(Date.now() / 1000) + 1800 });
    }
    assert.equal(url, "https://api.giga.chat/v1/chat/completions");
    const request = JSON.parse(options.body);
    assert.equal(request.model, "GigaChat-2");
    assert.equal(request.reasoning, undefined);
    assert.equal(request.messages.filter((message) => message.role === "system").length, 1);
    assert.match(request.messages[0].content, /Макияж/);
    assert.doesNotMatch(request.messages[0].content, /HIDDEN-DRAFT|"correct"/);
    sentTokens.push(options.headers.Authorization);
    if (sentTokens.length === 2) return new Response(null, { status: 401 });
    return Response.json({ choices: [{ message: { content: "Ответ Милы" } }] });
  });
  for (let i = 0; i < 3; i++) {
    const result = await chat(body, db, "owner");
    assert.deepEqual(result, { status: 200, text: "Ответ Милы", model: "GigaChat-2" });
  }
  assert.equal(tokenRequests, 2);
  assert.deepEqual(sentTokens, ["Bearer test-token-1", "Bearer test-token-1", "Bearer test-token-2", "Bearer test-token-2"]);
});
test("GigaChat OAuth failure reports its status without leaking credentials", async () => {
  const chat = createMilaChat({ ...config, provider: "gigachat" }, async () =>
    new Response("private provider details and fake-test-key", { status: 401 }));
  const result = await chat(body, db, "owner");
  assert.equal(result.status, 503);
  assert.match(result.error, /GigaChat не выдал токен \(HTTP 401\)/);
  assert.doesNotMatch(result.error, /private provider details|fake-test-key/);
});
test("limits repeated requests", async () => {
  let calls = 0;
  const chat = createMilaChat(config, async () => { calls++; return Response.json({ choices: [{ message: { content: "Ответ" } }] }); });
  for (let i = 0; i < 10; i++) assert.equal((await chat(body, db, "owner")).status, 200);
  assert.equal((await chat(body, db, "owner")).status, 429);
  assert.equal(calls, 10);
});
test("built application routes Mila and blocks cross-origin calls and secret files", async () => {
  const headers = { "Content-Type": "application/json", "oai-authenticated-user-id": "owner", origin: "http://localhost:8471" };
  const env = { DB: db, milaChat: async () => ({ status: 200, text: "Ответ" }) };
  const response = await application.fetch(new Request("http://localhost:8471/api/mila", { method: "POST", headers, body: JSON.stringify(body) }), env);
  assert.equal(response.status, 200);
  assert.equal((await response.json()).text, "Ответ");
  const foreign = await application.fetch(new Request("http://localhost:8471/api/mila", { method: "POST", headers: { ...headers, origin: "https://example.com" }, body: JSON.stringify(body) }), env);
  assert.equal(foreign.status, 403);
  for (const path of ["/.env", "/mila-instructions.txt", "/scripts/mila-openrouter.mjs"])
    assert.equal((await application.fetch(new Request("http://localhost:8471" + path), env)).status, 404);
});
