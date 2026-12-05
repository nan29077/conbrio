import { rows, one, insert, run, id, now, type Row } from "./db.ts";
import {
  audience,
  broadcasts,
  str,
  ensure,
  auditMessage,
  scoped,
  datetime,
} from "./model.ts";

type Delivery = { status: string; reason: string };
function simulateDelivery(failure: boolean): Delivery {
  return failure
    ? { status: "failed", reason: "시연용 발송 실패" }
    : { status: "simulated", reason: "" };
}
function denied(m: Row, channel: string, purpose: string) {
  if (m.disabled) return "이용 중지";
  if (purpose === "info") return "";
  if (!m.marketing) return "광고 수신 미동의";
  if (channel === "kakao" && !m.kakao) return "카카오 수신 미동의";
  if (channel === "push" && (!m.push || !m.device))
    return "푸시 또는 기기 권한 미동의";
  return "";
}
export function campaign(actor: Row, b: Row) {
  const purpose = str(b.purpose),
    channel = str(b.channel);
  let body = purpose === "info" ? "" : str(b.body, 1600);
  ensure(
    ["promo", "live", "info"].includes(purpose),
    "발송 목적을 선택해 주세요.",
  );
  ensure(
    purpose === "info"
      ? channel === "alimtalk"
      : ["kakao", "push"].includes(channel),
    "발송 목적에 맞는 채널을 선택해 주세요.",
  );
  let storeId = actor.role === "owner" ? actor.storeId : b.storeId || "";
  if (b.storeId) scoped(actor, b.storeId);
  let selected = audience(actor);
  if (storeId)
    selected = selected.filter(
      (m) =>
        m.storeId === storeId ||
        one("SELECT 1 FROM orders WHERE storeId=? AND userId=?", storeId, m.id),
    );
  if (b.region) {
    const storeSet = new Set(
      rows("SELECT id FROM stores WHERE region=?", str(b.region)).map(
        (x) => x.id,
      ),
    );
    selected = selected.filter((m) => storeSet.has(m.storeId));
  }
  if (Array.isArray(b.userIds)) {
    const wanted = new Set(b.userIds);
    ensure(
      b.userIds.every((uid: string) => selected.some((m) => m.id === uid)),
      "선택 대상의 점포 권한을 확인해 주세요.",
      403,
    );
    selected = selected.filter((m) => wanted.has(m.id));
  }
  if (purpose === "info") {
    const o = one("SELECT * FROM orders WHERE id=?", str(b.orderId));
    ensure(o, "관련 주문을 선택해 주세요.");
    scoped(actor, o.storeId);
    ensure(!storeId || o.storeId === storeId, "주문의 수령점을 선택해 주세요.");
    storeId = o.storeId;
    selected = selected.filter((m) => m.id === o.userId);
    const template = one(
      "SELECT * FROM templates WHERE key=? AND approved=1",
      str(b.template || "order"),
    );
    ensure(template, "승인된 정보성 템플릿을 선택해 주세요.");
    body = template.body;
    if (template.key === "ready")
      ensure(
        o.status === "ready",
        "준비 완료된 주문에만 안내할 수 있습니다.",
        409,
      );
  }
  if (purpose === "live") {
    ensure(
      actor.role === "admin",
      "본사에서 방송 시작 알림을 보낼 수 있습니다.",
      403,
    );
    const show = broadcasts().find((x) => x.id === b.broadcastId);
    ensure(
      show?.state === "live",
      "시연 송출이 시작된 공개 회차를 선택해 주세요.",
      409,
    );
    selected = selected.filter((m) => show.storeIds.includes(m.storeId));
    if (b.subscribersOnly)
      selected = selected.filter((m) =>
        one(
          "SELECT 1 FROM subscriptions WHERE userId=? AND broadcastId=?",
          m.id,
          show.id,
        ),
      );
  }
  const excluded: Record<string, number> = {};
  let eligible = 0,
    sent = 0;
  const when = b.schedule ? datetime(b.schedule) : "";
  const key = b.action === "message" ? str(b.key) : "preview";
  for (const m of selected) {
    const reason = denied(m, channel, purpose);
    const dedupe =
      purpose === "live"
        ? ["live", b.broadcastId, channel, m.id].join(":")
        : [actor.id, key, channel, m.id].join(":");
    const exclusion =
      reason ||
      (one("SELECT id FROM messages WHERE dedupe=?", dedupe)
        ? "이미 등록한 발송"
        : "");
    if (exclusion) {
      excluded[exclusion] = (excluded[exclusion] || 0) + 1;
      continue;
    }
    eligible++;
    if (b.action === "message") {
      const result =
        when && Date.parse(when) > Date.now()
          ? { status: "scheduled", reason: "" }
          : simulateDelivery(b.simulateFailure === true);
      const mid = id("msg");
      insert("messages", {
        id: mid,
        userId: m.id,
        storeId: storeId || m.storeId,
        channel,
        purpose,
        body,
        ...result,
        created: now(),
        schedule: when,
        dedupe,
        orderId: b.orderId || "",
        templateKey: purpose === "info" ? b.template || "order" : "",
      });
      auditMessage(mid, result.status, result.reason);
      sent++;
    }
  }
  return { selected: selected.length, eligible, excluded, cost: null, sent };
}
function retryDelivery(m: Row) {
  const u = one("SELECT * FROM users WHERE id=?", m.userId);
  let reason = u ? denied(u, m.channel, m.purpose) : "회원 없음";
  if (
    !reason &&
    m.templateKey &&
    !one("SELECT key FROM templates WHERE key=? AND approved=1", m.templateKey)
  )
    reason = "템플릿 승인 철회";
  if (
    !reason &&
    m.templateKey === "ready" &&
    !one("SELECT id FROM orders WHERE id=? AND status='ready'", m.orderId)
  )
    reason = "픽업 준비 상태 변경";
  if (
    !reason &&
    m.purpose === "live" &&
    !one(
      "SELECT 1 FROM broadcasts WHERE id=? AND state='live'",
      m.dedupe.split(":")[1],
    )
  )
    reason = "방송이 종료되었습니다.";
  const r = reason ? { status: "excluded", reason } : simulateDelivery(false);
  run(
    "UPDATE messages SET status=?,reason=?,attempts=attempts+1 WHERE id=?",
    r.status,
    r.reason,
    m.id,
  );
  auditMessage(m.id, r.status, r.reason);
  return r;
}
export function retry(actor: Row, b: Row) {
  const m = one("SELECT * FROM messages WHERE id=?", str(b.id));
  ensure(m, "발송 기록이 없습니다.", 404);
  scoped(actor, m.storeId);
  ensure(m.status === "failed", "실패 건만 재시도할 수 있습니다.", 409);
  return retryDelivery(m);
}
export function drainScheduled() {
  for (const m of rows(
    "SELECT * FROM messages WHERE status='scheduled' AND schedule<=?",
    now(),
  ))
    retryDelivery(m);
}
