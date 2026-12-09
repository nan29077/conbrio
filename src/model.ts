import { memberPrice, watchView } from "./access.ts";
import { onboardView } from "./onboard.ts";
import { showcase } from "./showcase.ts";
import { rows, one, run, demo, type Row, now, day, productKinds } from "./db.ts";
import { talkOverview } from "./store-talk.ts";
import {
  mallAccess,
  mallOperations,
  ownerMallPreview,
  publicMall,
  siteAppearance,
} from "./mall.ts";

export const brand = {
  name: "콘브리오",
  slogan: "함께 담고, 동네에서 만나요.",
  support: "콘브리오 고객센터",
  logo: "/media/mark.svg",
  wordmark: "/media/wordmark.webp",
  wordmarkLight: "/media/wordmark-light.webp",
  color: "#36674e",
};
export class AppError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
export function ensure(
  value: unknown,
  message: string,
  status = 400,
): asserts value {
  if (!value) throw new AppError(status, message);
}
export function str(value: unknown, max = 140) {
  ensure(
    typeof value === "string" && value.trim() && value.trim().length <= max,
    "입력값을 확인해 주세요.",
  );
  return value.trim();
}
export function integer(value: unknown, min = 0, max = 100000000) {
  ensure(
    typeof value === "number" &&
      Number.isSafeInteger(value) &&
      value >= min &&
      value <= max,
    "수량 또는 금액을 확인해 주세요.",
  );
  return value;
}
export function dateValue(value: unknown) {
  const s = str(value, 10);
  ensure(
    /^\d{4}-\d{2}-\d{2}$/.test(s) &&
      !isNaN(Date.parse(s)) &&
      new Date(s).toISOString().slice(0, 10) === s,
    "날짜를 확인해 주세요.",
  );
  return s;
}
export function datetime(value: unknown) {
  const t = Date.parse(str(value, 40));
  ensure(Number.isFinite(t), "시각을 확인해 주세요.");
  return new Date(t).toISOString();
}
export function scoped(user: Row, sid: string) {
  ensure(
    user.role === "admin" || (user.role === "owner" && user.storeId === sid),
    "이 점포에 접근할 수 없습니다.",
    403,
  );
}
/** 본사 방송은 모든 가맹점 콘브리오몰에 송출한다. 저장값 ["*"]는 현재 등록된 모든 점포를 뜻한다. */
export const ALL_STORES = '["*"]';
export function broadcasts() {
  const everyStore = rows("SELECT id FROM stores ORDER BY rowid").map((s) => String(s.id));
  return rows("SELECT * FROM broadcasts ORDER BY start DESC").map((b) => {
    const ids = JSON.parse(b.storeIds) as string[];
    return {
      ...b,
      productIds: JSON.parse(b.productIds) as string[],
      storeIds: ids.includes("*") ? everyStore : ids,
    } as Row;
  });
}
const STALE_START_MS = 6 * 3600000;
/** 방송 예정·리허설인데 방송일(한국 날짜)이 지났거나 예정 시각에서 6시간 넘게 시작하지 않은 회차. 고객 화면에서는 빼고 본사 관리에서만 표시한다. */
export function staleSchedule(b: Row) {
  if (!["scheduled", "rehearsal"].includes(String(b.state))) return false;
  const t = Date.parse(String(b.start));
  if (!Number.isFinite(t)) return false;
  return new Date(t + 9 * 3600000).toISOString().slice(0, 10) < day(0) || Date.now() - t > STALE_START_MS;
}
/** 라이브 제목: 방송일의 날짜와 요일(예: 12월 5일 토요일). 같은 날 회차가 더 있으면 회차 번호를 붙인다. */
export function liveTitle(start: string, exceptId = "") {
  const kst = (iso: string) => new Date(Date.parse(iso) + 9 * 3600000);
  const d = kst(start);
  const key = d.toISOString().slice(0, 10);
  const weekday = ["일", "월", "화", "수", "목", "금", "토"][d.getUTCDay()];
  const base = `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 ${weekday}요일`;
  const same = rows("SELECT id,start FROM broadcasts WHERE id!=?", exceptId).filter(
    (x) => kst(x.start).toISOString().slice(0, 10) === key && Date.parse(x.start) <= Date.parse(start),
  ).length;
  return same ? `${base} ${same + 1}회차` : base;
}
export function sale(
  user: Row | undefined,
  p: Row,
  store: string,
  shows: Row[],
  mallEligible?: boolean,
  memberOk?: boolean,
) {
  const candidates = shows
    .filter(
      (b) =>
        b.state === "live" &&
        (mallEligible === undefined ||
          new Date(Date.parse(b.start) + 9 * 3600000)
            .toISOString()
            .slice(0, 10) === day()) &&
        b.productIds.includes(p.id) &&
        b.storeIds.includes(store),
    )
    .map((b) => ({
      show: b,
      offer: one(
        "SELECT * FROM offers WHERE broadcastId=? AND productId=?",
        b.id,
        p.id,
      ),
    }));
  const current = candidates
    .filter(
      ({ offer }) =>
        (offer?.price ?? p.live) < p.member &&
        (offer?.cap == null || offer.cap > offer.sold),
    )
    .sort((a, b) => (a.offer?.price ?? p.live) - (b.offer?.price ?? p.live))[0];
  const show = current?.show;
  // 라이브 특가: 방송 중에는 로그인한 회원 누구나(일반 회원 포함) 받는다.
  // 회원 공구가(할인가)는 쿠폰·추천 링크로 들어온 고객이나 초대 회원만 받는다.
  const eligible = mallEligible ?? memberOk ?? !!user?.invited;
  const type = show && (eligible || !!user) ? "live" : eligible ? "member" : "regular";
  return {
    price: type === "live" ? (current?.offer?.price ?? p.live) : p[type],
    priceType: type,
    broadcastId:
      mallEligible === undefined || type === "live" ? (show?.id ?? null) : null,
  };
}
export function memberView(u: Row) {
  return {
    id: u.id,
    role: u.role,
    name: u.name,
    storeId: u.storeId,
    favoriteStore: u.favoriteStore,
    needsPickup: !!u.needsPickup,
    invited: !!u.invited,
    avatar: u.avatar,
    profileImage:
      (u.chosen ? u.photo : u.socialPhoto) ||
      "/media/avatar-" + u.avatar + ".webp",
    referral: u.referral,
    marketing: !!u.marketing,
    kakao: !!u.kakao,
    push: !!u.push,
    device: !!u.device,
    disabled: !!u.disabled,
  };
}
// 입고는 주문별이 아니라 점포·수령일·상품별로 검수한다.
export const canCancelOrderSql = `o.status='paid' AND NOT EXISTS (
  SELECT 1 FROM items i JOIN procurements p
    ON p.storeId=o.storeId AND p.date=o.date AND p.productId=i.productId
  WHERE i.orderId=o.id AND i.quantity>i.refunded
    AND (p.received>0 OR p.damaged>0 OR p.missing>0)
)`;
export function orderList(where: string, ...args: string[]): Row[] {
  const result = rows(
    `SELECT o.*,g.code,u.name AS customer,s.name AS storeName,(${canCancelOrderSql}) AS canCancel
      FROM orders o JOIN pickupGroups g ON g.id=o.groupId JOIN users u ON u.id=o.userId
      JOIN stores s ON s.id=o.storeId WHERE ` +
      where +
      " ORDER BY o.created DESC,o.id",
    ...args,
  );
  const details = rows(
    "SELECT i.* FROM items i JOIN orders o ON i.orderId=o.id WHERE " + where,
    ...args,
  );
  const grouped = new Map<string, Row[]>();
  for (const i of details) {
    if (!grouped.has(i.orderId)) grouped.set(i.orderId, []);
    grouped.get(i.orderId)!.push(i);
  }
  return result.map((o) => ({ ...o, items: grouped.get(o.id) || [] }));
}
export function audience(actor: Row) {
  const owner = actor.role === "owner",
    sid = actor.storeId;
  const list = rows(
    "SELECT u.* FROM users u WHERE role='customer'" +
      (owner
        ? " AND (u.favoriteStore=? OR u.refStore=? OR EXISTS(SELECT 1 FROM orders o WHERE o.userId=u.id AND o.storeId=?))"
        : ""),
    ...(owner ? [sid, sid, sid] : []),
  );
  return list.map(
    (u) =>
      ({
        ...memberView(u),
        storeId: owner ? sid : u.favoriteStore,
        source: u.source,
        phone: String(u.phone || "").replace(/^(01\d)\d+(\d{4})$/,"$1-****-$2"),
        lastPickup:
          one(
            "SELECT max(date) AS date FROM orders WHERE userId=? AND status='picked'" +
              (owner ? " AND storeId=?" : ""),
            u.id,
            ...(owner ? [sid] : []),
          )?.date ?? null,
      }) as Row,
  );
}
function dashboard(u: Row) {
  const admin = u.role === "admin",
    sid = u.storeId;
  const select = (table: string) =>
    rows(
      "SELECT * FROM " + table + (admin ? "" : " WHERE storeId=?"),
      ...(admin ? [] : [sid]),
    );
  const orders = orderList(
    admin ? "1=1" : "o.storeId=?",
    ...(admin ? [] : [sid]),
  );
  const alloc = select("allocations");
  const products = rows("SELECT * FROM products")
    .map((p) => ({
      ...p,
      unitCost: admin ? p.unitCost : undefined,
      comparison: p.comparison ? JSON.parse(p.comparison) : null,
      allocations: alloc.filter((a) => a.productId === p.id),
    }))
    .filter((p) => p.allocations.length || admin);
  const members = audience(u);
  const refunds = rows(
    "SELECT r.* FROM refunds r JOIN orders o ON o.id=r.orderId" +
      (admin ? "" : " WHERE o.storeId=?"),
    ...(admin ? [] : [sid]),
  );
  const paymentByOrder = new Map(rows(
    "SELECT p.key,json_extract(receipt.value,'$.id') AS orderId FROM payments p, json_each(p.result,'$.orders') receipt",
  ).map((payment) => [payment.orderId, payment.key]));
  const purchasesByMember = new Map<string, Set<string>>();
  for (const order of orders) {
    if (!purchasesByMember.has(order.userId)) purchasesByMember.set(order.userId, new Set());
    const key = paymentByOrder.get(order.id);
    purchasesByMember.get(order.userId)!.add(key ? "payment:" + key : "order:" + order.id);
  }
  const hasRepeatPurchase = (userId: string) => (purchasesByMember.get(userId)?.size || 0) > 1;
  const stats = {
    visits: select("visits").length,
    invites: members.filter((m) => m.invited).length,
    firstPayments: new Set(orders.map((o) => o.userId)).size,
    firstPickups: new Set(
      orders.filter((o) => o.status === "picked").map((o) => o.userId),
    ).size,
    repeatBuyers: [...purchasesByMember.keys()].filter(hasRepeatPurchase).length,
  };
  const visits = select("visits");
  const bySource = [
    ...new Set([
      ...visits.map((v) => v.source),
      ...members.map((m) => m.source),
    ]),
  ].map((source) => {
    const cohort = members.filter((m) => m.source === source);
    const counts = cohort.map((m) => orders.filter((o) => o.userId === m.id));
    return {
      source,
      visits: visits.filter((v) => v.source === source).length,
      invites: cohort.filter((m) => m.invited).length,
      firstPayments: counts.filter((list) => list.length).length,
      firstPickups: counts.filter((list) =>
        list.some((o) => o.status === "picked"),
      ).length,
      repeatBuyers: cohort.filter((m) => hasRepeatPurchase(m.id)).length,
    };
  });
  const settledGroups = rows(
    "SELECT * FROM pickupGroups WHERE status IN ('picked','missed')" +
      (admin ? "" : " AND storeId=?"),
    ...(admin ? [] : [sid]),
  );
  const byStore = [...new Set(settledGroups.map((g) => g.storeId))].map(
    (storeId) => ({
      storeId,
      missed: settledGroups.filter(
        (g) => g.storeId === storeId && g.status === "missed",
      ).length,
      eligible: settledGroups.filter((g) => g.storeId === storeId).length,
    }),
  );
  const mixedOrders = orders.filter(
    (o) =>
      o.items.some((i: Row) => i.liveSale) &&
      o.items.some((i: Row) => !i.liveSale),
  ).length;
  const analytics = {
    mixedOrders,
    totalOrders: orders.length,
    byStore,
    bySource,
  };
  const messages = select("messages")
    .reverse()
    .map((m) => ({
      ...m,
      history: rows(
        "SELECT status,reason,created FROM messageAttempts WHERE messageId=? ORDER BY id",
        m.id,
      ),
    }));
  const templates = rows(
    "SELECT * FROM templates" + (admin ? "" : " WHERE approved=1"),
  );
  const restocks = rows(
    "SELECT storeId,productId,count(*) AS n FROM restocks " +
      (admin ? "" : "WHERE storeId=? ") +
      "GROUP BY storeId,productId",
    ...(admin ? [] : [sid]),
  );
  const requests = [
    ...select("requests"),
    ...restocks.map((r) => ({ ...r, body: "회원 " + r.n + "명 재공구 신청" })),
  ];
  return {
    orders,
    members,
    products,
    procurements: admin ? select("procurements") : rows(
      "SELECT id,storeId,productId,name,supplier,date,ordered,received,damaged,missing,status FROM procurements WHERE storeId=?",
      sid,
    ),
    settlements: select("settlements"),
    supplierSettlements: admin ? rows("SELECT * FROM supplierSettlements") : [],
    supplierDetails: admin ? rows("SELECT * FROM suppliers") : [],
    coupons: rows(
      "SELECT c.*,(SELECT count(*) FROM inviteUses x WHERE x.code=c.code) AS joined,(SELECT count(*) FROM orders o WHERE upper(o.coupon)=c.code) AS used FROM coupons c" +
        (admin ? "" : " WHERE c.storeId=?") +
        " ORDER BY c.created DESC,c.code",
      ...(admin ? [] : [sid]),
    ),
    leads: admin ? rows("SELECT * FROM leads ORDER BY created DESC") : [],
    templates,
    tickets: select("tickets"),
    messages,
    talk: talkOverview(u),
    refunds,
    requests,
    settings: one("SELECT * FROM settings"),
    ...mallOperations(u),
    stats,
    analytics,
    suppliers: [...new Set(products.map((p: Row) => p.supplier))],
  };
}
export function state(
  user: Row | undefined,
  requested: string | null,
  mallId?: string,
  code?: string,
  preview = false,
  entry: string | null = null,
  offer = "",
) {
  const stores = rows("SELECT * FROM stores ORDER BY rowid");
  // 가맹점 링크·QR·초대 없이 들어온 고객은 상품과 라이브를 볼 수 없다(entry === "").
  const gate = entry === "";
  const draft = preview ? ownerMallPreview(user, mallId) : null;
  const mall = draft || publicMall(mallId);
  const eligible = !!mall && !draft && mallAccess(mall.storeId, code);
  const appearance = siteAppearance();
  const sid =
    mall?.storeId ??
    (entry || undefined) ??
    stores.find((s) => s.id === requested)?.id ??
    user?.favoriteStore ??
    stores[0]?.id ??
    "";
  const shows = broadcasts();
  // 비로그인·일반 회원은 정상가. 초대 회원이거나 쿠폰·추천 링크로 들어온 경우에만 할인가.
  const memberOk = memberPrice(user, sid, offer);
  // 공동구매 진행 현황: 이 점포의 신청 수량과 참여 인원(실제 주문 기준).
  const joined = new Map(
    rows(
      "SELECT i.productId,sum(i.quantity-i.refunded) AS qty,count(DISTINCT o.userId) AS buyers FROM items i JOIN orders o ON o.id=i.orderId WHERE o.storeId=? AND o.status!='refunded' GROUP BY i.productId",
      sid,
    ).map((r) => [String(r.productId), r]),
  );
  if (user?.role === "admin")
    for (const b of shows)
      b.offers = rows(
        'SELECT productId,price,cap AS "limit",sold FROM offers WHERE broadcastId=?',
        b.id,
      );
  const products = (
    gate || (mallId && !mall) ? [] : rows("SELECT * FROM products ORDER BY rowid")
  ).flatMap((p) => {
    const alloc = rows(
      "SELECT date,stock,closed FROM allocations WHERE productId=? AND storeId=? AND enabled=1 ORDER BY date",
      p.id,
      sid,
    );
    if (!alloc.length) return [];
    const available = alloc.filter(
      (a) => a.date >= day() && !a.closed && a.stock > 0,
    );
    const a = available[0] || alloc.at(-1)!;
    const evidence = p.comparison ? JSON.parse(p.comparison) : null;
    const comparison =
      evidence?.verified && evidence.unit === p.unit ? evidence : null;
    return [
      {
        id: p.id,
        name: p.name,
        unit: p.unit,
        family: p.family,
        optionName: p.optionName,
        comparison,
        category: p.category,
        kind: p.kind || "기타",
        saleStart: p.saleStart,
        image: p.image,
        regular: p.regular,
        ...sale(user, p, sid, shows, mall ? eligible : undefined, memberOk),
        joined: Number(joined.get(String(p.id))?.qty || 0),
        buyers: Number(joined.get(String(p.id))?.buyers || 0),
        stock:
          available.length &&
          p.saleStart <= day() &&
          Date.parse(p.deadline) > Date.now()
            ? a.stock
            : 0,
        date: a.date,
        dates: available.map((x) => x.date),
        stocks: Object.fromEntries(available.map((x) => [x.date, x.stock])),
        deadline: p.deadline,
        description: p.description,
      },
    ];
  });
  const ops = !!user && ["admin", "owner"].includes(user.role);
  const refunds = user
    ? rows(
        "SELECT r.* FROM refunds r JOIN orders o ON o.id=r.orderId WHERE o.userId=?",
        user.id,
      )
    : [];
  return {
    brand: { ...brand, slogan: appearance.slogan || brand.slogan },
    appearance,
    mall: mall ? { ...mall, eligible, preview: !!draft } : null,
    mallStores: rows("SELECT storeId FROM malls WHERE enabled=1").map(
      (row) => row.storeId,
    ),
    demo,
    user: user ? { ...memberView(user), username: user.username || null,
      address:user.address, phone:user.phone?.includes("*") ? "" : user.phone,
      ...onboardView(user) } : null,
    stores,
    storeId: sid,
    gate,
    entry: entry || null,
    products,
    kinds: productKinds,
    broadcasts:
      ops && user?.role === "admin"
        ? shows
        : gate
          ? []
          : shows
              .filter(
                (b) =>
                  b.storeIds.includes(ops ? user!.storeId : sid) &&
                  b.state !== "rehearsal" &&
                  !staleSchedule(b),
              )
              .map((b) => watchView(b, !!user)),
    showcase: showcase(shows.filter((b) => !staleSchedule(b)), user),
    orders: user ? orderList("o.userId=?", user.id) : [],
    refunds,
    tickets: user ? rows("SELECT * FROM tickets WHERE userId=?", user.id) : [],
    requests: user
      ? rows("SELECT r.productId,r.storeId,p.name FROM restocks r LEFT JOIN products p ON p.id=r.productId WHERE r.userId=?", user.id)
      : [],
    subscriptions: user
      ? rows(
          "SELECT broadcastId FROM subscriptions WHERE userId=?",
          user.id,
        ).map((x) => x.broadcastId)
      : [],
    wishes: user
      ? rows(
          "SELECT productId FROM wishes WHERE userId=? ORDER BY created DESC",
          user.id,
        ).map((x) => x.productId)
      : [],
    notices: user
      ? rows(
          "SELECT id,title,body,link,created,read FROM notices WHERE userId=? ORDER BY id DESC LIMIT 60",
          user.id,
        )
      : [],
    demoInvite: demo ? "UNJEONG" : "",
    ops: ops ? dashboard(user!) : null,
  };
}
export function auditMessage(messageId: string, status: string, reason = "") {
  run(
    "INSERT INTO messageAttempts(messageId,status,reason,created) VALUES(?,?,?,?)",
    messageId,
    status,
    reason,
    now(),
  );
}
