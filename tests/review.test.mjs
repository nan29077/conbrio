// 2026-12 앱 점검 후속: 지난 예정 회차 숨김, 로그인 시도 제한, 화면 감싸기(iframe) 차단, 요청 오류 문구.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fixture } from "./fixture.mjs";

test("방송일이 지난 예정 회차는 고객 화면에서 빠지고 본사 관리에는 남는다", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "conbrio-review-"));
  const file = join(dir, "review.sqlite");
  const f = await fixture({ CONBRIO_DB: file });
  t.after(async () => {
    await f.close();
    await rm(dir, { recursive: true, force: true, maxRetries: 4 });
  });
  const buyer = f.client(), admin = f.client();
  await buyer.act("login", { role: "customer" });
  await admin.act("login", { role: "admin" });
  assert((await buyer.state()).broadcasts.some((b) => b.id === "today"));
  const db = new DatabaseSync(file);
  const past = new Date(Date.now() - 3 * 86400000).toISOString();
  db.prepare("UPDATE broadcasts SET start=? WHERE id='today'").run(past);
  db.close();
  const seen = await buyer.state();
  assert(!seen.broadcasts.some((b) => b.id === "today"));
  assert.notEqual(seen.showcase?.id, "today");
  const hq = await admin.state();
  assert(hq.broadcasts.some((b) => b.id === "today" && b.state === "scheduled"));
});

test("시연 회차 표지는 회차 상품 사진을 쓴다", async (t) => {
  const f = await fixture();
  t.after(f.close);
  const buyer = f.client();
  await buyer.act("login", { role: "customer" });
  const shows = (await buyer.state()).broadcasts;
  assert.equal(shows.find((b) => b.id === "citrus")?.image, "/media/product-2.webp");
  assert.equal(shows.find((b) => b.id === "today")?.image, "/media/product-1.webp");
});

test("같은 아이디로 연속 5번 틀리면 잠시 로그인을 막는다", async (t) => {
  const f = await fixture();
  t.after(f.close);
  const c = f.client();
  await c.act("signup", { name: "잠금 검증", username: "lock.test", password: "local-pass-1234", code: "UNJEONG" });
  await c.act("logout");
  for (let i = 0; i < 5; i++) await c.act("signin", { username: "lock.test", password: "wrong-pass-0000" }, 401);
  await c.act("signin", { username: "lock.test", password: "local-pass-1234" }, 429);
  // 다른 아이디는 영향을 받지 않는다.
  await c.act("signup", { name: "다른 회원", username: "other.test", password: "local-pass-1234", code: "UNJEONG" });
});

test("다른 사이트의 iframe 감싸기를 막고, 깨진 요청에는 알아볼 수 있는 문구를 돌려준다", async (t) => {
  const f = await fixture();
  t.after(f.close);
  const page = await fetch(f.base + "/");
  assert.equal(page.headers.get("x-frame-options"), "SAMEORIGIN");
  assert.match(page.headers.get("content-security-policy") || "", /frame-ancestors 'self'/);
  const broken = await fetch(f.base + "/api/action", { method: "POST", headers: { "content-type": "application/json" }, body: "{" });
  assert.equal(broken.status, 400);
  assert.match((await broken.json()).error, /요청 내용을 읽지 못했습니다/);
  const shape = await fetch(f.base + "/api/action", { method: "POST", headers: { "content-type": "application/json" }, body: "[]" });
  assert.equal(shape.status, 400);
  assert.match((await shape.json()).error, /입력 형식/);
});
