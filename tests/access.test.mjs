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

test("라이브: 로그인 회원은 일반 로그인·회원가입·간편로그인 모두 라이브 특가와 영상, 비로그인은 잠금", async (t) => {
  const f = await fixture();
  t.after(f.close);
  const c = browser(f.base);
  await c.visit("/?store=unjeong&source=storeqr");
  let s = await c.state();
  const live = s.broadcasts.find((b) => b.state === "live");
  assert.ok(live, "생방송 회차");
  // 비로그인: 영상 주소 없음, 정상가
  assert.equal(live.watch, false);
  assert.equal("video" in live || "playbackUrl" in live || "vodUrl" in live, false);
  const pid = live.productIds[0];
  assert.equal(s.products.find((p) => p.id === pid).priceType, "regular");
  // 아이디로 로그인한 일반 회원도 라이브 특가와 영상을 모두 받는다
  await c.act("login", { role: "customer" });
  s = await c.state();
  assert.equal(s.products.find((p) => p.id === pid).priceType, "live");
  // 회원가입한 회원도 영상이 열린다
  const joined = browser(f.base);
  await joined.visit("/?store=unjeong&source=storeqr");
  await joined.act("signup", { username: "livejoin", password: "password123", name: "라이브 이웃", storeId: "unjeong" });
  const js = await joined.state();
  assert.equal(js.broadcasts.find((b) => b.id === live.id).watch, true);
  const opened = s.broadcasts.find((b) => b.id === live.id);
  assert.equal(opened.watch, true);
  assert.ok(opened.video || opened.playbackUrl);
  // 처음 온 고객도 간편로그인으로 바로 가입·시청
  const fresh = browser(f.base);
  await fresh.visit("/?store=unjeong&source=storeqr");
  await fresh.act("socialDemo", { provider: "naver" });
  const fs = await fresh.state();
  assert.equal(fs.user.role, "customer");
  assert.equal(fs.storeId, "unjeong");
  assert.equal(fs.broadcasts.find((b) => b.id === live.id).watch, true);
});

test("쿠폰·추천 링크 간편로그인: 이용 동의 → 프로필(배송지 기본값) → 링크 가맹점 바로 소속", async (t) => {
  const f = await fixture();
  t.after(f.close);
  const c = browser(f.base);
  await c.visit("/?store=garam&source=referral&invite=GARAM-VIP");
  await c.act("socialDemo", { provider: "kakao" });
  let s = await c.state();
  assert.equal(s.user.needsConsent, true);
  assert.equal(s.user.needsProfile, true);
  assert.equal(s.user.provider, "kakao");
  assert.match(s.user.socialAddress, /카카오/);
  assert.equal(s.user.phone, "01055501234");
  assert.deepEqual(s.entryStores, ["garam"]);
  // 필수 약관 없이 시작할 수 없다.
  await c.act("buyerConsent", { terms: true, privacy: false, marketing: false }, 400);
  await c.act("buyerConsent", { terms: true, privacy: true, marketing: true });
  s = await c.state();
  assert.equal(s.user.needsConsent, false);
  // 프로필 저장 전에는 가맹점 소속을 확정할 수 없다.
  await c.act("choosePickup", { storeId: "garam" }, 400);
  await c.act("buyerSetup", { name: "가람마을 1234", phone: "010-2222-3333", address: s.user.socialAddress, addressDetail: "101동 1001호", recommender: "산내 이웃" });
  s = await c.state();
  assert.equal(s.user.needsProfile, false);
  assert.equal(s.user.name, "가람마을 1234");
  assert.match(s.user.address, /101동 1001호$/);
  await c.act("choosePickup", { storeId: "garam" });
  s = await c.state();
  assert.equal(s.user.needsPickup, false);
  assert.equal(s.user.favoriteStore, "garam");
});

test("프로필 설정은 '다음에'로 미룰 수 있다", async (t) => {
  const f = await fixture();
  t.after(f.close);
  const c = browser(f.base);
  await c.visit("/?store=unjeong&source=referral&invite=SANNAE-VIP");
  await c.act("socialDemo", { provider: "naver" });
  await c.act("buyerConsent", { terms: true, privacy: true, marketing: false });
  await c.act("buyerLater");
  const s = await c.state();
  assert.equal(s.user.needsProfile, false);
  assert.match(s.user.socialAddress, /네이버/);
  await c.act("choosePickup", { storeId: "unjeong" });
});

test("구매 회원은 들어오지 않은 점포를 단골로 지정할 수 없고, 깨진 쿠키·주소·출처는 500 없이 거절한다", async (t) => {
  const f = await fixture();
  t.after(f.close);
  const c = browser(f.base);
  await c.visit("/?store=unjeong");
  await c.act("signup", { username: "favcheck", password: "password123", name: "단골확인" });
  await c.act("favorite", { storeId: "garam" }, 403);
  await c.act("favorite", { storeId: "unjeong" });
  assert.equal((await c.state()).user.favoriteStore, "unjeong");
  const badCookie = await fetch(f.base + "/api/state", { headers: { cookie: "x=%E0%A4%A" } });
  assert.equal(badCookie.status, 200);
  const badPath = await fetch(f.base + "/%E0%A4%A");
  assert.equal(badPath.status, 404);
  const badOrigin = await fetch(f.base + "/api/action", {
    method: "POST",
    headers: { origin: "null", "Content-Type": "application/json" },
    body: JSON.stringify({ action: "lead" }),
  });
  assert.equal(badOrigin.status, 403);
});
