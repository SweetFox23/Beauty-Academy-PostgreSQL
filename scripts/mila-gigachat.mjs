import { randomUUID } from "node:crypto";

const TOKEN_URL = "https://ngw.devices.sberbank.ru:9443/api/v2/oauth";
const CHAT_URL = "https://api.giga.chat/v1/chat/completions";

export function createGigaChatRequest({ key, scope = "GIGACHAT_API_PERS" }, fetcher) {
  let token;
  let renewing;

  async function getToken(signal) {
    if (token && token.expiresAt > Date.now() + 30_000) return token.value;
    if (!renewing) {
      renewing = (async () => {
        const response = await fetcher(TOKEN_URL, {
          method: "POST",
          headers: {
            Authorization: "Basic " + key,
            "Content-Type": "application/x-www-form-urlencoded",
            Accept: "application/json",
            RqUID: randomUUID(),
          },
          body: new URLSearchParams({ scope }),
          redirect: "error",
          signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]),
        });
        if (!response.ok) {
          await response.body?.cancel();
          throw Object.assign(new Error("GigaChat OAuth request failed"), { oauthStatus: response.status });
        }
        const { access_token: value, expires_at } = await response.json();
        let expiresAt = Number(expires_at);
        if (expiresAt > 0 && expiresAt < 1e12) expiresAt *= 1000;
        if (typeof value !== "string" || !value.trim() || !Number.isFinite(expiresAt) || expiresAt <= Date.now()) {
          throw new Error("GigaChat returned an invalid OAuth token");
        }
        token = { value, expiresAt };
        return value;
      })().finally(() => { renewing = undefined; });
    }
    return renewing;
  }

  function send(payload, value, signal) {
    return fetcher(CHAT_URL, {
      method: "POST",
      headers: { Authorization: "Bearer " + value, "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      redirect: "error",
      signal,
    });
  }

  return async (payload, signal) => {
    const value = await getToken(signal);
    const response = await send(payload, value, signal);
    if (response.status !== 401) return response;
    await response.body?.cancel();
    if (token?.value === value) token = undefined;
    return send(payload, await getToken(signal), signal);
  };
}
