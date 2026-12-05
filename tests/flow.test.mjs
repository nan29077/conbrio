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

test("라이브 채팅·찜·알림함·가맹 상담·전체 취소와 환불 반려", async (t) => {
  const f = await fixture();
  t.after(f.close);
  const guest = f.client(),
    c = f.client(),
    a = f.client(),
    s = f.client();
  // 비회원도 방송 채팅을 읽을 수 있지만 쓰려면 로그인해야 한다.
  const seeded = await (await guest.get("/api/chat?broadcast=citrus")).json();
  assert.ok(seeded.chats.length >= 4);
  assert.equal(seeded.open, true);
  assert.ok(seeded.pinned);
  await guest.act("chat", { broadcastId: "citrus", body: "안녕하세요" }, 401);
  // 비회원 가맹 상담 접수와 입력 검증
  await guest.act("lead", { name: "홍길동", phone: "abc", region: "운정", storeType: "유인점", body: "문의", agree: true }, 400);
  await guest.act("lead", { name: "홍길동", phone: "010-1111-2222", region: "운정", storeType: "유인점", body: "문의", agree: false }, 400);
  const lead = await guest.act("lead", { name: "홍길동", phone: "010-1111-2222", region: "파주 운정", storeType: "유인점", body: "저녁 픽업 문의", agree: true });
  await c.act("login", { role: "customer" });
  await a.act("login", { role: "admin" });
  await s.act("login", { role: "owner" });
  // 채팅 작성과 본사 관리
  const posted = await c.act("chat", { broadcastId: "citrus", body: "산내점으로 받을게요" });
  await c.act("chat", { broadcastId: "citrus", body: "연속 채팅" }, 429);
  await c.act("chat", { broadcastId: "archive", body: "다시보기 채팅" }, 409);
  await c.act("chatModerate", { id: posted.id, op: "hide" }, 403);
  await a.act("chatModerate", { id: posted.id, op: "hide" });
  const after = await (await c.get("/api/chat?broadcast=citrus")).json();
  assert.ok(!after.chats.some((x) => x.id === posted.id));
  const adminView = await (await a.get("/api/chat?broadcast=citrus")).json();
  assert.ok(adminView.chats.find((x) => x.id === posted.id).hidden);
  await a.act("chat", { broadcastId: "citrus", body: "오늘 특가는 9시까지", pin: true });
  assert.equal((await (await c.get("/api/chat?broadcast=citrus")).json()).pinned.body, "오늘 특가는 9시까지");
  // 찜 토글
  assert.deepEqual((await c.act("wish", { productId: "2" })).wished, true);
  assert.deepEqual((await c.state()).wishes, ["2"]);
  assert.equal((await c.act("wish", { productId: "2" })).wished, false);
  // 회차 알림 신청자는 라이브 시작을 알림함으로 받는다.
  await c.act("subscribe", { broadcastId: "today" });
  await a.act("broadcastEdit", { broadcastId: "today", title: "설향 딸기 특집", start: new Date(Date.now() + 7200000).toISOString(), storeIds: ["unjeong"], image: "/media/live.webp" });
  await a.act("broadcastState", { broadcastId: "today", state: "live" });
  await a.act("broadcastEdit", { broadcastId: "today", title: "변경", start: new Date().toISOString(), storeIds: ["unjeong"] }, 409);
  let mine = await c.state();
  assert.ok(mine.notices.some((n) => n.title === "라이브 시작" && !n.read));
  await c.act("noticesRead");
  assert.ok((await c.state()).notices.every((n) => n.read));
  // 결제 후 전체 취소 요청 → 본사 반려
  const product = mine.products.find((p) => p.id === "3");
  const items = [{ productId: "3", quantity: 2, date: product.date, price: product.price }];
  const q = await c.act("quote", { storeId: "unjeong", items });
  const paid = await c.act("checkout", { storeId: "unjeong", items, key: "cancel-test", expectedTotal: q.total });
  const orderId = paid.orders[0].id;
  assert.ok((await c.state()).notices.some((n) => n.title === "주문 접수"));
  await c.act("cancelOrder", { orderId, reason: "단순 변심" });
  await c.act("cancelOrder", { orderId }, 409);
  const refund = (await a.state()).ops.refunds.find((r) => r.orderId === orderId);
  assert.equal(refund.reason, "단순 변심");
  await s.act("refundReject", { id: refund.id, answer: "사유" }, 403);
  await a.act("refundReject", { id: refund.id, answer: "이미 포장을 마쳤습니다." });
  mine = await c.state();
  assert.equal(mine.refunds.find((r) => r.id === refund.id).status, "rejected");
  assert.ok(mine.notices.some((n) => n.title === "환불 요청 반려"));
  // 가맹 상담 관리와 주문 CSV 권한
  const leads = (await a.state()).ops.leads;
  assert.ok(leads.some((l) => l.id === lead.id));
  await s.act("leadUpdate", { id: lead.id, status: "contacted" }, 403);
  await a.act("leadUpdate", { id: lead.id, status: "contacted", memo: "통화 완료" });
  assert.equal((await a.state()).ops.leads.find((l) => l.id === lead.id).memo, "통화 완료");
  assert.equal((await guest.get("/api/orders.csv")).status, 403);
  const ownerCsv = await (await s.get("/api/orders.csv")).text();
  assert.ok(ownerCsv.includes(orderId));
  assert.ok(!ownerCsv.includes("order-arrival"));
});

test("점주 쿠폰 발급과 폐쇄몰 추천 링크", async (t) => {
  const f = await fixture();
  t.after(f.close);
  const s = f.client(),
    a = f.client(),
    newbie = f.client(),
    other = f.client();
  await s.act("login", { role: "owner" });
  await a.act("login", { role: "admin" });
  // 점주는 자기 점포 쿠폰만 보고, 본사 코드를 덮어쓸 수 없다.
  const ownerView = (await s.state()).ops.coupons;
  assert.ok(ownerView.every((c) => c.storeId === "unjeong"));
  await s.act("coupon", { code: "PICK500", kind: "discount", amount: 100 }, 409);
  await s.act("coupon", { kind: "discount", amount: 9000 }, 400);
  const invite = await s.act("coupon", { kind: "invite", label: "단골 초대", source: "kakao" });
  assert.match(invite.code, /^VIP-UNJEONG-/);
  const discount = await s.act("coupon", { code: "sannae-2000", kind: "discount", amount: 2000, expires: "2099-12-31" });
  assert.equal(discount.code, "SANNAE-2000");
  // 추천 링크로 가입하면 초대 회원이 되고 점포·가입 수가 기록된다.
  await newbie.act("signup", { username: "vipbuyer", password: "password123", name: "단골", code: invite.code, storeId: "garam" });
  const me = await newbie.state();
  assert.equal(me.user.invited, true);
  assert.equal(me.storeId, "unjeong");
  assert.equal((await s.state()).ops.coupons.find((c) => c.code === invite.code).joined, 1);
  // 점포 쿠폰은 발급 점포 주문에만 쓴다.
  const garam = await newbie.state("garam");
  const g = garam.products.find((p) => p.id === "5");
  await newbie.act("quote", { storeId: "garam", coupon: "SANNAE-2000", items: [{ productId: "5", quantity: 1, date: g.date, price: g.price }] }, 400);
  const u = me.products.find((p) => p.id === "1");
  const q = await newbie.act("quote", { storeId: "unjeong", coupon: "SANNAE-2000", items: [{ productId: "1", quantity: 1, date: u.date, price: u.price }] });
  assert.equal(q.discount, 2000);
  // 만료된 초대 코드는 쓸 수 없다.
  await s.act("coupon", { code: invite.code, kind: "invite", expires: "2020-01-01" });
  await other.act("signup", { username: "late", password: "password123", name: "늦은", code: invite.code }, 400);
  // 추천 QR에는 발급한 초대 코드가 담긴다.
  assert.equal((await s.get("/api/qr?store=unjeong&source=kakao&invite=SANNAE-VIP")).status, 200);
});
