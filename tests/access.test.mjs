import test from "node:test";
import assert from "node:assert/strict";
import { fixture } from "./fixture.mjs";

// 쿠키를 모두 보관하는 간단한 브라우저 흉내(가맹점 링크 방문 → 상태 조회 → 주문).
function browser(base) {
  const jar = new Map();
  const header = () => [...jar].map(([k, v]) => k + "=" + v).join("; ");
  const keep = (r) => {
    for (const c of r.headers.getSetCookie()) {
      const [pair] = c.split(";");
      const i = pair.indexOf("=");
      if (/Max-Age=0/.test(c)) jar.delete(pair.slice(0, i));
      else jar.set(pair.slice(0, i), pair.slice(i + 1));
    }
  };
  return {
    jar,
    async visit(path) {
      const r = await fetch(base + path, { headers: { cookie: header() } });
      keep(r);
      await r.text();
    },
    async state(query = "") {
      const r = await fetch(base + "/api/state" + query, { headers: { cookie: header() } });
      keep(r);
      return r.json();
    },
    async act(action, body = {}, expected = 200) {
      const r = await fetch(base + "/api/action", {
        method: "POST",
        headers: { "Content-Type": "application/json", cookie: header() },
        body: JSON.stringify({ action, ...body }),
      });
      keep(r);
      const result = await r.json();
      assert.equal(r.status, expected, action + " " + JSON.stringify(result));
      return result;
    },
  };
}
const line = (p, quantity = 1) => [{ productId: p.id, quantity, date: p.date, price: p.price }];

test("가맹점 링크 없이 가입하면 상품이 열리지 않고, 지점을 직접 고를 수 없다", async (t) => {
  const f = await fixture();
  t.after(f.close);
  const c = browser(f.base);
  await c.visit("/");
  await c.act("signup", { username: "nolink", password: "password123", name: "링크없음", storeId: "unjeong" });
  let s = await c.state();
  assert.equal(s.gate, true);
  assert.equal(s.products.length, 0);
  assert.deepEqual(s.entryStores, []);
  await c.act("buyerProfile", { name: "링크없음", phone: "01012345678", address: "파주", kakao: false });
  await c.act("choosePickup", { storeId: "garam" }, 403);
  // 점포 초대 코드를 등록하면 그 점포로 들어갈 수 있다.
  await c.act("invite", { code: "SANNAE-VIP" });
  s = await c.state();
  assert.equal(s.gate, false);
  assert.deepEqual(s.entryStores, ["unjeong"]);
  await c.act("choosePickup", { storeId: "garam" }, 403);
  await c.act("choosePickup", { storeId: "unjeong" });
  // 산내점 초대 회원가는 가람점에서는 적용되지 않는다.
  await c.visit("/?store=garam&source=storeqr");
  s = await c.state();
  assert.equal(s.storeId, "garam");
  assert.ok(s.products.every((p) => p.priceType !== "member"));
});

test("비로그인·일반 회원은 정상가, 쿠폰·추천 링크로 들어오면 할인가", async (t) => {
  const f = await fixture();
  t.after(f.close);
  const plain = browser(f.base);
  await plain.visit("/?store=unjeong&source=storeqr");
  const regular = (await plain.state()).products.find((p) => p.id === "1");
  assert.equal(regular.priceType, "regular");
  assert.equal(regular.price, regular.regular);
  assert.equal("member" in regular, false);

  const linked = browser(f.base);
  await linked.visit("/?store=unjeong&source=storeqr&coupon=SANNAE1000");
  assert.equal(linked.jar.get("offer"), "SANNAE1000");
  const member = (await linked.state()).products.find((p) => p.id === "1");
  assert.equal(member.priceType, "member");
  assert.ok(member.price < regular.price);
  // 다른 점포의 링크에서는 산내점 쿠폰이 할인가를 열지 않는다.
  const other = browser(f.base);
  await other.visit("/?store=garam&source=storeqr&coupon=SANNAE1000");
  assert.equal(other.jar.has("offer"), false);

  // 추천 링크로 들어와 가입·결제하면 할인가로 결제되고, 이후에는 초대 회원으로 남는다.
  await linked.act("signup", { username: "linked", password: "password123", name: "링크회원" });
  const s = await linked.state();
  const p = s.products.find((x) => x.id === "1");
  assert.equal(p.priceType, "member");
  await linked.act("checkout", { storeId: "unjeong", items: line(p), key: "linked-1" });
  linked.jar.delete("offer");
  assert.equal((await linked.state()).products.find((x) => x.id === "1").priceType, "regular");
});

test("할인 쿠폰은 회원당 한 번만 사용한다", async (t) => {
  const f = await fixture();
  t.after(f.close);
  const c = browser(f.base);
  await c.visit("/?store=unjeong&source=storeqr");
  await c.act("login", { role: "customer" });
  const s = await c.state();
  const [a, b] = s.products.filter((p) => p.stock > 1);
  await c.act("checkout", { storeId: "unjeong", items: line(a), coupon: "PICK500", key: "coupon-1" });
  await c.act("quote", { storeId: "unjeong", items: line(b), coupon: "PICK500" }, 409);
  await c.act("checkout", { storeId: "unjeong", items: line(b), coupon: "pick500", key: "coupon-2" }, 409);
  // 같은 결제 요청을 다시 보내면 첫 결과를 돌려준다(중복 차감 없음).
  await c.act("checkout", { storeId: "unjeong", items: line(a), coupon: "PICK500", key: "coupon-1" });
  await c.act("checkout", { storeId: "unjeong", items: line(b), key: "coupon-3" });
});

test("방송 전 회차 삭제", async (t) => {
  const f = await fixture();
  t.after(f.close);
  const admin = browser(f.base);
  await admin.act("login", { role: "admin" });
  await admin.act("broadcastDelete", { broadcastId: "citrus" }, 409);
  await admin.act("broadcastDelete", { broadcastId: "today" });
  assert.ok(!(await admin.state()).broadcasts.some((b) => b.id === "today"));
  const owner = browser(f.base);
  await owner.act("login", { role: "owner" });
  await owner.act("broadcastDelete", { broadcastId: "archive" }, 403);
});
