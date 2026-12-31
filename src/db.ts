import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { randomInt, randomUUID } from "node:crypto";

export const demo =
  process.env.NODE_ENV !== "production" && process.env.DEMO_MODE !== "0";
export const file = resolve(
  process.env.CONBRIO_DB ||
    (demo ? "var/demo.sqlite" : "var/production.sqlite"),
);
mkdirSync(dirname(file), { recursive: true });
export const db = new DatabaseSync(file);
export type Row = Record<string, any>;
export function rows(sql: string, ...args: SQLInputValue[]): Row[] {
  return db.prepare(sql).all(...args);
}
export function one(sql: string, ...args: SQLInputValue[]): Row | undefined {
  return db.prepare(sql).get(...args);
}
export function run(sql: string, ...args: SQLInputValue[]) {
  return db.prepare(sql).run(...args);
}
export function insert(table: string, values: Record<string, SQLInputValue>) {
  const names = Object.keys(values);
  return run(
    "INSERT INTO " +
      table +
      " (" +
      names.join(",") +
      ") VALUES (" +
      names.map(() => "?").join(",") +
      ")",
    ...Object.values(values),
  );
}
export function atomic<T>(fn: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
export function id(prefix: string) {
  return prefix + "-" + randomUUID();
}
export function day(offset = 0) {
  return new Date(Date.now() + 9 * 3600000 + offset * 86400000)
    .toISOString()
    .slice(0, 10);
}
export const now = () => new Date().toISOString();
export function pickupCode() {
  let code: string;
  do {
    code = String(randomInt(10000000, 100000000));
  } while (one("SELECT id FROM pickupGroups WHERE code=?", code));
  return code;
}
db.exec(`
PRAGMA journal_mode=WAL;
PRAGMA foreign_keys=ON;
PRAGMA busy_timeout=5000;
CREATE TABLE IF NOT EXISTS environment (mode TEXT PRIMARY KEY);
CREATE TABLE IF NOT EXISTS stores (id TEXT PRIMARY KEY,name TEXT,region TEXT,address TEXT,hours TEXT,type TEXT,phone TEXT);
CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY,name TEXT,role TEXT,storeId TEXT,favoriteStore TEXT,invited INTEGER,avatar INTEGER,photo TEXT DEFAULT '',socialPhoto TEXT DEFAULT '',chosen INTEGER DEFAULT 0,referral TEXT UNIQUE,source TEXT,refStore TEXT,marketing INTEGER DEFAULT 0,kakao INTEGER DEFAULT 0,push INTEGER DEFAULT 0,device INTEGER DEFAULT 0,disabled INTEGER DEFAULT 0,phone TEXT DEFAULT '010-****-0000');
CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY,userId TEXT REFERENCES users,expires INTEGER);
CREATE TABLE IF NOT EXISTS products (id TEXT PRIMARY KEY,name TEXT,unit TEXT,category TEXT,image TEXT,regular INTEGER,member INTEGER,live INTEGER,description TEXT,supplier TEXT,deadline TEXT);
CREATE TABLE IF NOT EXISTS allocations (productId TEXT REFERENCES products,storeId TEXT REFERENCES stores,date TEXT,stock INTEGER,enabled INTEGER DEFAULT 1,closed INTEGER DEFAULT 0,PRIMARY KEY(productId,storeId,date));
CREATE TABLE IF NOT EXISTS broadcasts (id TEXT PRIMARY KEY,title TEXT,state TEXT,start TEXT,productIds TEXT,storeIds TEXT,image TEXT,video TEXT);
CREATE TABLE IF NOT EXISTS pickupGroups (id TEXT PRIMARY KEY,userId TEXT REFERENCES users,storeId TEXT REFERENCES stores,date TEXT,code TEXT UNIQUE,status TEXT);
CREATE TABLE IF NOT EXISTS orders (id TEXT PRIMARY KEY,groupId TEXT REFERENCES pickupGroups,userId TEXT REFERENCES users,storeId TEXT REFERENCES stores,date TEXT,status TEXT,total INTEGER,created TEXT,coupon TEXT DEFAULT '');
CREATE TABLE IF NOT EXISTS items (orderId TEXT REFERENCES orders,productId TEXT REFERENCES products,name TEXT,quantity INTEGER,price INTEGER,refunded INTEGER DEFAULT 0,liveSale INTEGER DEFAULT 0,lineDiscount INTEGER DEFAULT 0,PRIMARY KEY(orderId,productId));
CREATE TABLE IF NOT EXISTS payments (userId TEXT,key TEXT,signature TEXT,result TEXT,PRIMARY KEY(userId,key));
CREATE TABLE IF NOT EXISTS procurements (id TEXT PRIMARY KEY,storeId TEXT,productId TEXT,name TEXT,supplier TEXT,date TEXT,ordered INTEGER,received INTEGER DEFAULT 0,damaged INTEGER DEFAULT 0,missing INTEGER DEFAULT 0,status TEXT,UNIQUE(storeId,productId,date));
CREATE TABLE IF NOT EXISTS settlements (id TEXT PRIMARY KEY,storeId TEXT,groupId TEXT UNIQUE,date TEXT,handling INTEGER,extra INTEGER,reward INTEGER,adjustment INTEGER DEFAULT 0,total INTEGER,status TEXT);
CREATE TABLE IF NOT EXISTS refunds (id TEXT PRIMARY KEY,orderId TEXT REFERENCES orders,productId TEXT,quantity INTEGER,status TEXT,amount INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS tickets (id TEXT PRIMARY KEY,userId TEXT,storeId TEXT,orderId TEXT,subject TEXT,body TEXT,reply TEXT DEFAULT '');
CREATE TABLE IF NOT EXISTS restocks (userId TEXT,productId TEXT,storeId TEXT NOT NULL,PRIMARY KEY(userId,productId,storeId));
CREATE TABLE IF NOT EXISTS subscriptions (userId TEXT,broadcastId TEXT,PRIMARY KEY(userId,broadcastId));
CREATE TABLE IF NOT EXISTS messages (id TEXT PRIMARY KEY,storeId TEXT,userId TEXT,channel TEXT,purpose TEXT,body TEXT,status TEXT,reason TEXT,created TEXT,schedule TEXT,dedupe TEXT UNIQUE,attempts INTEGER DEFAULT 1,orderId TEXT DEFAULT '');
CREATE TABLE IF NOT EXISTS messageAttempts (id INTEGER PRIMARY KEY,messageId TEXT,status TEXT,reason TEXT,created TEXT);
CREATE TABLE IF NOT EXISTS requests (id TEXT PRIMARY KEY,storeId TEXT,productId TEXT,body TEXT);
CREATE TABLE IF NOT EXISTS settings (id INTEGER PRIMARY KEY,handling INTEGER,extra INTEGER,reward INTEGER,cycle TEXT);
CREATE TABLE IF NOT EXISTS visits (visitor TEXT,storeId TEXT,source TEXT,PRIMARY KEY(visitor,storeId,source));
CREATE TABLE IF NOT EXISTS credentials (username TEXT PRIMARY KEY,userId TEXT UNIQUE REFERENCES users,salt TEXT,hash TEXT);
CREATE TABLE IF NOT EXISTS socialIdentities (provider TEXT NOT NULL,subject TEXT NOT NULL,userId TEXT NOT NULL REFERENCES users,PRIMARY KEY(provider,subject));
CREATE TABLE IF NOT EXISTS talkTopups (id TEXT PRIMARY KEY,storeId TEXT NOT NULL REFERENCES stores,quantity INTEGER NOT NULL,created TEXT NOT NULL,approved TEXT,approvedBy TEXT);
CREATE TABLE IF NOT EXISTS talkBatches (id TEXT PRIMARY KEY,storeId TEXT NOT NULL REFERENCES stores,kind TEXT NOT NULL,orderId TEXT NOT NULL,created TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS talkDeliveries (batchId TEXT NOT NULL REFERENCES talkBatches,userId TEXT NOT NULL REFERENCES users,status TEXT NOT NULL,providerRef TEXT,PRIMARY KEY(batchId,userId));
CREATE TABLE IF NOT EXISTS socialFlows (digest TEXT PRIMARY KEY,provider TEXT NOT NULL,expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS consentHistory (id INTEGER PRIMARY KEY,userId TEXT,channel TEXT,enabled INTEGER,created TEXT);
CREATE TABLE IF NOT EXISTS supplierSettlements (id TEXT PRIMARY KEY,supplier TEXT,storeId TEXT,date TEXT,name TEXT,quantity INTEGER,unitCost INTEGER,total INTEGER,status TEXT,procurementId TEXT UNIQUE);
CREATE TABLE IF NOT EXISTS coupons (code TEXT PRIMARY KEY,kind TEXT,amount INTEGER,enabled INTEGER);
CREATE TABLE IF NOT EXISTS suppliers (name TEXT PRIMARY KEY,contact TEXT DEFAULT '');
CREATE TABLE IF NOT EXISTS templates (key TEXT PRIMARY KEY,body TEXT,approved INTEGER);
CREATE TABLE IF NOT EXISTS offers (broadcastId TEXT REFERENCES broadcasts,productId TEXT REFERENCES products,price INTEGER,cap INTEGER,sold INTEGER DEFAULT 0,PRIMARY KEY(broadcastId,productId));
CREATE TABLE IF NOT EXISTS chats (id INTEGER PRIMARY KEY,broadcastId TEXT,userId TEXT,name TEXT,avatar TEXT,role TEXT,body TEXT,created TEXT,hidden INTEGER DEFAULT 0,pinned INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS wishes (userId TEXT,productId TEXT,created TEXT,PRIMARY KEY(userId,productId));
CREATE TABLE IF NOT EXISTS notices (id INTEGER PRIMARY KEY,userId TEXT,title TEXT,body TEXT,link TEXT DEFAULT '',created TEXT,read INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS leads (id TEXT PRIMARY KEY,userId TEXT DEFAULT '',name TEXT,phone TEXT,region TEXT,storeType TEXT,body TEXT,status TEXT DEFAULT 'new',memo TEXT DEFAULT '',created TEXT);
CREATE TABLE IF NOT EXISTS inviteUses (code TEXT,userId TEXT,storeId TEXT,created TEXT,PRIMARY KEY(code,userId));
CREATE TABLE IF NOT EXISTS malls (storeId TEXT PRIMARY KEY REFERENCES stores(id), title TEXT NOT NULL, description TEXT NOT NULL, banner TEXT NOT NULL, theme TEXT NOT NULL, enabled INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS siteAppearance (id INTEGER PRIMARY KEY CHECK(id=1), config TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS storeShares (storeId TEXT PRIMARY KEY REFERENCES stores(id), rate INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS chat_scope ON chats(broadcastId,id);
CREATE INDEX IF NOT EXISTS notice_scope ON notices(userId,id);
CREATE INDEX IF NOT EXISTS order_scope ON orders(storeId,userId,status);
CREATE INDEX IF NOT EXISTS group_scope ON pickupGroups(userId,storeId,date,status);
`);
const mode = demo ? "demo" : "production";
if (
  one("SELECT mode FROM environment")?.mode &&
  !one("SELECT mode FROM environment WHERE mode=?", mode)
)
  throw Error("환경별 데이터베이스 경로를 분리해 주세요.");
run("INSERT OR IGNORE INTO environment VALUES (?)", mode);
run("INSERT OR IGNORE INTO settings(id,handling,extra,reward,cycle) VALUES (1,500,100,200,'월별')");
// Add columns to existing preview databases without resetting orders or profiles.
for (const [field, definition] of Object.entries({
  family: "TEXT DEFAULT ''",
  optionName: "TEXT DEFAULT ''",
  unitCost: "INTEGER",
  comparison: "TEXT",
  saleStart: "TEXT",
})) {
  if (!rows("PRAGMA table_info(products)").some((c) => c.name === field))
    db.exec("ALTER TABLE products ADD COLUMN " + field + " " + definition);
}
if (!rows("PRAGMA table_info(procurements)").some((c) => c.name === "unitCost"))
  db.exec("ALTER TABLE procurements ADD COLUMN unitCost INTEGER");
if (!rows("PRAGMA table_info(messages)").some((c) => c.name === "templateKey"))
  db.exec("ALTER TABLE messages ADD COLUMN templateKey TEXT DEFAULT ''");
for (const [table, field, definition] of [
  ["refunds", "reason", "TEXT DEFAULT ''"],
  ["refunds", "answer", "TEXT DEFAULT ''"],
  ["refunds", "created", "TEXT DEFAULT ''"],
  ["tickets", "created", "TEXT DEFAULT ''"],
  ["coupons", "storeId", "TEXT DEFAULT ''"],
  ["coupons", "label", "TEXT DEFAULT ''"],
  ["coupons", "expires", "TEXT DEFAULT ''"],
  ["coupons", "source", "TEXT DEFAULT ''"],
  ["coupons", "created", "TEXT DEFAULT ''"],
  ["settings", "shareRate", "INTEGER NOT NULL DEFAULT 0"],
  ["settlements", "shareRate", "INTEGER NOT NULL DEFAULT 0"],
  ["settlements", "shareBase", "INTEGER NOT NULL DEFAULT 0"],
  ["settlements", "shareAmount", "INTEGER NOT NULL DEFAULT 0"],
  ["broadcasts", "provider", "TEXT NOT NULL DEFAULT 'demo'"],
  ["broadcasts", "playbackUrl", "TEXT NOT NULL DEFAULT ''"],
  ["broadcasts", "vodUrl", "TEXT NOT NULL DEFAULT ''"],
  ["broadcasts", "previewUrl", "TEXT NOT NULL DEFAULT ''"],
  ["broadcasts", "featuredProduct", "TEXT NOT NULL DEFAULT ''"],
  ["products", "kind", "TEXT NOT NULL DEFAULT ''"],
  ["users", "needsPickup", "INTEGER NOT NULL DEFAULT 0"],
  ["users", "preferredPickup", "TEXT"],
  ["users", "address", "TEXT NOT NULL DEFAULT ''"],
  ["items", "broadcastId", "TEXT NOT NULL DEFAULT ''"],
  ["stores", "latitude", "REAL"],
  ["stores", "longitude", "REAL"],
]) {
  if (!rows("PRAGMA table_info(" + table + ")").some((c) => c.name === field)) {
    db.exec("ALTER TABLE " + table + " ADD COLUMN " + field + " " + definition);
    if (demo && table === "stores" && field === "longitude") {
      run("UPDATE stores SET latitude=37.728, longitude=126.736 WHERE id='unjeong'");
      run("UPDATE stores SET latitude=37.735, longitude=126.754 WHERE id='garam'");
    }
  }
}
if (!rows("PRAGMA table_info(restocks)").some((c) => c.name === "storeId")) {
  atomic(() => {
    // 기존 신청은 이전 집계에 쓰인 단골 점포를 한 번만 기록한다.
    db.exec(`
      ALTER TABLE restocks RENAME TO legacyRestocks;
      CREATE TABLE restocks (userId TEXT,productId TEXT,storeId TEXT NOT NULL,PRIMARY KEY(userId,productId,storeId));
      INSERT INTO restocks(userId,productId,storeId)
        SELECT r.userId,r.productId,coalesce(s.id,'') FROM legacyRestocks r
        LEFT JOIN users u ON u.id=r.userId LEFT JOIN stores s ON s.id=u.favoriteStore;
      DROP TABLE legacyRestocks;
    `);
  });
}
/** In-app notice shown in the customer's inbox (알림함). */
export function notice(userId: string, title: string, body: string, link = "") {
  if (!userId) return;
  insert("notices", { userId, title, body, link, created: now() });
}
if (demo) {
  run(
    "INSERT OR IGNORE INTO coupons(code,kind,amount,enabled,label) VALUES('UNJEONG','invite',0,1,'운정 시연 초대'),('PICK500','discount',500,1,'첫 장보기 500원')",
  );
  run(
    "INSERT OR IGNORE INTO coupons(code,kind,amount,enabled,label,storeId,source) VALUES('SANNAE-VIP','invite',0,1,'산내점 단골 초대','unjeong','storeqr'),('SANNAE1000','discount',1000,1,'산내점 픽업 감사','unjeong','')",
  );
  for (const [key, body] of Object.entries({
    order: "주문이 접수되었습니다. 주문 목록에서 수령 일정을 확인해 주세요.",
    delay:
      "주문 상품의 입고가 지연되고 있습니다. 픽업점에서 다시 안내드리겠습니다.",
    ready: "주문하신 상품이 준비되었습니다. 수령번호를 지참해 주세요.",
    deadline: "수령 기한이 다가옵니다. 예정된 날짜에 픽업점을 방문해 주세요.",
  })) {
    run("INSERT OR IGNORE INTO templates VALUES(?,?,1)", key, body);
  }
}
export function addUser(
  name: string,
  role: string,
  storeId: string,
  invited: boolean,
  source = "direct",
  uid = id("user"),
) {
  insert("users", {
    id: uid,
    name,
    role,
    storeId,
    favoriteStore: storeId,
    refStore: storeId,
    invited: +invited,
    avatar: randomInt(1, 31),
    referral: "CB" + randomUUID().slice(0, 8).toUpperCase(),
    source,
  });
  return uid;
}
if (demo && !one("SELECT id FROM stores"))
  atomic(() => {
    for (const [sid, name, address, type] of [
      ["unjeong", "운정 산내점", "파주 운정 산내마을로 24", "유인점"],
      ["garam", "운정 가람점", "파주 운정 가람로 18", "시간대 유인점"],
    ]) {
      insert("stores", {
        id: sid,
        name,
        region: "파주 운정",
        address,
        hours: "11:00–19:00",
        type,
        phone: "031-000-0000",
        latitude: sid === "unjeong" ? 37.728 : 37.735,
        longitude: sid === "unjeong" ? 126.736 : 126.754,
      });
    }
    addUser(
      "산내 이웃",
      "customer",
      "unjeong",
      false,
      "direct",
      "demo-customer",
    );
    addUser("산내점 점주", "owner", "unjeong", false, "direct", "demo-owner");
    addUser("콘브리오 본사", "admin", "unjeong", false, "direct", "demo-admin");
    addUser("가람 이웃", "customer", "garam", true, "kakao", "demo-garam");
    addUser(
      "운정 단골",
      "customer",
      "unjeong",
      true,
      "storeqr",
      "demo-neighbor",
    );
    run(
      "UPDATE users SET marketing=1,kakao=1,push=1,device=1 WHERE id='demo-neighbor'",
    );
    const names = [
      "논산 설향 딸기",
      "제주 노지 감귤",
      "무농약 모둠버섯",
      "해남 꿀고구마",
      "동물복지 유정란",
      "완숙 대추방울토마토",
    ];
    const units = [
      "500g · 1팩",
      "2kg · 1상자",
      "350g · 1팩",
      "1.5kg · 1상자",
      "10구 · 1팩",
      "750g · 1팩",
    ];
    const prices = [
      [12900, 9900, 7900],
      [15900, 11900, 9900],
      [6500, 4900, 3900],
      [9900, 7900, 6900],
      [6800, 5900, 4900],
      [8900, 6900, 5900],
    ];
    const desc = [
      "과즙이 풍부하고 향긋한 설향 딸기를 한 팩에 담았어요.",
      "새콤달콤한 제주 햇감귤을 골랐어요.",
      "향과 식감이 다른 버섯을 한 팩으로 만나보세요.",
      "달콤한 속살이 매력적인 해남 고구마예요.",
      "식탁에 빠질 수 없는 신선한 달걀이에요.",
      "한입에 톡 터지는 잘 익은 토마토예요.",
    ];
    names.forEach((name, i) => {
      const pid = String(i + 1);
      insert("products", {
        id: pid,
        name,
        unit: units[i],
        category: i < 4 ? "daily" : "regular",
        image: "/media/product-" + pid + ".webp",
        regular: prices[i][0],
        member: prices[i][1],
        live: prices[i][2],
        description: desc[i],
        supplier: i < 3 ? "초록들 영농조합" : "운정 농산",
        deadline: day(6) + "T20:00:00+09:00",
        saleStart: day(),
      });
      run(
        "UPDATE products SET unitCost=? WHERE id=?",
        Math.round(prices[i][2] * 0.7),
        pid,
      );
      for (const sid of ["unjeong", "garam"])
        for (const date of [day(7), day(8)])
          insert("allocations", {
            productId: pid,
            storeId: sid,
            date,
            stock: sid === "unjeong" ? 40 + i : 22 + i,
          });
    });
    for (const [bid, title, state, pids, offset] of [
      ["today", "산지에서 만난 설향 딸기", "scheduled", ["1"], 0],
      ["citrus", "제주 햇감귤 수확 현장", "live", ["2"], 0],
      ["archive", "달콤한 해남 고구마 이야기", "vod", ["4"], -1],
    ] as const) {
      insert("broadcasts", {
        id: bid,
        title,
        state,
        start: day(offset) + "T19:00:00+09:00",
        productIds: JSON.stringify(pids),
        storeIds: '["unjeong","garam"]',
        image: "/media/product-" + pids[0] + ".webp",
        video: "/media/sample.mp4",
      });
    }
    // Historical examples use independent pickup dates and never consume active rounds.
    for (const [tag, sid, uid, status, offset, qty] of [
      ["done", "unjeong", "demo-neighbor", "picked", -3, 2],
      ["miss", "garam", "demo-garam", "missed", -2, 1],
      ["cancel", "unjeong", "demo-neighbor", "refunded", -1, 1],
      ["arrival", "garam", "demo-garam", "paid", 1, 3],
      ["bundle", "unjeong", "demo-neighbor", "paid", 2, 1],
    ] as const) {
      const gid = "group-" + tag,
        dt = day(offset),
        orderId = "order-" + tag;
      insert("pickupGroups", {
        id: gid,
        userId: uid,
        storeId: sid,
        date: dt,
        code: pickupCode(),
        status,
      });
      const seedOrder = (oid: string) => {
        insert("orders", {
          id: oid,
          groupId: gid,
          userId: uid,
          storeId: sid,
          date: dt,
          status,
          total: 9900 * qty,
          created: day(-5) + "T01:00:00Z",
        });
        insert("items", {
          orderId: oid,
          productId: "1",
          name: names[0],
          quantity: qty,
          price: 9900,
          refunded: status === "refunded" ? qty : 0,
        });
      };
      seedOrder(orderId);
      if (tag === "bundle") seedOrder("order-extra");
      if (status === "refunded")
        insert("refunds", {
          id: "seed-refund",
          orderId,
          productId: "1",
          quantity: 1,
          status: "approved",
          amount: 9900,
        });
      if (status === "picked")
        insert("settlements", {
          id: "settled-1",
          storeId: sid,
          groupId: gid,
          date: dt,
          handling: 500,
          extra: 0,
          reward: 200,
          total: 700,
          status: "paid",
        });
      if (tag === "arrival")
        insert("procurements", {
          id: "seed-arrival",
          storeId: sid,
          productId: "1",
          supplier: "초록들 영농조합",
          name: names[0],
          date: dt,
          ordered: 3,
          received: 1,
          status: "partial",
        });
    }
  });
if (demo)
  run(
    "INSERT OR IGNORE INTO suppliers(name) SELECT DISTINCT supplier FROM products",
  );
// 시연 회차 표지를 회차 상품 사진으로 맞춘다(예전 DB는 세 회차가 같은 감귤 사진을 썼다). 본사가 바꾼 표지는 건드리지 않는다.
if (demo)
  for (const [bid, pid] of [["today", "1"], ["citrus", "2"], ["archive", "4"]])
    run("UPDATE broadcasts SET image=? WHERE id=? AND image='/media/live.webp'", "/media/product-" + pid + ".webp", bid);
if (demo && !one("SELECT id FROM products WHERE id='previous-citrus'"))
  atomic(() => {
    insert("products", {
      id: "previous-citrus",
      name: "제주 감귤 가족 상자",
      unit: "5kg · 1상자",
      category: "daily",
      image: "/media/product-2.webp",
      regular: 28900,
      member: 21900,
      live: 18900,
      description:
        "지난 회차에 마감한 가족용 감귤 상자입니다. 다음 공동구매를 신청해 주세요.",
      supplier: "초록들 영농조합",
      deadline: day(-3) + "T18:00:00+09:00",
      saleStart: day(-4),
    });
    for (const sid of ["unjeong", "garam"])
      insert("allocations", {
        productId: "previous-citrus",
        storeId: sid,
        date: day(-1),
        stock: 0,
        closed: 1,
      });
  });
// 예전 시연 DB의 회원 이름 "딸기 바구니"는 상품명처럼 보여 주문 목록에서 헷갈리므로 바꾼다(이름을 직접 고친 경우는 그대로 둔다).
if (demo) {
  run("UPDATE users SET name='운정 단골' WHERE id='demo-neighbor' AND name='딸기 바구니'");
  run("UPDATE chats SET name='운정 단골' WHERE userId='demo-neighbor' AND name='딸기 바구니'");
}
if (demo && !one("SELECT id FROM chats LIMIT 1"))
  atomic(() => {
    const start = Date.now() - 20 * 60000;
    const lines: [string, string, string, string, string, number][] = [
      ["citrus", "demo-admin", "콘브리오 본사", "/media/mark.svg", "admin", 1],
      ["citrus", "demo-neighbor", "운정 단골", "/media/avatar-7.webp", "customer", 0],
      ["citrus", "demo-garam", "가람 이웃", "/media/avatar-25.webp", "customer", 0],
      ["citrus", "demo-neighbor", "운정 단골", "/media/avatar-7.webp", "customer", 0],
      ["citrus", "demo-admin", "콘브리오 본사", "/media/mark.svg", "admin", 0],
      ["archive", "demo-garam", "가람 이웃", "/media/avatar-25.webp", "customer", 0],
      ["archive", "demo-admin", "콘브리오 본사", "/media/mark.svg", "admin", 0],
    ];
    const bodies = [
      "오늘 감귤은 수확 이틀 이내 상품만 담았어요. 받을 점포와 날짜를 꼭 확인해 주세요.",
      "산내점 픽업으로 두 상자 담았어요!",
      "가람점은 저녁 7시까지 수령 가능한가요?",
      "껍질 얇은 거 너무 좋네요 🍊",
      "가람점도 19시까지 수령 가능합니다. 점포 정보에서 시간을 확인해 주세요.",
      "고구마 에어프라이어로 구워 먹었는데 달아요.",
      "다시보기에서도 현재 판매가로 주문하실 수 있어요.",
    ];
    lines.forEach(([broadcastId, userId, name, avatar, role, pinned], i) =>
      insert("chats", {
        broadcastId,
        userId,
        name,
        avatar,
        role,
        body: bodies[i],
        created: new Date(start + i * 90000).toISOString(),
        pinned,
      }),
    );
    insert("leads", {
      id: "lead-demo",
      name: "김운정",
      phone: "010-****-1234",
      region: "파주 야당동",
      storeType: "기존 매장 병행형",
      body: "동네 반찬가게를 운영 중인데 저녁 시간에 픽업을 함께 받고 싶습니다.",
      created: new Date(start).toISOString(),
    });
    for (const [title, body, link] of [
      ["주문 접수", "논산 설향 딸기 주문이 접수됐어요. 수령일을 확인해 주세요.", "#orders"],
      ["라이브 시작", "제주 햇감귤 수확 현장 방송이 시작됐어요.", "#live/citrus"],
    ])
      notice("demo-neighbor", title, body, link);
  });
// Older rows have a deadline but no recorded opening day.
run(
  "UPDATE products SET saleStart=min(?,date(deadline,'+9 hours')) WHERE saleStart IS NULL",
  day(),
);

/** 상품 카테고리(공구 분류). 상품 유형(daily/regular)과 별개로 장보기 분류에 쓴다. */
export const productKinds = [
  "과일",
  "채소",
  "정육·계란",
  "수산",
  "쌀·잡곡",
  "간편식",
  "유제품·음료",
  "베이커리·간식",
  "생활용품",
  "기타",
];
/** 카테고리가 비어 있는 상품은 이름으로 분류를 추정해 채운다. */
export function guessKind(name: string) {
  const rules: [RegExp, string][] = [
    [/딸기|귤|감귤|사과|토마토|포도|복숭아|블루베리|참외|수박|한라봉|키위|바나나|과일|배$/, "과일"],
    [/버섯|고구마|감자|양파|당근|상추|배추|대파|오이|호박|브로콜리|채소|나물|마늘/, "채소"],
    [/달걀|계란|유정란|한우|돼지|닭|정육|소고기|삼겹/, "정육·계란"],
    [/고등어|갈치|새우|오징어|전복|굴|수산|생선|멸치/, "수산"],
    [/쌀|현미|잡곡|보리|귀리/, "쌀·잡곡"],
    [/우유|요거트|치즈|두유|주스|음료/, "유제품·음료"],
    [/빵|베이커리|쿠키|과자|떡/, "베이커리·간식"],
    [/밀키트|간편|도시락|반찬|만두/, "간편식"],
  ];
  return rules.find(([re]) => re.test(name))?.[1] || "기타";
}
// 예전 시연 DB에 '기타'로 들어간 유정란을 바로잡는다.
if (demo) run("UPDATE products SET kind='정육·계란' WHERE kind='기타' AND name='동물복지 유정란'");
for (const p of rows("SELECT id,name FROM products WHERE kind=''"))
  run("UPDATE products SET kind=? WHERE id=?", guessKind(String(p.name)), p.id);// 본사 방송은 모든 가맹점 콘브리오몰에 송출한다(이전 데이터의 점포별 편성도 전체 송출로 맞춘다).
run(`UPDATE broadcasts SET storeIds='["*"]' WHERE storeIds!='["*"]'`);// 가맹점을 통해 가입한 기존 고객은 그 점포로 들어온 것으로 본다.
run("UPDATE users SET refStore=storeId WHERE role='customer' AND (refStore IS NULL OR refStore='') AND storeId!=''");
