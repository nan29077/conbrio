import test from "node:test";
import assert from "node:assert/strict";
import { fixture } from "./fixture.mjs";

test("휴대폰 둘러보기와 PC 연결 QR을 통한 테스트 로그인", async (t) => {
  const f = await fixture({ CONBRIO_MOBILE_HOST: "127.0.0.2" });
  t.after(f.close);
  const mobile = f.base.replace("127.0.0.1", "127.0.0.2");
  assert.equal((await fetch(mobile + "/")).status, 200);
  const login = (cookie = "") =>
    fetch(mobile + "/api/action", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: mobile,
        Cookie: cookie,
      },
      body: JSON.stringify({ action: "login", role: "customer" }),
    });
  assert.equal((await login()).status, 403);
  assert.equal((await fetch(mobile + "/mobile-preview")).status, 403);
  const pairing = await (await fetch(f.base + "/mobile-preview")).text();
  const link = pairing.match(/href="([^"]+\/mobile-pair\?key=[^"]+)"/)?.[1];
  assert.ok(link);
  const accepted = await fetch(link, { redirect: "manual" });
  assert.equal(accepted.status, 303);
  const cookie = accepted.headers.get("set-cookie").split(";")[0];
  assert.equal((await login(cookie)).status, 200);
});

test("초대·가격·발주·입고·묶음 수령·정산 및 서버 권한", async (t) => {
  const f = await fixture();
  t.after(f.close);
  const c = f.client(),
    a = f.client(),
    s = f.client();
  const first = await c.state();
  assert.equal(first.user, null);
  assert.equal(first.stores.length, 2);
  assert.equal(first.products[0].member, undefined);
  assert.equal(first.ops, null);
  await c.act("login", { role: "customer" });
  await a.act("login", { role: "admin" });
  await s.act("login", { role: "owner" });
  const ordinary = await c.state();
  assert.equal(ordinary.products[0].price, ordinary.products[0].regular);
  const avatar = ordinary.user.avatar;
  await c.act("demoSocial", { provider: "kakao" });
  assert.match((await c.state()).user.profileImage, /avatar-12/);
  await c.act("profile", { avatar: 7 });
  await c.act("demoSocial", { provider: "naver" });
  await c.act("logout");
  await c.act("login", { role: "customer" });
  assert.equal((await c.state()).user.avatar, 7);
  assert(avatar >= 1 && avatar <= 30);
  await c.act("invite", { code: "incorrect" }, 400);
  await c.act("invite", { code: "UNJEONG" });
  await s.act("broadcastState", { broadcastId: "today", state: "live" }, 403);
  await s.act(
    "allocation",
    {
      storeId: "garam",
      productId: "1",
      date: first.products[0].date,
      stock: 3,
    },
    403,
  );
  await s.act("pickup", { code: "00000000", storeId: "garam" }, 404);
  assert((await s.state()).ops.orders.every((o) => o.storeId === "unjeong"));
  await a.act("broadcastState", { broadcastId: "today", state: "live" });
  const live = (await c.state()).products[0];
  assert.equal(live.priceType, "live");
  const cart = (product, quantity = 1, date = product.date) => ({
    storeId: "unjeong",
    items: [{ productId: product.id, date, quantity, price: product.price }],
  });
  await a.act("broadcastState", { broadcastId: "today", state: "ended" });
  await c.act("checkout", { ...cart(live), key: "stale" }, 409);
  await a.act("broadcastState", { broadcastId: "today", state: "vod" });
  assert((await c.state()).products[0].price > live.price);
  const date = live.date,
    deadline = live.deadline;
  const newProduct = await a.act("product", {
    name: "검증 공구",
    unit: "1팩",
    supplier: "검증 농장",
    regular: 6000,
    member: 5000,
    live: 4500,
    category: "daily",
    stock: 4,
    date,
    deadline,
    storeIds: ["unjeong"],
  });
  const product = (await c.state()).products.find(
    (p) => p.id === newProduct.id,
  );
  const quote = await c.act("quote", {
    ...cart(product, 2),
    coupon: "PICK500",
  });
  assert.equal(quote.total, 9500);
  const payload = { ...cart(product, 2), coupon: "PICK500", key: "order-one" };
  const [paid, duplicate] = await Promise.all([
    c.act("checkout", payload),
    c.act("checkout", payload),
  ]);
  assert.deepEqual(paid, duplicate);
  const extra = await c.act("checkout", {
    ...cart(product, 1),
    key: "order-two",
  });
  assert.equal(extra.orders[0].code, paid.orders[0].code);
  await c.act("checkout", { ...cart(product, 2), key: "overflow" }, 409);
  const separate = (await c.state()).products.find((p) => p.id === "3");
  const secondDay = await c.act("checkout", {
    ...cart(separate, 1, separate.dates[1]),
    key: "other-date",
  });
  assert.notEqual(secondDay.orders[0].code, extra.orders[0].code);
  const groupId = paid.orders[0].groupId;
  assert.equal(
    (await c.get("/api/qr?code=" + paid.orders[0].code)).status,
    200,
  );
  assert.equal(
    (await a.get("/api/qr?code=" + paid.orders[0].code)).status,
    403,
  );
  await s.act("prepare", { groupId }, 409);
  await a.act("procure", { storeId: "unjeong", close: true });
  const po = (await s.state()).ops.procurements.find(
    (x) => x.productId === product.id,
  );
  assert.equal(po.ordered, 3);
  await s.act("receive", { id: po.id, received: 2, damaged: 0, missing: 1 });
  await s.act("prepare", { groupId }, 409);
  await s.act("receive", { id: po.id, received: 3, damaged: 0, missing: 0 });
  await s.act("prepare", { groupId });
  await s.act("prepare", { groupId });
  const customerOrders = (await c.state()).orders.filter(
    (o) => o.groupId === groupId,
  );
  assert.equal(customerOrders.length, 2);
  assert(customerOrders.every((o) => o.status === "ready"));
  await s.act("pickup", { code: paid.orders[0].code, storeId: "unjeong" });
  await s.act("pickup", { code: paid.orders[0].code, storeId: "unjeong" }, 409);
  const settlement = (await a.state()).ops.settlements.find(
    (x) => x.groupId === groupId,
  );
  assert.equal(settlement.handling, 500);
  assert.equal(settlement.extra, 100);
  await a.act("settle", { id: settlement.id, status: "approved" });
  await a.act("settle", { id: settlement.id, status: "paid" });
  await c.act("refundRequest", {
    orderId: paid.orders[0].id,
    productId: product.id,
    quantity: 1,
  });
  const refund = (await a.state()).ops.refunds.find(
    (r) => r.orderId === paid.orders[0].id,
  );
  const receipt = await a.act("refund", { id: refund.id });
  assert.equal(receipt.amount, 4750);
  assert.match(await (await s.get("/api/settlements.csv")).text(), /unjeong/);
  assert(
    !(await (await s.get("/api/settlements.csv")).text()).includes("garam"),
  );
});

test("회차·점포 수신 권한, 중복 방지, 실패 및 재시도", async (t) => {
  const f = await fixture();
  t.after(f.close);
  const a = f.client(),
    owner = f.client();
  await a.act("login", { role: "admin" });
  await owner.act("login", { role: "owner" });
  const base = {
    channel: "kakao",
    purpose: "live",
    body: "콘브리오 방송 시작 시연",
    key: "first",
    broadcastId: "citrus",
  };
  const preview = await a.act("messagePreview", base);
  assert(preview.eligible > 0);
  assert(preview.selected > preview.eligible);
  await owner.act("message", base, 403);
  const delivery = await a.act("message", { ...base, simulateFailure: true });
  assert.equal(delivery.sent, 1);
  assert.equal((await a.act("message", { ...base, key: "again" })).sent, 0);
  const failed = (await a.state()).ops.messages.find(
    (m) => m.status === "failed",
  );
  await a.act("retry", { id: failed.id });
  assert(
    (await a.state()).ops.messages.some(
      (m) => m.id === failed.id && m.status === "simulated" && m.attempts === 2,
    ),
  );
  await a.act("broadcastState", { broadcastId: "citrus", state: "ended" });
  await a.act("message", base, 409);
  await owner.act(
    "message",
    {
      userIds: ["demo-garam"],
      purpose: "promo",
      channel: "kakao",
      key: "foreign",
      body: "오늘의 공구",
    },
    403,
  );
});

test("운영 환경 격리 및 공개 공유 메타데이터", async (t) => {
  const f = await fixture({
    NODE_ENV: "production",
    PUBLIC_BASE_URL: "https://conbrio.example",
  });
  t.after(f.close);
  const c = f.client();
  const state = await c.state();
  assert.equal(state.demo, false);
  assert.equal(state.stores.length, 0);
  await c.act("login", { role: "admin" }, 403);
  await c.act("signup", { name: "테스트" }, 403);
  const html = await (await c.get("/")).text();
  assert(html.includes("https://conbrio.example/media/share.jpg"));
  assert(html.includes("og:image:width"));
  assert.equal((await c.get("/media/favicon.ico")).status, 200);
});

test("옵션 가격 근거·회차 한도·쿠폰 변경·공급사 정산", async (t) => {
  const f = await fixture();
  t.after(f.close);
  const c = f.client(),
    a = f.client(),
    owner = f.client();
  await a.act("login", { role: "admin" });
  await owner.act("login", { role: "owner" });
  await c.act("signup", {
    name: "가격 검증",
    username: "market.test",
    password: "local-pass-1234",
    code: "UNJEONG",
  });
  const identity = (await c.state()).user;
  await c.act("logout");
  await c.act("signin", {
    username: "market.test",
    password: "local-pass-1234",
  });
  assert.equal((await c.state()).user.id, identity.id);
  const base = (await a.state()).products[0];
  const settings = {
    name: "옵션 검증",
    unit: "1팩",
    family: "딸기",
    optionName: "소포장",
    unitCost: 1200,
    supplier: "시연 농장",
    regular: 8000,
    member: 6000,
    live: 4000,
    category: "daily",
    stock: 6,
    date: base.date,
    deadline: base.deadline,
    storeIds: ["unjeong"],
    comparison: {
      source: "네이버",
      url: "https://shopping.naver.com/",
      price: 9000,
      shipping: 0,
      unit: "1팩",
      conditions: "시연용 동일 구성",
      verified: true,
      checkedAt: new Date().toISOString(),
    },
  };
  const future = new Date(Date.now() + 33 * 3600000).toISOString().slice(0, 10);
  const scheduled = await a.act("product", { ...settings, saleStart: future });
  assert.equal(
    (await c.state()).products.find((item) => item.id === scheduled.id).stock,
    0,
  );
  await c.act(
    "checkout",
    {
      storeId: "unjeong",
      items: [
        { productId: scheduled.id, date: base.date, price: 6000, quantity: 1 },
      ],
      key: "early-checkout",
    },
    409,
  );
  const p = await a.act("product", settings);
  const request = {
    storeId: "unjeong",
    items: [{ productId: p.id, date: base.date, price: 6000, quantity: 1 }],
  };
  const show = await a.act("broadcast", {
    title: "옵션 특가",
    start: base.deadline,
    storeIds: ["unjeong"],
    productIds: [p.id],
    offers: [{ productId: p.id, price: 3500, limit: 1 }],
  });
  assert.equal(
    (await c.state()).broadcasts.find((b) => b.id === show.id).offers,
    undefined,
  );
  await a.act("broadcastState", { broadcastId: show.id, state: "live" });
  const quoted = (await c.state()).products.find((x) => x.id === p.id);
  assert.equal(quoted.price, 3500);
  assert.equal(quoted.comparison.verified, true);
  await c.act("checkout", {
    ...request,
    items: [{ ...request.items[0], price: 3500 }],
    key: "live-limit",
  });
  assert.equal(
    (await c.state()).products.find((x) => x.id === p.id).price,
    6000,
  );
  await a.act("coupon", {
    code: "SALE",
    kind: "discount",
    amount: 300,
    enabled: true,
  });
  const q = await c.act("quote", { ...request, coupon: "SALE" });
  assert.equal(q.total, 5700);
  await a.act("coupon", {
    code: "SALE",
    kind: "discount",
    amount: 100,
    enabled: true,
  });
  await c.act(
    "checkout",
    {
      ...request,
      coupon: "SALE",
      key: "changed-coupon",
      expectedTotal: q.total,
    },
    409,
  );
  await a.act("product", {
    ...settings,
    id: p.id,
    keepAllocations: true,
    stock: 999,
    comparison: { ...settings.comparison, unit: "2팩" },
  });
  const updated = (await c.state()).products.find((x) => x.id === p.id);
  assert.equal(updated.stock, 5);
  assert.equal(updated.comparison, null);
  await a.act("procure", { storeId: "unjeong", close: true });
  const po = (await owner.state()).ops.procurements.find(
    (o) => o.productId === p.id,
  );
  await owner.act("receive", { id: po.id, received: 1 });
  const payment = (await a.state()).ops.supplierSettlements.find(
    (s) => s.procurementId === po.id,
  );
  assert.equal(payment.total, 1200);
  await a.act("settleSupplier", { id: payment.id, status: "approved" });
  assert.equal(
    (await owner.get("/api/settlements.csv?kind=supplier")).status,
    403,
  );
  assert.match(
    await (await a.get("/api/settlements.csv?kind=supplier")).text(),
    /시연 농장/,
  );
});
