import { createHash } from "node:crypto";
import {
  rows,
  one,
  run,
  insert,
  id,
  now,
  day,
  pickupCode,
  notice,
  type Row,
} from "./db.ts";
import {
  broadcasts,
  sale,
  integer,
  ensure,
  str,
  dateValue,
  scoped,
  auditMessage,
} from "./model.ts";
import { mallAccess, publicMall, shareRate } from "./mall.ts";
import { couponUsed, memberPrice, rememberOffer } from "./access.ts";

export function notifyOrder(
  order: Row,
  purpose: string,
  body: string,
  unique = order.id,
) {
  const mid = id("msg");
  const template = one(
    "SELECT * FROM templates WHERE key=? AND approved=1",
    purpose,
  );
  const status = template ? "simulated" : "excluded",
    reason = template ? "" : "승인된 정보성 템플릿 없음";
  const content = template
    ? template.body +
      " " +
      (purpose === "ready" ? "수령번호 " + order.code : "수령일 " + order.date)
    : body;
  const result = run(
    "INSERT OR IGNORE INTO messages(id,storeId,userId,channel,purpose,body,status,reason,created,schedule,dedupe,orderId,templateKey) VALUES (?,?,?,'alimtalk',?,?,?,?,?,'',?,?,?)",
    mid,
    order.storeId,
    order.userId,
    purpose,
    content,
    status,
    reason,
    now(),
    purpose + ":" + unique,
    order.id,
    purpose,
  );
  if (result.changes) auditMessage(mid, status, reason);
}
export function buy(user: Row, input: Row, commit: boolean) {
  ensure(user.role === "customer", "구매 회원으로 로그인해 주세요.", 403);
  const sid = str(input.storeId),
    coupon = input.coupon || "";
  const mallId = input.mallId ? str(input.mallId) : "";
  const accessCode =
    mallId && typeof input.accessCode === "string"
      ? input.accessCode.trim().toUpperCase()
      : "";
  ensure(
    one("SELECT id FROM stores WHERE id=?", sid),
    "픽업점을 선택해 주세요.",
  );
  // 폐쇄몰·라이브 구매는 고객이 들어온 가맹점에 귀속된다(서버가 채운 entryStore).
  if (input.entryStore !== undefined)
    ensure(
      !!input.entryStore && input.entryStore === sid,
      input.entryStore
        ? "들어온 가맹점에서만 주문할 수 있어요. 다른 점포는 그 가맹점의 링크나 QR로 들어와 주세요."
        : "가맹점에서 받은 링크나 QR로 들어와 주세요.",
      403,
    );
  ensure(
    Array.isArray(input.items) &&
      input.items.length > 0 &&
      input.items.length <= 100,
    "장바구니를 확인해 주세요.",
  );
  const key = commit ? str(input.key) : "";
  const signature = createHash("sha256")
    .update(
      JSON.stringify(
        mallId
          ? [sid, input.items, coupon, mallId, accessCode]
          : [sid, input.items, coupon],
      ),
    )
    .digest("hex");
  if (commit) {
    const prev = one(
      "SELECT * FROM payments WHERE userId=? AND key=?",
      user.id,
      key,
    );
    if (prev) {
      ensure(
        prev.signature === signature,
        "다른 결제 요청에 사용된 번호입니다.",
        409,
      );
      return JSON.parse(prev.result);
    }
  }
  ensure(
    !mallId || (mallId === sid && publicMall(mallId)),
    "공개된 콘브리오몰의 픽업점인지 확인해 주세요.",
    409,
  );
  ensure(
    !mallId || !coupon,
    "콘브리오몰 할인과 결제 쿠폰은 함께 적용되지 않습니다.",
  );
  const eligible = mallId ? mallAccess(sid, accessCode) : undefined;
  const discountCoupon = coupon
    ? one(
        "SELECT amount,storeId FROM coupons WHERE code=? AND kind='discount' AND enabled=1 AND (expires='' OR expires>=?)",
        str(coupon, 32).toUpperCase(),
        day(),
      )
    : null;
  ensure(!coupon || discountCoupon, "유효한 할인 쿠폰을 입력해 주세요.");
  ensure(
    !discountCoupon?.storeId || discountCoupon.storeId === sid,
    "이 쿠폰은 발급한 픽업점의 주문에만 사용할 수 있습니다.",
  );
  // 할인 쿠폰은 회원당 한 번만 쓸 수 있다(환불 완료된 주문은 제외).
  ensure(
    !discountCoupon || !couponUsed(user.id, str(coupon, 32)),
    "이미 사용한 쿠폰입니다. 쿠폰은 회원당 한 번 사용할 수 있어요.",
    409,
  );
  // 할인가: 초대 회원이거나 이 점포의 쿠폰·추천 링크로 들어온 경우.
  const offer = typeof input.offerCode === "string" ? input.offerCode : "";
  const memberOk = mallId ? undefined : memberPrice(user, sid, offer);
  const shows = broadcasts(),
    seen = new Set<string>(),
    lines: Row[] = [];
  for (const raw of input.items) {
    const productId = str(raw.productId),
      quantity = integer(raw.quantity, 1, 999),
      date = dateValue(raw.date);
    const p = one("SELECT * FROM products WHERE id=?", productId);
    const a = one(
      "SELECT * FROM allocations WHERE productId=? AND storeId=? AND date=?",
      productId,
      sid,
      date,
    );
    ensure(
      p &&
        a &&
        a.enabled &&
        !a.closed &&
        p.saleStart <= day() &&
        date >= day() &&
        Date.parse(p.deadline) > Date.now(),
      "마감되었거나 신청할 수 없는 수령일입니다.",
      409,
    );
    ensure(
      !seen.has(productId + ":" + date),
      "장바구니에 중복된 항목이 있습니다.",
    );
    seen.add(productId + ":" + date);
    ensure(a.stock >= quantity, p.name + "의 남은 수량을 확인해 주세요.", 409);
    const { price, priceType, broadcastId } = sale(
      user,
      p,
      sid,
      shows,
      eligible,
      memberOk,
    );
    ensure(
      raw.price === price,
      "적용 가격이 변경되었습니다. 장바구니에서 새 금액을 확인해 주세요.",
      409,
    );
    const offer = broadcastId
      ? one(
          "SELECT * FROM offers WHERE broadcastId=? AND productId=?",
          broadcastId,
          productId,
        )
      : undefined;
    if (priceType === "live" && offer?.cap != null) {
      const other = lines
        .filter(
          (l) => l.productId === productId && l.broadcastId === broadcastId,
        )
        .reduce((n, l) => n + l.quantity, 0);
      ensure(
        other + quantity <= offer.cap - offer.sold,
        "회차 특가 잔여 수량은 " + (offer.cap - offer.sold) + "개입니다.",
        409,
      );
    }
    lines.push({
      productId,
      name: p.name,
      quantity,
      date,
      price,
      priceType,
      broadcastId,
      discount: 0,
      floor: priceType === "live" ? price : Math.max(p.live, offer?.price ?? 0),
    });
  }
  let remaining = discountCoupon?.amount ?? 0;
  for (const l of lines) {
    l.discount = Math.min(
      remaining,
      Math.max(0, (l.price - l.floor) * l.quantity),
    );
    remaining -= l.discount;
  }
  const discount = lines.reduce((n, l) => n + l.discount, 0),
    subtotal = lines.reduce((n, l) => n + l.price * l.quantity, 0);
  const summary = { subtotal, discount, total: subtotal - discount };
  if (!commit) return summary;
  if (input.expectedTotal !== undefined)
    ensure(
      input.expectedTotal === summary.total,
      "할인 금액이 변경되었습니다. 결제 금액을 다시 확인해 주세요.",
      409,
    );
  const orders: Row[] = [];
  for (const date of new Set(lines.map((l) => l.date))) {
    let group = one(
      "SELECT * FROM pickupGroups WHERE storeId=? AND date=? AND userId=? AND status IN ('paid','ready') ORDER BY rowid DESC LIMIT 1",
      sid,
      date,
      user.id,
    );
    if (!group) {
      group = {
        id: id("group"),
        storeId: sid,
        date,
        userId: user.id,
        status: "paid",
        code: pickupCode(),
      };
      insert("pickupGroups", group);
    } else if (group.status === "ready")
      run("UPDATE pickupGroups SET status='paid' WHERE id=?", group.id);
    const contents = lines.filter((l) => l.date === date);
    const order = {
      id: id("order"),
      groupId: group.id,
      userId: user.id,
      storeId: sid,
      date,
      status: "paid",
      total: contents.reduce(
        (n, l) => n + l.price * l.quantity - l.discount,
        0,
      ),
      created: now(),
      coupon: accessCode && eligible ? accessCode : coupon,
    };
    insert("orders", order);
    for (const l of contents) {
      run(
        "UPDATE allocations SET stock=stock-? WHERE productId=? AND storeId=? AND date=?",
        l.quantity,
        l.productId,
        sid,
        date,
      );
      if (l.priceType === "live")
        run(
          "UPDATE offers SET sold=sold+? WHERE broadcastId=? AND productId=?",
          l.quantity,
          l.broadcastId,
          l.productId,
        );
      insert("items", {
        orderId: order.id,
        productId: l.productId,
        name: l.name,
        quantity: l.quantity,
        price: l.price,
        liveSale: +(l.priceType === "live"),
        broadcastId: l.priceType === "live" ? l.broadcastId : "",
        lineDiscount: l.discount,
      });
    }
    notifyOrder(order, "order", "주문이 접수되었습니다. 수령일 " + date);
    notice(
      user.id,
      "주문 접수",
      contents.map((l) => l.name).join(", ") +
        " 주문이 접수됐어요. 수령일 " +
        date +
        " · 수령번호 " +
        group.code,
      "#orders",
    );
    orders.push({
      ...order,
      code: group.code,
      items: contents.map(({ floor, ...l }) => l),
    });
  }
  const result = { ...summary, orders };
  if (!mallId && offer) rememberOffer(user, sid, offer);
  insert("payments", {
    userId: user.id,
    key,
    signature,
    result: JSON.stringify(result),
  });
  return result;
}
function procurementDemand(user: Row, input: Row) {
  ensure(user.role === "admin", "본사에서 발주를 확정할 수 있습니다.", 403);
  const sid = input.storeId ? str(input.storeId) : "";
  ensure(!sid || one("SELECT id FROM stores WHERE id=?", sid), "발주할 점포를 확인해 주세요.");
  return rows(
    `SELECT o.storeId,o.date,i.productId,p.name,p.supplier,p.deadline,p.unitCost,sum(i.quantity-i.refunded) AS ordered
 FROM orders o JOIN items i ON o.id=i.orderId JOIN products p ON p.id=i.productId
 WHERE o.status='paid' AND (?='' OR o.storeId=?) AND NOT EXISTS (
   SELECT 1 FROM procurements po WHERE po.storeId=o.storeId AND po.date=o.date AND po.productId=i.productId
 ) GROUP BY o.storeId,o.date,i.productId HAVING ordered>0 ORDER BY o.storeId,o.date,p.supplier,p.name`,
    sid,
    sid,
  ).filter((d) => input.close || Date.parse(d.deadline) <= Date.now());
}
export function procurePreview(user: Row, input: Row) {
  const demand = procurementDemand(user, { ...input, close: true });
  return {
    demand: demand.map(({ storeId, date, name, supplier, ordered }) => ({ storeId, date, name, supplier, ordered })),
    revision: procurementRevision(demand),
  };
}
function procurementRevision(demand: Row[]) {
  return createHash("sha256").update(JSON.stringify(demand)).digest("hex");
}
export function procure(user: Row, input: Row) {
  const demand = procurementDemand(user, input);
  if (Object.hasOwn(input, "revision"))
    ensure(input.revision === procurementRevision(demand), "발주 수량이 바뀌었습니다. 확인창을 닫고 다시 조회해 주세요.", 409);
  let count = 0;
  for (const d of demand) {
    run(
      "UPDATE allocations SET closed=1 WHERE storeId=? AND productId=? AND date=?",
      d.storeId,
      d.productId,
      d.date,
    );
    const r = run(
      "INSERT INTO procurements(id,storeId,productId,name,supplier,date,ordered,status,unitCost) VALUES(?,?,?,?,?,?,?,'expected',?) ON CONFLICT(storeId,productId,date) DO NOTHING",
      id("po"),
      d.storeId,
      d.productId,
      d.name,
      d.supplier,
      d.date,
      d.ordered,
      d.unitCost,
    );
    count += Number(r.changes);
  }
  return { count };
}
export function receive(user: Row, b: Row) {
  const po = one("SELECT * FROM procurements WHERE id=?", str(b.id));
  ensure(po, "발주 건을 찾을 수 없습니다.", 404);
  scoped(user, po.storeId);
  const received = integer(b.received),
    damaged = integer(b.damaged ?? 0),
    missing = integer(b.missing ?? 0);
  ensure(
    received + damaged + missing <= po.ordered,
    "정상·파손·누락 합계가 예정 수량을 초과합니다.",
  );
  const committed = reserved(po.storeId, po.date, po.productId);
  ensure(
    received >= committed,
    "이미 준비 또는 수령 처리한 수량보다 적습니다.",
    409,
  );
  const payable = one(
    "SELECT * FROM supplierSettlements WHERE procurementId=?",
    po.id,
  );
  ensure(
    !payable ||
      ["pending", "hold"].includes(payable.status) ||
      payable.quantity === received,
    "승인된 공급사 정산의 입고 수량을 변경할 수 없습니다.",
    409,
  );
  const status = damaged
    ? "damaged"
    : missing
      ? "missing"
      : received === po.ordered
        ? "inspected"
        : received
          ? "partial"
          : "expected";
  run(
    "UPDATE procurements SET received=?,damaged=?,missing=?,status=? WHERE id=?",
    received,
    damaged,
    missing,
    status,
    po.id,
  );
  if (po.unitCost != null) {
    if (received + damaged + missing === po.ordered) {
      run(
        "INSERT INTO supplierSettlements(id,supplier,storeId,date,name,quantity,unitCost,total,status,procurementId) VALUES(?,?,?,?,?,?,?,?,'pending',?) ON CONFLICT(procurementId) DO UPDATE SET quantity=excluded.quantity,total=excluded.total",
        id("supplier"),
        po.supplier,
        po.storeId,
        po.date,
        po.name,
        received,
        po.unitCost,
        received * po.unitCost,
        po.id,
      );
    } else if (payable) {
      ensure(
        ["pending", "hold"].includes(payable.status),
        "정산 승인 이후에는 검수를 되돌릴 수 없습니다.",
        409,
      );
      run("DELETE FROM supplierSettlements WHERE id=?", payable.id);
    }
  }
  return { status };
}
function reserved(sid: string, date: string, pid: string) {
  return one(
    "SELECT coalesce(sum(i.quantity-i.refunded),0) AS n FROM items i JOIN orders o ON o.id=i.orderId WHERE o.storeId=? AND o.date=? AND i.productId=? AND o.status IN ('ready','picked')",
    sid,
    date,
    pid,
  )!.n;
}
export function fulfill(user: Row, b: Row) {
  const pickup = b.action === "pickup";
  const group = pickup
    ? one(
        "SELECT * FROM pickupGroups WHERE code=? AND storeId=?",
        str(b.code),
        str(b.storeId),
      )
    : one("SELECT * FROM pickupGroups WHERE id=?", str(b.groupId));
  ensure(group, "수령 정보를 찾을 수 없습니다.", 404);
  scoped(user, group.storeId);
  const { storeId, date } = group;
  const order = one(
    "SELECT * FROM orders WHERE groupId=? AND status!='refunded'",
    group.id,
  );
  ensure(order, "처리할 주문이 없습니다.");
  let status = "ready";
  if (b.action === "prepare") {
    if (group.status === "ready") return { status: "ready" };
    ensure(
      group.status === "paid",
      "준비 가능한 주문 상태를 확인해 주세요.",
      409,
    );
    for (const item of rows(
      "SELECT productId,sum(quantity-refunded) AS n FROM items i JOIN orders o ON o.id=i.orderId WHERE groupId=? AND o.status='paid' GROUP BY productId HAVING n>0",
      group.id,
    )) {
      const po = one(
        "SELECT received FROM procurements WHERE productId=? AND storeId=? AND date=?",
        item.productId,
        storeId,
        date,
      );
      ensure(
        po && po.received - reserved(storeId, date, item.productId) >= item.n,
        "검수를 마친 정상 입고 수량이 부족합니다.",
        409,
      );
    }
    const pending = rows(
      "SELECT id FROM orders WHERE groupId=? AND status='paid' ORDER BY id",
      group.id,
    );
    notifyOrder(
      { ...order, code: group.code },
      "ready",
      "픽업 준비가 완료됐습니다. 수령번호 " + group.code,
      group.id + ":" + pending.map((o) => o.id).join(","),
    );
    notice(
      group.userId,
      "픽업 준비 완료",
      "주문하신 상품이 준비됐어요. 수령번호 " + group.code + "를 보여주세요.",
      "#orders",
    );
  } else if (pickup) {
    ensure(
      group.status === "ready",
      group.status === "picked"
        ? "이미 수령한 번호입니다."
        : "픽업 준비 상태를 확인해 주세요.",
      409,
    );
    const shop = one("SELECT type FROM stores WHERE id=?", storeId);
    ensure(
      !shop?.type?.includes("무인"),
      "무인 보관함 장비 연동 후 인출을 확인할 수 있습니다.",
      409,
    );
    status = "picked";
    const settings = one("SELECT * FROM settings")!,
      n = one(
        "SELECT count(*) AS n FROM orders WHERE groupId=? AND status='ready'",
        group.id,
      )!.n;
    const customer = one("SELECT * FROM users WHERE id=?", group.userId)!;
    const reward =
      customer.refStore === storeId &&
      customer.source !== "direct" &&
      !one(
        "SELECT id FROM pickupGroups WHERE userId=? AND status='picked'",
        group.userId,
      )
        ? settings.reward
        : 0;
    const extra = Math.max(0, n - 1) * settings.extra;
    const rate = shareRate(storeId);
    const shareBase = one(
      "SELECT COALESCE(sum(o.total - COALESCE((SELECT sum(r.amount) FROM refunds r WHERE r.orderId=o.id AND r.status='approved'),0)),0) AS amount FROM orders o WHERE o.groupId=? AND o.status='ready'",
      group.id,
    )!.amount;
    const shareAmount = Math.floor((shareBase * rate) / 10000);
    insert("settlements", {
      id: id("settle"),
      storeId,
      groupId: group.id,
      date: day(),
      handling: settings.handling,
      extra,
      reward,
      shareRate: rate,
      shareBase,
      shareAmount,
      total: settings.handling + extra + reward + shareAmount,
      status: "pending",
    });
    notice(
      group.userId,
      "수령 완료",
      "오늘도 콘브리오와 함께해 주셔서 고마워요.",
      "#orders",
    );
  } else {
    ensure(
      ["paid", "ready"].includes(group.status) && date < day(),
      "수령 기한이 지난 주문을 선택해 주세요.",
      409,
    );
    status = "missed";
    notice(
      group.userId,
      "미수령 안내",
      "수령일이 지난 주문이 있어요. 픽업점에 문의해 주세요.",
      "#orders",
    );
  }
  run(
    "UPDATE orders SET status=? WHERE groupId=? AND status!='refunded'",
    status,
    group.id,
  );
  run("UPDATE pickupGroups SET status=? WHERE id=?", status, group.id);
  return { status };
}
export function refund(user: Row, b: Row) {
  if (b.action === "refundRequest") {
    const o = one("SELECT * FROM orders WHERE id=?", str(b.orderId));
    ensure(o, "주문을 찾을 수 없습니다.", 404);
    if (user.role === "customer")
      ensure(o.userId === user.id, "자신의 주문만 조회할 수 있습니다.", 403);
    else scoped(user, o.storeId);
    const item = one(
      "SELECT * FROM items WHERE orderId=? AND productId=?",
      o.id,
      str(b.productId),
    );
    const quantity = integer(b.quantity, 1);
    const pending = one(
      "SELECT coalesce(sum(quantity),0) AS n FROM refunds WHERE orderId=? AND productId=? AND status='pending'",
      o.id,
      b.productId,
    )!.n;
    ensure(
      item && quantity <= item.quantity - item.refunded - pending,
      "요청 가능한 잔여 수량을 확인해 주세요.",
      409,
    );
    insert("refunds", {
      id: id("refund"),
      orderId: o.id,
      productId: item.productId,
      quantity,
      status: "pending",
      reason: b.reason ? str(b.reason, 300) : "",
      created: now(),
    });
    return {};
  }
  ensure(user.role === "admin", "본사 승인이 필요합니다.", 403);
  const r = one("SELECT * FROM refunds WHERE id=?", str(b.id));
  ensure(
    r && r.status === "pending",
    "이미 처리되었거나 존재하지 않는 요청입니다.",
    409,
  );
  const o = one("SELECT * FROM orders WHERE id=?", r.orderId)!,
    i = one(
      "SELECT * FROM items WHERE orderId=? AND productId=?",
      o.id,
      r.productId,
    )!;
  const cumulative = (n: number) =>
    n * i.price - Math.floor((i.lineDiscount * n) / i.quantity);
  const amount = cumulative(i.refunded + r.quantity) - cumulative(i.refunded);
  run("UPDATE refunds SET status='approved',amount=? WHERE id=?", amount, r.id);
  notice(
    o.userId,
    "환불 승인",
    i.name +
      " " +
      r.quantity +
      "개 환불 " +
      amount.toLocaleString("ko-KR") +
      "원이 승인됐어요.",
    "#orders",
  );
  run(
    "UPDATE items SET refunded=refunded+? WHERE orderId=? AND productId=?",
    r.quantity,
    o.id,
    r.productId,
  );
  if (o.status === "paid") {
    run(
      "UPDATE allocations SET stock=stock+? WHERE productId=? AND storeId=? AND date=? AND closed=0",
      r.quantity,
      i.productId,
      o.storeId,
      o.date,
    );
    // 라이브 특가로 산 수량은 회차 판매 한도에도 돌려놓아 다른 고객이 살 수 있게 한다.
    if (i.liveSale && i.broadcastId)
      run(
        "UPDATE offers SET sold=max(0,sold-?) WHERE broadcastId=? AND productId=?",
        r.quantity,
        i.broadcastId,
        i.productId,
      );
  }
  if (!one("SELECT 1 FROM items WHERE orderId=? AND quantity>refunded", o.id))
    run("UPDATE orders SET status='refunded' WHERE id=?", o.id);
  if (
    !one(
      "SELECT id FROM orders WHERE groupId=? AND status='paid'",
      o.groupId,
    ) &&
    one("SELECT id FROM orders WHERE groupId=? AND status='ready'", o.groupId)
  )
    run("UPDATE pickupGroups SET status='ready' WHERE id=?", o.groupId);
  if (
    !one(
      "SELECT 1 FROM orders WHERE groupId=? AND status!='refunded'",
      o.groupId,
    )
  ) {
    run("UPDATE pickupGroups SET status='refunded' WHERE id=?", o.groupId);
  }
  const settlement = one(
    "SELECT * FROM settlements WHERE groupId=?",
    o.groupId,
  );
  if (settlement) adjustStoreSettlement(settlement, r.id, amount);
  return { amount };
}

function adjustStoreSettlement(
  settlement: Row,
  refundId: string,
  amount: number,
) {
  const complete = !one(
    "SELECT 1 FROM orders WHERE groupId=? AND status!='refunded'",
    settlement.groupId,
  );
  const base = Math.max(0, settlement.shareBase - amount);
  const share = Math.floor((base * settlement.shareRate) / 10000);
  const outstanding =
    settlement.status === "paid"
      ? settlement.handling +
        settlement.extra +
        settlement.reward +
        settlement.adjustment +
        settlement.shareAmount
      : settlement.total;
  const adjustment = complete ? outstanding : settlement.shareAmount - share;
  if (settlement.status === "paid" && adjustment) {
    insert("settlements", {
      id: id("adjust"),
      storeId: settlement.storeId,
      groupId: settlement.groupId + "-" + refundId,
      date: day(),
      handling: 0,
      extra: 0,
      reward: 0,
      adjustment: -adjustment,
      total: -adjustment,
      status: "pending",
    });
  }
  run(
    "UPDATE settlements SET shareBase=?,shareAmount=?,total=CASE WHEN status='paid' THEN total ELSE total-? END,adjustment=CASE WHEN status='paid' THEN adjustment ELSE adjustment-? END WHERE id=?",
    base,
    share,
    adjustment,
    complete ? adjustment - settlement.shareAmount : 0,
    settlement.id,
  );
}
