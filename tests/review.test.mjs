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

test("예정 시각이 막 지난 회차는 남기고, 6시간 넘게 시작하지 않은 회차는 고객 화면에서 뺀다", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "conbrio-review-"));
  const file = join(dir, "late.sqlite");
  const f = await fixture({ CONBRIO_DB: file });
  t.after(async () => {
    await f.close();
    await rm(dir, { recursive: true, force: true, maxRetries: 4 });
  });
  const buyer = f.client(), admin = f.client();
  await buyer.act("login", { role: "customer" });
  await admin.act("login", { role: "admin" });
  const db = new DatabaseSync(file);
  const setStart = (ms) => db.prepare("UPDATE broadcasts SET start=? WHERE id='today'").run(new Date(Date.now() - ms).toISOString());
  setStart(60 * 1000);
  assert((await buyer.state()).broadcasts.some((b) => b.id === "today"));
  setStart(7 * 3600000);
  db.close();
  assert(!(await buyer.state()).broadcasts.some((b) => b.id === "today"));
  assert((await admin.state()).broadcasts.some((b) => b.id === "today"));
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

const line = (product, date = product.date) => ({
  productId: product.id, price: product.price, date, quantity: 1,
});

test("부분 환불한 주문은 남은 상품 입고 후 준비·수령·정산이 가능하다", async (t) => {
  const f = await fixture();
  t.after(f.close);
  const buyer = f.client(), admin = f.client(), owner = f.client();
  await buyer.act("login", { role: "customer" });
  await admin.act("login", { role: "admin" });
  await owner.act("login", { role: "owner" });
  const { products } = await buyer.state();
  const items = ["3", "4"].map((id) => line(products.find((p) => p.id === id)));
  const { orders: [order] } = await buyer.act("checkout", { storeId: "unjeong", key: "partial-refund", items });
  const scope = { storeId: "unjeong" };
  await owner.act("procurePreview", scope, 403);
  const firstPreview = await admin.act("procurePreview", scope);
  await buyer.act("refundRequest", { orderId: order.id, productId: "4", quantity: 1 });
  const refund = (await admin.state()).ops.refunds.find((r) => r.orderId === order.id);
  await admin.act("refund", { id: refund.id });
  await admin.act("procure", { ...scope, close: true, revision: firstPreview.revision }, 409);
  const preview = await admin.act("procurePreview", scope);
  assert(preview.demand.every((row) => row.storeId === "unjeong"));
  assert.deepEqual(preview.demand.filter((row) => row.date === order.date).map((row) => row.name), ["무농약 모둠버섯"]);
  await admin.act("procure", { ...scope, close: true, revision: preview.revision });
  assert.deepEqual((await admin.act("procurePreview", scope)).demand, []);
  const [po] = (await owner.state()).ops.procurements.filter((p) => p.date === order.date);
  await owner.act("prepare", { groupId: order.groupId }, 409);
  await owner.act("receive", { id: po.id, received: 1 });
  await owner.act("prepare", { groupId: order.groupId });
  await owner.act("pickup", { ...scope, code: order.code });
  const current = await buyer.state();
  assert.equal(current.orders.find((o) => o.id === order.id).status, "picked");
  assert.equal((await admin.state()).ops.settlements.find((s) => s.groupId === order.groupId).shareBase, items[0].price);
});

test("픽업일 정정은 재고를 옮기고 다른 배정과 주문을 보호한다", async (t) => {
  const f = await fixture();
  t.after(f.close);
  const owner = f.client(), buyer = f.client();
  await owner.act("login", { role: "owner" });
  await buyer.act("login", { role: "customer" });
  const allocations = async () => (await owner.state()).ops.products.find((p) => p.id === "3").allocations;
  const [first, second] = (await allocations()).sort((a, b) => a.date.localeCompare(b.date));
  const nextDate = (offset) => new Date(Date.parse(first.date) + offset * 86400000).toISOString().slice(0, 10);
  const movedDate = nextDate(3);
  const base = { productId: "3", storeId: "unjeong", originalDate: first.date, originalStock: first.stock, stock: first.stock };
  await owner.act("allocation", { ...base, date: second.date }, 409);
  await owner.act("allocation", { ...base, date: movedDate });
  const moved = await allocations();
  assert(!moved.some((a) => a.date === first.date));
  assert.equal(moved.find((a) => a.date === movedDate).stock, first.stock);
  const product = (await buyer.state()).products.find((p) => p.id === "3");
  await buyer.act("checkout", { storeId: "unjeong", key: "existing-order", items: [line(product, movedDate)] });
  const edit = { ...base, originalDate: movedDate, originalStock: first.stock - 1, date: nextDate(4) };
  await owner.act("allocation", { ...edit, originalStock: first.stock }, 409);
  await owner.act("allocation", edit, 409);
  await owner.act("allocation", { ...edit, addRound: true, stock: 2 });
  const final = await allocations();
  assert.equal(final.find((a) => a.date === movedDate).stock, first.stock - 1);
  assert.equal(final.find((a) => a.date === edit.date).stock, 2);
});

test("재구매는 결제별로 집계하고 재공구 신청은 접수한 점포에 남는다", async (t) => {
  const f = await fixture();
  t.after(f.close);
  const buyer = f.client(), admin = f.client(), owner = f.client();
  await buyer.act("login", { role: "customer" });
  await admin.act("login", { role: "admin" });
  await owner.act("login", { role: "owner" });
  const state = await buyer.state();
  const p = state.products.find((p) => p.id === "3");
  const repeatCounts = async () => {
    const { stats, analytics, members } = (await admin.state()).ops;
    const source = members.find((m) => m.id === state.user.id).source;
    return [stats.repeatBuyers, analytics.bySource.find((r) => r.source === source).repeatBuyers];
  };
  const before = await repeatCounts();
  const checkout = (key, items) => buyer.act("checkout", { storeId: "unjeong", key, items });
  const items = p.dates.map((date) => line(p, date));
  assert.equal((await checkout("two-dates", items)).orders.length, 2);
  await checkout("two-dates", items);
  assert.deepEqual(await repeatCounts(), before);
  await checkout("another-payment", [items[0]]);
  assert.deepEqual(await repeatCounts(), before.map((n) => n + 1));
  await buyer.act("restock", { productId: p.id, storeId: "unjeong" });
  await buyer.state("garam");
  await buyer.act("choosePickup", { storeId: "garam" });
  // 테스트 클라이언트에서 점포 쿠키가 로그인 쿠키를 대체하므로 다시 로그인한다.
  await buyer.act("login", { role: "customer" });
  const garam = await buyer.state("garam");
  assert.equal(garam.user.favoriteStore, "garam");
  assert.deepEqual(garam.requests.map((r) => r.storeId), ["unjeong"]);
  await buyer.act("restock", { productId: p.id, storeId: "garam" });
  await buyer.act("restock", { productId: p.id, storeId: "garam" });
  assert.deepEqual((await admin.state()).ops.requests.filter((r) => r.productId === p.id).map((r) => [r.storeId, r.n]).sort(), [["garam", 1], ["unjeong", 1]]);
  assert.deepEqual((await owner.state()).ops.requests.filter((r) => r.productId === p.id).map((r) => [r.storeId, r.n]), [["unjeong", 1]]);
});

test("기존 재공구 신청은 현재 지점을 한 번 기록하고 서버 재시작 후에도 유지한다", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "conbrio-legacy-restocks-"));
  const file = join(dir, "review.sqlite");
  let f;
  t.after(async () => {
    await f?.close();
    await rm(dir, { recursive: true, force: true, maxRetries: 4 });
  });
  f = await fixture({ CONBRIO_DB: file });
  const customer = f.client();
  await customer.act("login", { role: "customer" });
  const { user } = await customer.state();
  await f.close();
  f = undefined;
  const db = new DatabaseSync(file);
  try {
    db.exec("DROP TABLE restocks; CREATE TABLE restocks (userId TEXT,productId TEXT,PRIMARY KEY(userId,productId));");
    db.prepare("INSERT INTO restocks VALUES(?,?)").run(user.id, "3");
    db.prepare("UPDATE users SET favoriteStore='unjeong' WHERE id=?").run(user.id);
  } finally {
    db.close();
  }
  f = await fixture({ CONBRIO_DB: file });
  const migrated = f.client();
  await migrated.act("login", { role: "customer" });
  assert.equal((await migrated.state()).requests[0].storeId, "unjeong");
  await migrated.state("garam");
  await migrated.act("choosePickup", { storeId: "garam" });
  await f.close();
  f = undefined;
  f = await fixture({ CONBRIO_DB: file });
  const restarted = f.client();
  await restarted.act("login", { role: "customer" });
  assert.equal((await restarted.state("garam")).requests[0].storeId, "unjeong");
});

test("방송일을 그대로 둔 편성 수정은 하루 한 방송 검사에 막히지 않고, 주문·정산 CSV는 한글로 내려간다", async (t) => {
  const f = await fixture();
  t.after(f.close);
  const admin = f.client();
  await admin.act("login", { role: "admin" });
  const show = (await admin.state()).broadcasts.find((b) => b.id === "today");
  // 시연 데이터는 같은 날 생방송 회차(citrus)가 함께 있다. 날짜를 유지한 상품 수정은 허용한다.
  await admin.act("broadcastEdit", { broadcastId: "today", start: show.start, productIds: ["1", "3"] });
  assert.deepEqual((await admin.state()).broadcasts.find((b) => b.id === "today").productIds, ["1", "3"]);
  const orders = await (await admin.get("/api/orders.csv")).text();
  assert.match(orders, /"운정 산내점"/);
  assert.match(orders, /"결제 완료"/);
  assert.doesNotMatch(orders, /T\d\d:\d\d:\d\dZ/);
  const settlements = await (await admin.get("/api/settlements.csv")).text();
  assert.match(settlements.split("\r\n")[0], /"정산 ID".*"상태","점포명"/);
  assert.match(settlements, /"지급 완료"/);
});

test("라이브 특가 주문을 환불하면 회차 판매 한도도 돌아온다", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "conbrio-review-"));
  const file = join(dir, "quota.sqlite");
  const f = await fixture({ CONBRIO_DB: file });
  t.after(async () => {
    await f.close();
    await rm(dir, { recursive: true, force: true, maxRetries: 4 });
  });
  const buyer = f.client(), admin = f.client();
  await buyer.act("login", { role: "customer" });
  await admin.act("login", { role: "admin" });
  const db = new DatabaseSync(file);
  db.prepare("INSERT INTO offers(broadcastId,productId,price,cap,sold) VALUES('citrus','2',9000,2,0) ON CONFLICT(broadcastId,productId) DO UPDATE SET price=9000,cap=2,sold=0").run();
  const sold = () => db.prepare("SELECT sold FROM offers WHERE broadcastId='citrus' AND productId='2'").get().sold;
  const deal = (await buyer.state()).products.find((p) => p.id === "2");
  assert.equal(deal.priceType, "live");
  const { orders: [order] } = await buyer.act("checkout", { storeId: "unjeong", key: "quota", items: [{ ...line(deal), quantity: 2 }] });
  assert.equal(sold(), 2);
  assert.notEqual((await buyer.state()).products.find((p) => p.id === "2").priceType, "live");
  await buyer.act("refundRequest", { orderId: order.id, productId: "2", quantity: 1 });
  const refund = (await admin.state()).ops.refunds.find((r) => r.orderId === order.id);
  await admin.act("refund", { id: refund.id });
  assert.equal(sold(), 1);
  db.close();
  assert.equal((await buyer.state()).products.find((p) => p.id === "2").priceType, "live");
});

test("본사가 숨긴 채팅 번호를 시청 중인 화면에 알려준다", async (t) => {
  const f = await fixture();
  t.after(f.close);
  const buyer = f.client(), admin = f.client();
  await buyer.act("login", { role: "customer" });
  await admin.act("login", { role: "admin" });
  const { id } = await admin.act("chat", { broadcastId: "citrus", body: "숨길 안내" });
  const poll = async (after) => (await buyer.get("/api/chat?broadcast=citrus&after=" + after)).json();
  assert.deepEqual((await poll(id)).removed, []);
  await admin.act("chatModerate", { id, op: "hide" });
  assert.deepEqual((await poll(id)).removed, [id]);
  assert.deepEqual((await poll(0)).removed, []);
});

test("유정란은 정육·계란으로 분류하고, 문구의 $ 기호는 첫 화면에 그대로 나온다", async (t) => {
  const f = await fixture();
  t.after(f.close);
  const buyer = f.client(), admin = f.client();
  await buyer.act("login", { role: "customer" });
  await admin.act("login", { role: "admin" });
  assert.equal((await buyer.state()).products.find((p) => p.name.includes("유정란")).kind, "정육·계란");
  await admin.act("siteAppearance", { scope: "entrance", slogan: "$' 장보기 $$" });
  const html = await (await fetch(f.base + "/")).text();
  assert(html.includes("$&#39; 장보기 $$"));
});
