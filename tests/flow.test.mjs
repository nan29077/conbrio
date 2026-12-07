import test from "node:test";
import assert from "node:assert/strict";
import { fixture } from "./fixture.mjs";
import { get } from "node:http";

test("Cloudflare 미리보기의 공유 이미지와 페이지 주소가 같은 공개 HTTPS 주소를 사용한다", async (t) => {
  const f = await fixture({ PUBLIC_BASE_URL: "" });
  t.after(f.close);
  const hostname = "market-share-preview.trycloudflare.com";
  const fetchHtml = (headers) => new Promise((resolve, reject) => {
    get(f.base, { headers }, (res) => {
      let body = "";
      res.setEncoding("utf8");
      res.on("data", (chunk) => { body += chunk; });
      res.on("end", () => resolve(body));
    }).on("error", reject);
  });
  const header = { host: hostname, "x-forwarded-proto": "https", "cf-ray": "a6517f449a2a0c91-ICN" };
  const html = await fetchHtml(header);
  assert(html.includes(`content="https://${hostname}/media/share.jpg"`));
  assert(html.includes(`property="og:url" content="https://${hostname}/"`));
  assert(!(await fetchHtml({ ...header, host: hostname + ".example" })).includes(hostname));
  assert(!(await fetchHtml({ ...header, "cf-ray": "" })).includes(hostname));
  const image = await fetch(f.base + "/media/share.jpg", { method: "HEAD" });
  assert.equal(image.status, 200);
  assert.equal(image.headers.get("content-type"), "image/jpeg");
});

test("본사 스트리밍 설정, 소개 상품 지정과 VOD 공개 조건", async (t) => {
  const f = await fixture();
  t.after(f.close);
  const admin = f.client(), owner = f.client(), guest = f.client();
  await admin.act("login", { role: "admin" });
  await owner.act("login", { role: "owner" });
  const playbackUrl = "https://abcd.ap-northeast-2.playback.live-video.net/api/video/v1/channel.test.m3u8";
  const stream = { broadcastId: "today", provider: "ivs", playbackUrl };
  await owner.act("broadcastStream", stream, 403);
  await admin.act("broadcastStream", { ...stream, playbackUrl: "https://playback.live-video.net.evil.example/demo.m3u8" }, 400);
  await admin.act("broadcastStream", { ...stream, playbackUrl: playbackUrl + "?token=private" }, 400);
  const previewUrl = "https://example.cloudfront.net/latest_thumbnail/thumb.jpg";
  await admin.act("broadcastStream", { ...stream, previewUrl: playbackUrl }, 400);
  const publicClip = "https://example.cloudfront.net/preview/live.m3u8";
  await admin.act("broadcastStream", { ...stream, previewUrl: publicClip });
  const guestShow = (await guest.state()).broadcasts.find(b => b.id === "today");
  assert.equal(guestShow.previewUrl, publicClip);
  assert.equal("playbackUrl" in guestShow, false);
  await admin.act("broadcastStream", { ...stream, previewUrl });
  assert.equal((await guest.state()).broadcasts.find(b => b.id === "today").previewUrl, previewUrl);
  await admin.act("broadcastFeature", { broadcastId: "today", productId: "2" }, 400);
  await admin.act("broadcastFeature", { broadcastId: "today", productId: "1" });
  await admin.act("broadcastState", { broadcastId: "today", state: "live" });
  // 영상 주소는 카카오·네이버 간편로그인 회원에게만 보낸다.
  assert.equal("playbackUrl" in (await guest.state()).broadcasts.find((b) => b.id === "today"), false);
  await guest.act("socialDemo", { provider: "kakao" });
  const getShow = async () => (await guest.state()).broadcasts.find((b) => b.id === "today");
  assert.equal((await getShow()).playbackUrl, playbackUrl);
  assert.equal((await getShow()).featuredProduct, "1");
  await admin.act("broadcastState", { broadcastId: "today", state: "ended" });
  await admin.act("broadcastState", { broadcastId: "today", state: "vod" }, 409);
  const vodUrl = "https://example.cloudfront.net/archive/playlist.m3u8";
  await admin.act("broadcastStream", { ...stream, vodUrl });
  await admin.act("broadcastState", { broadcastId: "today", state: "vod" });
  assert.equal((await getShow()).vodUrl, vodUrl);
});

test("점포별 콘브리오몰 공개, 가격 계층, 권한과 이미지 설정", async (t) => {
  const f = await fixture();
  t.after(f.close);
  const [admin, owner, buyer, guest] = Array.from({ length: 4 }, () => f.client());
  await admin.act("login", { role: "admin" });
  await owner.act("login", { role: "owner" });
  await buyer.act("login", { role: "customer" });
  await buyer.act("invite", { code: "UNJEONG" });
  const stateFor = async (client, mall = "unjeong", code = "") =>
    (await client.get("/api/state?" + new URLSearchParams({ mall, coupon: code }))).json();
  const draftFor = async (client, mall = "unjeong") =>
    (await client.get("/api/state?" + new URLSearchParams({ mall, preview: "1" }))).json();
  const mall = { storeId: "unjeong", title: "산내점 주간 전단", description: "동네에서 찾는 제철 한 바구니", theme: "sunny", banner: "/media/hero.webp" };
  await owner.act("mallSave", { ...mall, storeId: "garam", enabled: true }, 403);
  await buyer.act("mallSave", { ...mall, enabled: true }, 403);
  assert.equal((await draftFor(owner)).mall.preview, true);
  await owner.act("mallSave", { ...mall, enabled: false });
  assert.equal((await stateFor(guest)).mall, null);
  assert.equal((await draftFor(owner)).mall.title, mall.title);
  assert.equal((await draftFor(buyer)).mall, null);
  assert.equal((await draftFor(guest)).mall, null);
  assert.equal((await draftFor(owner, "garam")).mall, null);
  await owner.act("mallSave", { ...mall, enabled: true });
  await admin.act("mallSave", { ...mall, storeId: "garam", enabled: true });
  const regular = (await stateFor(buyer)).products.find((p) => p.id === "1");
  const member = (await stateFor(guest, "unjeong", "SANNAE1000")).products.find((p) => p.id === "1");
  assert.equal(regular.priceType, "regular");
  assert.equal(member.priceType, "member");
  assert(regular.price > member.price);
  assert.equal((await stateFor(guest, "garam", "SANNAE1000")).mall.eligible, false);
  const access = (await stateFor(guest, "unjeong", "SANNAE-VIP"));
  assert.equal(access.mall.eligible, true);
  assert.equal((await owner.state()).ops.malls.length, 1);
  assert.deepEqual((await owner.state()).ops.buildingStyles, []);
  assert.deepEqual((await owner.state()).ops.marginStyles, []);
  const margins = (await admin.state()).ops.marginStyles;
  assert.equal(margins.length, 10);
  assert.equal((await guest.state()).appearance.marginStyle, "market");
  for (const {id: marginStyle} of margins) {
    await admin.act("siteAppearance", { scope: "margins", marginStyle });
    for (const suffix of [".webp", "-preview.webp"]) {
      const asset = await guest.get(`/media/margins/${marginStyle}${suffix}`);
      assert.equal(asset.headers.get("content-type"), "image/webp");
      await asset.arrayBuffer();
    }
  }
  await admin.act("siteAppearance", { scope: "margins", marginStyle: "missing" }, 400);
  await owner.act("siteAppearance", { scope: "margins", marginStyle: "market" }, 403);
  const buildingStyles = (await admin.state()).ops.buildingStyles;
  assert.equal(buildingStyles.length, 13);
  assert.equal(buildingStyles.filter(style => style.type).length, 8);
  for (const {id: buildingStyle} of buildingStyles.filter(style => style.type)) {
    await admin.act("siteAppearance", { scope: "building", buildingStyle });
    assert.equal((await guest.state()).appearance.buildingStyle, buildingStyle);
    for (const room of ["house", "roof", "partner", "studio", "market", "pickup"]) {
      for (const ending of [".webp", "-mobile.webp"]) {
        const image = await guest.get(`/media/building/${buildingStyle}/${room}${ending}`);
        assert.equal(image.headers.get("content-type"), "image/webp");
        await image.arrayBuffer();
      }
    }
  }
  await admin.act("siteAppearance", { scope: "building", buildingStyle: "missing" }, 400);
  await owner.act("siteAppearance", { scope: "building", buildingStyle: "brick" }, 403);
  await admin.act("siteAppearance", { scope: "building", buildingStyle: "brick" });
  assert.equal((await guest.state()).appearance.buildingStyle, "brick");
  await owner.act("siteAppearance", {}, 403);
  await admin.act("siteAppearance", {
    slogan: "테스트 사이트 슬로건",
  });
  assert.equal((await guest.state()).brand.slogan, "테스트 사이트 슬로건");
  await admin.act("siteAppearance", { scope: "franchise", franchiseHeadline: "새 가맹점 제목" });
  await admin.act("siteAppearance", { scope: "buyer", buyerHeadline: "새 구매자 제목" });
  const appearance = (await guest.state()).appearance;
  assert.equal(appearance.franchiseHeadline, "새 가맹점 제목");
  assert.equal(appearance.buyerHeadline, "새 구매자 제목");
  assert.equal(appearance.slogan, "테스트 사이트 슬로건");
  assert.equal(appearance.marginStyle, margins.at(-1).id);
  await owner.act("siteAppearance", { scope: "font", font: "pretendard" }, 403);
  await admin.act("siteAppearance", { scope: "font", font: "outside-catalog" }, 400);
  assert.equal((await admin.state()).ops.fonts.length, 10);
  await admin.act("siteAppearance", { scope: "font", font: "hahmlet" });
  assert.equal((await guest.state()).appearance.font, "hahmlet");
  assert.match(await (await guest.get("/")).text(), /data-app-font="hahmlet"/);
  await admin.act("siteAppearance", { scope: "buyer", buyerPickup: "/media/entrance-1.webp" }, 400);
  await admin.act("broadcastState", { broadcastId: "today", state: "live" });
  const live = (await stateFor(guest, "unjeong", "SANNAE-VIP")).products.find((p) => p.id === "1");
  assert.equal(live.priceType, "live");
  assert(member.price > live.price);
  const order = {
    mallId: "unjeong", storeId: "unjeong", accessCode: "SANNAE-VIP",
    items: [{ productId: "1", date: live.date, quantity: 1, price: live.price }],
  };
  assert.equal((await buyer.act("quote", order)).total, live.price);
  // 라이브 특가는 방송 중 로그인한 회원 누구나 받는다(할인 코드가 틀려도).
  assert.equal((await buyer.act("quote", { ...order, accessCode: "wrong" })).total, live.price);
  await buyer.act("quote", { ...order, coupon: "PICK500" }, 400);
  await admin.act("broadcastState", { broadcastId: "today", state: "ended" });
  await buyer.act("checkout", { ...order, key: "stale-mall-live" }, 409);
});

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
  assert.ok(!Object.hasOwn(po, "unitCost"));
  assert.ok(Object.hasOwn((await a.state()).ops.procurements.find(x => x.id === po.id), "unitCost"));
  const canCancel = async () => Boolean((await c.state()).orders.find(o => o.id === paid.orders[0].id).canCancel);
  assert.equal(await canCancel(), true);
  await s.act("receive", { id: po.id, received: 2, damaged: 0, missing: 1 });
  assert.equal(await canCancel(), false);
  await c.act("cancelOrder", { orderId: paid.orders[0].id }, 409);
  assert.ok((await c.state()).orders.find(o => o.id === secondDay.orders[0].id).canCancel);
  await s.act("prepare", { groupId }, 409);
  await s.act("receive", { id: po.id, received: 3, damaged: 0, missing: 0 });
  await s.act("prepare", { groupId });
  await s.act("prepare", { groupId });
  await s.act("shareRate", { storeId: "unjeong", rate: 10000 }, 403);
  await a.act("shareRate", { rate: 800 });
  await a.act("shareRate", { storeId: "unjeong", rate: 1500 });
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
  assert.equal(settlement.shareRate, 1500);
  assert.equal(settlement.shareBase, 14500);
  assert.equal(settlement.shareAmount, 2175);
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

test("지점 발송권 승인·차감 및 본사와 지점의 공동구매 링크", async t=>{
  const f=await fixture(); t.after(f.close);
  const owner=f.client(),admin=f.client(),buyer=f.client();
  await owner.act("login",{role:"owner"});
  await admin.act("login",{role:"admin"});
  await buyer.act("login",{role:"customer"});
  const sid={storeId:"unjeong"};
  await owner.act("mallSave",{...sid,title:"산내 공동구매",description:"이웃과 함께",theme:"market",enabled:true});
  await buyer.act("buyerProfile",{name:"산내 이웃",phone:"010-1234-5678",address:"산내마을로",kakao:true});
  assert.equal((await buyer.state()).user.address,"산내마을로");
  const branch={...sid,kind:"branch",key:"branch"};
  const preview=await owner.act("talkPreview",branch);
  assert.equal(preview.eligible,2);
  await owner.act("talkSend",{...branch,expected:2},409);
  await owner.act("talkPreview",{...branch,kind:"head"},403);
  await owner.act("talkTopup",{storeId:"garam",quantity:8,key:"wrong"},403);
  const topup={...sid,quantity:5,key:"request"};
  await owner.act("talkTopup",topup);
  await owner.act("talkTopup",topup);
  const wallet=async()=>(await owner.state()).ops.talk[0];
  const pending=await wallet();
  assert.equal(pending.balance,0);
  assert.equal(pending.topups.length,1);
  const approval={...sid,id:pending.topups[0].id};
  await owner.act("talkApprove",approval,403);
  await admin.act("talkApprove",approval);await admin.act("talkApprove",approval);
  await owner.act("talkSend",{...branch,expected:2});await owner.act("talkSend",{...branch,expected:2});
  assert.equal((await wallet()).balance,3);
  const head={...sid,key:"head",kind:"head",expected:2};
  await admin.act("talkSend",head);
  assert.equal((await wallet()).balance,1);
  const notices=(await buyer.state()).notices;
  assert(notices.some(n=>n.link==="/?mall=unjeong&source=kakao"));
  assert(notices.some(n=>n.link.includes("mall-stores")));
  await buyer.act("buyerProfile",{name:"산내 이웃",phone:"01012345678",address:"산내마을로",kakao:false});
  assert.equal((await owner.act("talkPreview",branch)).eligible,1);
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
  assert.equal(identity.username,"market.test");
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
  // 라이브는 하루 한 방송이므로 같은 날 방송(citrus)이 없는 다음 날로 옮긴다.
  const tomorrowNoon = new Date(Date.parse(new Date(Date.now() + 9 * 3600000 + 86400000).toISOString().slice(0, 10) + "T12:00:00+09:00")).toISOString();
  await a.act("broadcastEdit", { broadcastId: "today", title: "설향 딸기 특집", start: tomorrowNoon, storeIds: ["unjeong"], image: "/media/live.webp" });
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
  const filtered = await (await s.get("/api/orders.csv?q=" + orderId + "&status=paid")).text();
  assert.equal(filtered.trim().split("\r\n").length, 2);
  assert.ok(filtered.includes(orderId));
  const differentStatus = await (await s.get("/api/orders.csv?q=" + orderId + "&status=picked")).text();
  assert.equal(differentStatus.trim().split("\r\n").length, 1);
});

test("한국 날짜 기준 수령 당일에는 미수령으로 변경할 수 없다", async (t) => {
  const f = await fixture();
  t.after(f.close);
  const owner = f.client(), buyer = f.client();
  await owner.act("login", { role: "owner" });
  await buyer.act("login", { role: "customer" });
  const today = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
  const product = (await buyer.state()).products.find(p => p.id === "1");
  await owner.act("allocation", { storeId: "unjeong", productId: product.id, date: today, stock: 1 });
  const { orders } = await buyer.act("checkout", {
    storeId: "unjeong", key: "pickup-today",
    items: [{ productId: product.id, price: product.price, quantity: 1, date: today }],
  });
  await owner.act("missed", { groupId: orders[0].groupId }, 409);
  assert.equal((await buyer.state()).orders.find(o => o.id === orders[0].id).status, "paid");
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
  newbie.enter("unjeong");
  const q = await newbie.act("quote", { storeId: "unjeong", coupon: "SANNAE-2000", items: [{ productId: "1", quantity: 1, date: u.date, price: u.price }] });
  assert.equal(q.discount, 2000);
  // 만료된 초대 코드는 쓸 수 없다.
  await s.act("coupon", { code: invite.code, kind: "invite", expires: "2020-01-01" });
  await other.act("signup", { username: "late", password: "password123", name: "늦은", code: invite.code }, 400);
  // 추천 QR에는 발급한 초대 코드가 담긴다.
  assert.equal((await s.get("/api/qr?store=unjeong&source=kakao&invite=SANNAE-VIP")).status, 200);
});

test("가맹점 경유 접근, 상품 카테고리, 날짜·요일 라이브 제목과 전 가맹점 송출", async (t) => {
  const f = await fixture();
  t.after(f.close);
  const admin = f.client(), guest = f.client(), buyer = f.client();
  await admin.act("login", { role: "admin" });
  await buyer.act("login", { role: "customer" });
  // 가맹점 링크 없이 들어온 손님은 상품과 라이브를 볼 수 없다.
  guest.leave();
  const closed = await (await guest.get("/api/state")).json();
  assert.equal(closed.gate, true);
  assert.equal(closed.products.length, 0);
  assert.equal(closed.broadcasts.length, 0);
  assert.equal((await guest.get("/api/chat?broadcast=citrus")).status, 403);
  // 가맹점 링크로 들어오면 그 가맹점 기준으로 열리고, 카테고리가 함께 내려온다.
  const open = await guest.state("garam");
  assert.equal(open.gate, false);
  assert.equal(open.storeId, "garam");
  assert.ok(open.products.length > 0 && open.products.every((p) => open.kinds.includes(p.kind)));
  // 다른 가맹점으로 들어온 고객은 처음 점포에서 주문할 수 없다(주문은 들어온 가맹점에 귀속).
  const sannae = await buyer.state("unjeong");
  const item = sannae.products.find((p) => p.stock > 0);
  buyer.enter("garam");
  await buyer.act("quote", { storeId: "unjeong", items: [{ productId: item.id, quantity: 1, date: item.date, price: item.price }] }, 403);
  buyer.enter("unjeong");
  await buyer.act("quote", { storeId: "unjeong", items: [{ productId: item.id, quantity: 1, date: item.date, price: item.price }] });
  // 상품 카테고리 저장과 검증
  const base = (await admin.state()).ops.products.find((p) => p.id === "1");
  assert.ok(base.kind);
  // 제목을 비우면 방송일의 날짜·요일로 정하고, 모든 가맹점에 송출한다.
  // 판매 기간 안의 이틀 뒤 저녁 8시(한국시간). 직접 입력한 제목은 쓰지 않는다.
  const kstDate = new Date(Date.now() + 9 * 3600000 + 2 * 86400000).toISOString().slice(0, 10);
  const start = new Date(kstDate + "T20:00:00+09:00").toISOString();
  const wd = ["일", "월", "화", "수", "목", "금", "토"][new Date(kstDate + "T12:00:00Z").getUTCDay()];
  const created = await admin.act("broadcast", { title: "아무 제목", start, productIds: ["1", "2", "3"] });
  const show = (await admin.state()).broadcasts.find((b) => b.id === created.id);
  assert.equal(show.title, `${Number(kstDate.slice(5, 7))}월 ${Number(kstDate.slice(8))}일 ${wd}요일`);
  // 하루 한 방송·지난 시각·판매 기간이 끝난 상품·최대 30개 규칙
  await admin.act("broadcast", { start: new Date(Date.parse(start) + 3600000).toISOString(), productIds: ["1"] }, 409);
  await admin.act("broadcast", { start: "2020-01-01T10:00:00.000Z", productIds: ["1"] }, 409);
  await admin.act("broadcast", { start: new Date(Date.parse(start) + 86400000).toISOString(), productIds: ["previous-citrus"] }, 409);
  await admin.act("broadcast", { start: new Date(Date.parse(start) + 86400000).toISOString(), productIds: Array.from({ length: 31 }, (_, i) => "p" + i) }, 400);
  assert.deepEqual(show.storeIds, (await admin.state()).stores.map((s) => s.id));
  assert.deepEqual(show.productIds, ["1", "2", "3"]);
  // 방송 전에는 편성 상품을 바꿀 수 있다.
  await admin.act("broadcastEdit", { broadcastId: created.id, title: "", start, image: "/media/live.webp", productIds: ["2", "3"] });
  assert.deepEqual((await admin.state()).broadcasts.find((b) => b.id === created.id).productIds, ["2", "3"]);
  // 소개 상품은 채팅 폴링으로 시청 화면에 전해진다.
  await admin.act("broadcastFeature", { broadcastId: "citrus", productId: "2" });
  const poll = await (await buyer.get("/api/chat?broadcast=citrus")).json();
  assert.equal(poll.featured, "2");
  assert.ok(poll.watching >= 1);
});
