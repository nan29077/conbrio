import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:net";
import { once } from "node:events";
import assert from "node:assert/strict";

export async function fixture(overrides = {}) {
  const probe = createServer();
  probe.listen(0, "127.0.0.1");
  await once(probe, "listening");
  const port = probe.address().port;
  await new Promise((r) => probe.close(r));
  const temp = await mkdtemp(join(tmpdir(), "conbrio-test-"));
  const base = "http://127.0.0.1:" + port;
  const child = spawn(process.execPath, ["src/server.ts"], {
    env: {
      ...process.env,
      PORT: String(port),
      HOST: "127.0.0.1",
      PUBLIC_BASE_URL: base,
      NODE_ENV: "test",
      DEMO_MODE: "1",
      CONBRIO_DB: join(temp, "verify.sqlite"),
      ...overrides,
    },
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });
  let output = "";
  child.stdout.on("data", (x) => (output += x));
  child.stderr.on("data", (x) => (output += x));
  async function close() {
    if (child.exitCode === null && !child.signalCode) {
      const stop = once(child, "exit");
      child.kill();
      await stop;
    }
    await rm(temp, { recursive: true, force: true, maxRetries: 4 });
  }
  try {
    for (let i = 0; i < 90; i++) {
      if (child.exitCode !== null) throw Error(output);
      const ok = await fetch(base + "/health")
        .then((r) => r.ok)
        .catch(() => false);
      if (ok) return { base, close, client: () => client(base) };
      await new Promise((r) => setTimeout(r, 100));
    }
    throw Error("시연 서버 응답 시간 초과 " + output);
  } catch (e) {
    await close();
    throw e;
  }
}
function client(base) {
  let cookie = "";
  async function act(action, body = {}, expected = 200) {
    const r = await fetch(base + "/api/action", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie },
      body: JSON.stringify({ action, ...body }),
    });
    if (r.headers.get("set-cookie"))
      cookie = r.headers.get("set-cookie").split(";")[0];
    const result = await r.json();
    assert.equal(r.status, expected, action + " " + JSON.stringify(result));
    return result;
  }
  return {
    act,
    state: async (store = "unjeong") =>
      (
        await fetch(base + "/api/state?store=" + store, { headers: { cookie } })
      ).json(),
    get: (path) => fetch(base + path, { headers: { cookie } }),
  };
}
