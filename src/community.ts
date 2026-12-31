// 라이브 채팅, 찜, 알림함, 가맹 상담, 환불 반려·전체 취소, 방송 수정처럼
// 고객과 운영자가 주고받는 기능을 모은다.
import { checkBroadcast, deleteBroadcast } from "./access.ts";
import { one, rows, run, insert, id, now, notice, type Row } from "./db.ts";
import { ensure, str, integer, datetime, scoped, memberView, liveTitle, ALL_STORES, canCancelOrderSql } from "./model.ts";

const chatGap = new Map<string, number>();
const chatLimit = 200;

export function chatList(user: Row | undefined, broadcastId: string, after = 0, viewer = "") {
  const show = one("SELECT * FROM broadcasts WHERE id=?", broadcastId);
  ensure(
    show && (show.state !== "rehearsal" || user?.role === "admin"),
    "방송을 찾을 수 없습니다.",
    404,
  );
  const admin = user?.role === "admin";
  const list = rows(
    "SELECT id,userId,name,avatar,role,body,created,hidden,pinned FROM chats WHERE broadcastId=? AND id>?" +
      (admin ? "" : " AND hidden=0") +
      " ORDER BY id DESC LIMIT ?",
    broadcastId,
    after,
    chatLimit,
  )
    .reverse()
    .map((c) => ({ ...c, mine: !!user && c.userId === user.id, userId: undefined }));
  const pinned = one(
    "SELECT id,name,body,created FROM chats WHERE broadcastId=? AND pinned=1 AND hidden=0 ORDER BY id DESC LIMIT 1",
    broadcastId,
  );
  const viewers = new Set(
    rows(
      "SELECT DISTINCT userId FROM chats WHERE broadcastId=? AND created>?",
      broadcastId,
      new Date(Date.now() - 30 * 60000).toISOString(),
    ).map((r) => r.userId),
  ).size;
  // 화면에 이미 떠 있는 채팅을 본사가 숨기면 시청자 화면에서도 지울 수 있게 번호만 알려준다.
  const removed = admin || !after ? [] : rows(
    "SELECT id FROM chats WHERE broadcastId=? AND hidden=1 AND id<=? ORDER BY id DESC LIMIT ?",
    broadcastId,
    after,
    chatLimit,
  ).map((c) => c.id);
  return {
    state: show.state,
    open: ["live", "paused"].includes(show.state),
    chats: list,
    removed,
    pinned: pinned || null,
    talkers: viewers,
    // 시청 화면은 채팅과 함께 소개 상품을 받아, 새로고침 없이 ‘지금 소개 중’을 바꾼다.
    featured: ["live", "paused"].includes(show.state) ? show.featuredProduct || "" : "",
    watching: watching(broadcastId, viewer || user?.id || ""),
  };
}
/** 최근 40초 안에 채팅 창을 열어 둔 시청자 수(서버 메모리 기준). */
const watchers = new Map<string, Map<string, number>>();
export function watching(broadcastId: string, viewer: string) {
  const now = Date.now();
  const seen = watchers.get(broadcastId) || new Map<string, number>();
  watchers.set(broadcastId, seen);
  if (viewer) seen.set(viewer, now);
  for (const [k, t] of seen) if (now - t > 40000) seen.delete(k);
  return seen.size;
}

function postChat(user: Row, b: Row) {
  const show = one("SELECT * FROM broadcasts WHERE id=?", str(b.broadcastId));
  ensure(show, "방송을 찾을 수 없습니다.", 404);
  ensure(
    ["live", "paused"].includes(show.state) ||
      (user.role === "admin" && show.state !== "vod"),
    "방송 중에만 채팅을 남길 수 있습니다.",
    409,
  );
  const body = str(b.body, 150).replace(/\s+/g, " ");
  const last = chatGap.get(user.id) || 0;
  ensure(
    user.role === "admin" || Date.now() - last > 1500,
    "채팅은 잠시 후 다시 보내 주세요.",
    429,
  );
  chatGap.set(user.id, Date.now());
  const view = memberView(user);
  const pin = user.role === "admin" && b.pin === true;
  if (pin) run("UPDATE chats SET pinned=0 WHERE broadcastId=?", show.id);
  const r = insert("chats", {
    broadcastId: show.id,
    userId: user.id,
    name: user.role === "admin" ? "콘브리오 본사" : view.name,
    avatar: user.role === "admin" ? "/media/mark.svg" : view.profileImage,
    role: user.role,
    body,
    created: now(),
    pinned: +pin,
  });
  return { id: Number(r.lastInsertRowid) };
}

function moderate(user: Row, b: Row) {
  ensure(user.role === "admin", "본사에서 채팅을 관리합니다.", 403);
  const chat = one("SELECT * FROM chats WHERE id=?", integer(b.id, 1));
  ensure(chat, "채팅을 찾을 수 없습니다.", 404);
  switch (b.op) {
    case "hide":
    case "show":
      run("UPDATE chats SET hidden=? WHERE id=?", +(b.op === "hide"), chat.id);
      if (b.op === "hide") run("UPDATE chats SET pinned=0 WHERE id=?", chat.id);
      break;
    case "pin":
      run("UPDATE chats SET pinned=0 WHERE broadcastId=?", chat.broadcastId);
      run("UPDATE chats SET pinned=1,hidden=0 WHERE id=?", chat.id);
      break;
    case "unpin":
      run("UPDATE chats SET pinned=0 WHERE id=?", chat.id);
      break;
    default:
      ensure(false, "채팅 관리 방법을 선택해 주세요.");
  }
  return {};
}

const leadTypes = ["유인점", "시간대 유인점", "무인점", "기존 매장 병행형", "아직 정하지 않음"];
export function createLead(user: Row | undefined, b: Row) {
  ensure(b.agree === true, "상담 연락을 위한 개인정보 수집에 동의해 주세요.");
  const phone = str(b.phone, 20);
  ensure(/^0\d{1,2}-?\d{3,4}-?\d{4}$/.test(phone), "연락처를 010-0000-0000 형식으로 입력해 주세요.");
  ensure(leadTypes.includes(b.storeType), "희망 운영 형태를 선택해 주세요.");
  const recent = one(
    "SELECT count(*) AS n FROM leads WHERE phone=? AND created>?",
    phone,
    new Date(Date.now() - 600000).toISOString(),
  )!.n;
  ensure(recent < 3, "같은 연락처로 접수된 상담이 많습니다. 잠시 후 다시 시도해 주세요.", 429);
  const lid = id("lead");
  insert("leads", {
    id: lid,
    userId: user?.id || "",
    name: str(b.name, 35),
    phone,
    region: str(b.region, 50),
    storeType: b.storeType,
    body: str(b.body, 1000),
    created: now(),
  });
  if (user) notice(user.id, "가맹 상담 접수", "본사 가맹 담당자가 남겨주신 연락처로 안내드릴게요.", "#my");
  return { id: lid };
}

function updateLead(user: Row, b: Row) {
  ensure(user.role === "admin", "본사에서 가맹 상담을 관리합니다.", 403);
  const lead = one("SELECT * FROM leads WHERE id=?", str(b.id));
  ensure(lead, "상담 건을 찾을 수 없습니다.", 404);
  ensure(["new", "contacted", "meeting", "contracted", "closed"].includes(b.status), "상담 단계를 선택해 주세요.");
  run(
    "UPDATE leads SET status=?,memo=? WHERE id=?",
    b.status,
    String(b.memo || "").slice(0, 1000),
    lead.id,
  );
  if (lead.userId && b.status !== lead.status)
    notice(lead.userId, "가맹 상담 진행", "가맹 상담 단계가 ‘" + leadStage[b.status as string] + "’(으)로 바뀌었어요.", "#my");
  return {};
}
export const leadStage: Record<string, string> = {
  new: "신규 접수",
  contacted: "연락 완료",
  meeting: "방문 상담",
  contracted: "계약 진행",
  closed: "종료",
};

function rejectRefund(user: Row, b: Row) {
  const r = one("SELECT * FROM refunds WHERE id=?", str(b.id));
  ensure(r && r.status === "pending", "이미 처리되었거나 존재하지 않는 요청입니다.", 409);
  const o = one("SELECT * FROM orders WHERE id=?", r.orderId)!;
  scoped(user, o.storeId);
  ensure(user.role === "admin", "환불 반려는 본사에서 처리합니다.", 403);
  const answer = str(b.answer, 300);
  run("UPDATE refunds SET status='rejected',answer=? WHERE id=?", answer, r.id);
  notice(o.userId, "환불 요청 반려", answer, "#orders");
  return {};
}

function cancelOrder(user: Row, b: Row) {
  const o = one(`SELECT o.*,(${canCancelOrderSql}) AS canCancel FROM orders o WHERE o.id=?`, str(b.orderId));
  ensure(o && o.userId === user.id, "자신의 주문만 취소할 수 있습니다.", 403);
  ensure(o.canCancel, "입고 전 주문만 전체 취소를 요청할 수 있습니다.", 409);
  const reason = b.reason ? str(b.reason, 300) : "고객 전체 취소";
  let count = 0;
  for (const item of rows("SELECT * FROM items WHERE orderId=?", o.id)) {
    const pending = one(
      "SELECT coalesce(sum(quantity),0) AS n FROM refunds WHERE orderId=? AND productId=? AND status='pending'",
      o.id,
      item.productId,
    )!.n;
    const left = item.quantity - item.refunded - pending;
    if (left <= 0) continue;
    insert("refunds", {
      id: id("refund"),
      orderId: o.id,
      productId: item.productId,
      quantity: left,
      status: "pending",
      reason,
      created: now(),
    });
    count++;
  }
  ensure(count, "이미 취소를 요청한 주문입니다.", 409);
  return { count };
}

function editBroadcast(user: Row, b: Row) {
  ensure(user.role === "admin", "본사에서 방송을 편성합니다.", 403);
  const show = one("SELECT * FROM broadcasts WHERE id=?", str(b.broadcastId));
  ensure(show, "방송 회차가 없습니다.", 404);
  ensure(["scheduled", "rehearsal"].includes(show.state), "방송 전 회차만 수정할 수 있습니다.", 409);
  const start = datetime(b.start);
  // 편성 상품도 방송 전까지 바꿀 수 있다. 빠진 상품의 회차 특가는 지운다.
  const productIds = Array.isArray(b.productIds)
    ? b.productIds.map((p: unknown) => str(p))
    : (JSON.parse(show.productIds) as string[]);
  // 하루 한 방송, 상품 20~30개, 지난 시각·판매 기간 밖 상품 금지(src/access.ts).
  checkBroadcast(productIds, start, show.id, Date.parse(start) !== Date.parse(show.start), show.start);
  for (const o of rows("SELECT productId FROM offers WHERE broadcastId=?", show.id))
    if (!productIds.includes(o.productId))
      run("DELETE FROM offers WHERE broadcastId=? AND productId=?", show.id, o.productId);
  if (!productIds.includes(show.featuredProduct))
    run("UPDATE broadcasts SET featuredProduct='' WHERE id=?", show.id);
  const image = b.image || show.image;
  ensure(/^\/media\/[a-zA-Z0-9_.-]+$/.test(image), "썸네일 경로를 확인해 주세요.");
  run(
    "UPDATE broadcasts SET title=?,start=?,storeIds=?,productIds=?,image=? WHERE id=?",
    liveTitle(start, show.id),
    start,
    ALL_STORES,
    JSON.stringify(productIds),
    image,
    show.id,
  );
  return {};
}

function wish(user: Row, b: Row) {
  const pid = str(b.productId);
  ensure(one("SELECT id FROM products WHERE id=?", pid), "상품이 없습니다.", 404);
  if (one("SELECT 1 FROM wishes WHERE userId=? AND productId=?", user.id, pid)) {
    run("DELETE FROM wishes WHERE userId=? AND productId=?", user.id, pid);
    return { wished: false };
  }
  insert("wishes", { userId: user.id, productId: pid, created: now() });
  return { wished: true };
}

/** Returns a result for actions this module owns, or undefined to fall through. */
export function communityAction(user: Row, b: Row): Row | undefined {
  switch (b.action) {
    case "chat":
      return postChat(user, b);
    case "chatModerate":
      return moderate(user, b);
    case "wish":
      return wish(user, b);
    case "noticesRead":
      run("UPDATE notices SET read=1 WHERE userId=? AND read=0", user.id);
      return {};
    case "cancelOrder":
      ensure(user.role === "customer", "구매 회원으로 로그인해 주세요.", 403);
      return cancelOrder(user, b);
    case "refundReject":
      return rejectRefund(user, b);
    case "lead":
      return createLead(user, b);
    case "leadUpdate":
      return updateLead(user, b);
    case "broadcastDelete":
      return deleteBroadcast(user, b);
    case "broadcastEdit":
      return editBroadcast(user, b);
  }
  return undefined;
}
