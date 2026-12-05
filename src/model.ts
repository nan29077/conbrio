import { rows, one, run, demo, type Row, now, day } from "./db.ts";

export const brand = {
  name: "콘브리오",
  slogan: "함께 담고, 동네에서 만나요.",
  support: "콘브리오 고객센터",
  logo: "/media/mark.svg",
  wordmark: "/media/wordmark.webp",
  wordmarkLight: "/media/wordmark-light.webp",
  color: "#214b36",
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
export function broadcasts() {
  return rows("SELECT * FROM broadcasts ORDER BY start DESC").map(
    (b) =>
      ({
        ...b,
        productIds: JSON.parse(b.productIds) as string[],
        storeIds: JSON.parse(b.storeIds) as string[],
      }) as Row,
  );
}
export function sale(
  user: Row | undefined,
  p: Row,
  store: string,
  shows: Row[],
) {
  const candidates = shows
    .filter(
      (b) =>
        b.state === "live" &&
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
      (x) =>
        !x.offer ||
        ((x.offer.cap == null || x.offer.cap > x.offer.sold) &&
          x.offer.price < p.member),
    )
    .sort((a, b) => (a.offer?.price ?? p.live) - (b.offer?.price ?? p.live))[0];
  const show = current?.show;
  const type = user?.invited ? (show ? "live" : "member") : "regular";
  return {
    price: type === "live" ? (current?.offer?.price ?? p.live) : p[type],
    priceType: type,
    broadcastId: show?.id ?? null,
  };
}
export function memberView(u: Row) {
  return {
    id: u.id,
    role: u.role,
    name: u.name,
    storeId: u.storeId,
    favoriteStore: u.favoriteStore,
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
export function orderList(where: string, ...args: string[]): Row[] {
  const result = rows(
    "SELECT o.*,g.code,u.name AS customer FROM orders o JOIN pickupGroups g ON g.id=o.groupId JOIN users u ON u.id=o.userId WHERE " +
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
        phone: u.phone,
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
  const stats = {
    visits: select("visits").length,
    invites: members.filter((m) => m.invited).length,
    firstPayments: new Set(orders.map((o) => o.userId)).size,
    firstPickups: new Set(
      orders.filter((o) => o.status === "picked").map((o) => o.userId),
    ).size,
    repeatBuyers: new Set(
      orders
        .filter((o, i) => orders.findIndex((x) => x.userId === o.userId) !== i)
        .map((o) => o.userId),
    ).size,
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
      repeatBuyers: counts.filter((list) => list.length > 1).length,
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
    "SELECT u.favoriteStore AS storeId,r.productId,count(*) AS n FROM restocks r JOIN users u ON u.id=r.userId " +
      (admin ? "" : "WHERE u.favoriteStore=? ") +
      "GROUP BY u.favoriteStore,r.productId",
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
    procurements: select("procurements"),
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
    refunds,
    requests,
    settings: one("SELECT * FROM settings"),
    stats,
    analytics,
    suppliers: [...new Set(products.map((p: Row) => p.supplier))],
  };
}
export function state(user: Row | undefined, requested: string | null) {
  const stores = rows("SELECT * FROM stores ORDER BY rowid");
  const sid =
    stores.find((s) => s.id === requested)?.id ??
    user?.favoriteStore ??
    stores[0]?.id ??
    "";
  const shows = broadcasts();
  if (user?.role === "admin")
    for (const b of shows)
      b.offers = rows(
        'SELECT productId,price,cap AS "limit",sold FROM offers WHERE broadcastId=?',
        b.id,
      );
  const products = rows("SELECT * FROM products ORDER BY rowid").flatMap(
    (p) => {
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
          saleStart: p.saleStart,
          image: p.image,
          regular: p.regular,
          ...sale(user, p, sid, shows),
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
    },
  );
  const ops = !!user && ["admin", "owner"].includes(user.role);
  const refunds = user
    ? rows(
        "SELECT r.* FROM refunds r JOIN orders o ON o.id=r.orderId WHERE o.userId=?",
        user.id,
      )
    : [];
  return {
    brand,
    demo,
    user: user ? memberView(user) : null,
    stores,
    storeId: sid,
    products,
    broadcasts:
      ops && user?.role === "admin"
        ? shows
        : shows.filter(
            (b) =>
              b.storeIds.includes(ops ? user!.storeId : sid) &&
              b.state !== "rehearsal",
          ),
    orders: user ? orderList("o.userId=?", user.id) : [],
    refunds,
    tickets: user ? rows("SELECT * FROM tickets WHERE userId=?", user.id) : [],
    requests: user
      ? rows("SELECT productId FROM restocks WHERE userId=?", user.id)
      : [],
    subscriptions: user
      ? rows(
          "SELECT broadcastId FROM subscriptions WHERE userId=?",
          user.id,
        ).map((x) => x.broadcastId)
      : [],
    wishes: user
      ? rows("SELECT productId FROM wishes WHERE userId=? ORDER BY created DESC", user.id).map((x) => x.productId)
      : [],
    notices: user
      ? rows("SELECT id,title,body,link,created,read FROM notices WHERE userId=? ORDER BY id DESC LIMIT 60", user.id)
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
