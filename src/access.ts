// 가맹점 경유 입장, 할인 자격, 쿠폰 사용, 라이브 편성 규칙.
// 서버의 여러 경로(상태 조회·견적·결제·편성)가 같은 규칙을 쓰도록 한곳에 둔다.
import { now, one, rows, run, type Row } from "./db.ts";
import { ensure } from "./model.ts";
import { mallAccess } from "./mall.ts";

const store = (id: unknown) =>
  typeof id === "string" && id && one("SELECT id FROM stores WHERE id=?", id)
    ? id
    : "";

/**
 * 고객이 정당하게 들어온 가맹점 목록: 가맹점 링크·QR(entry 쿠키), 가입 때 들어온 점포,
 * 점포 초대 코드, 이미 주문한 점포. 이 목록 밖의 점포는 직접 고를 수 없다.
 */
export function allowedStores(
  user: Row | undefined,
  cookies: Record<string, string>,
) {
  const ids = new Set<string>();
  const add = (id: unknown) => {
    const valid = store(id);
    if (valid) ids.add(valid);
  };
  add(cookies.entry);
  if (user?.role === "customer") {
    add(user.refStore);
    for (const r of rows(
      "SELECT storeId FROM inviteUses WHERE userId=? AND storeId!='' ORDER BY created",
      user.id,
    ))
      add(r.storeId);
    for (const r of rows("SELECT DISTINCT storeId FROM orders WHERE userId=?", user.id))
      add(r.storeId);
  }
  return [...ids];
}

/**
 * 고객이 지금 들어와 있는 가맹점. 운영 계정은 제한하지 않는다(null).
 * 들어온 가맹점이 없으면 빈 문자열이며, 이때 폐쇄몰·라이브·상품은 보이지 않는다.
 */
export function entryStore(
  user: Row | undefined,
  cookies: Record<string, string>,
) {
  if (user && ["admin", "owner"].includes(user.role)) return null;
  const fromLink = store(cookies.entry);
  if (fromLink) return fromLink;
  if (user?.role !== "customer") return "";
  const allowed = allowedStores(user, cookies);
  if (allowed.includes(user.preferredPickup)) return String(user.preferredPickup);
  return allowed[0] || "";
}

/** 초대 회원 할인가를 이 점포에서 받을 수 있는지. 점포 전용 초대 코드는 그 점포에서만 유효하다. */
export function invitedAt(user: Row | undefined, storeId: string) {
  if (!user?.invited) return false;
  const uses = rows("SELECT storeId FROM inviteUses WHERE userId=?", user.id);
  if (!uses.length) return true; // 본사가 직접 초대 회원으로 지정한 경우
  return uses.some((u) => !u.storeId || u.storeId === storeId);
}

/** 할인가 자격: 초대 회원이거나, 이 점포에서 유효한 쿠폰·추천 링크로 들어왔을 때. */
export function memberPrice(
  user: Row | undefined,
  storeId: string,
  offer?: unknown,
) {
  return invitedAt(user, storeId) || (!!offer && mallAccess(storeId, offer));
}

/** 추천 링크로 들어와 결제한 회원은 그 점포의 초대 회원으로 기록한다. */
export function rememberOffer(user: Row, storeId: string, offer: unknown) {
  if (typeof offer !== "string" || !mallAccess(storeId, offer)) return;
  const code = offer.trim().toUpperCase();
  const coupon = one("SELECT kind,storeId FROM coupons WHERE code=?", code);
  const member = one("SELECT id FROM users WHERE referral=?", code);
  if (!(coupon?.kind === "invite" || member) || member?.id === user.id) return;
  run(
    "INSERT OR IGNORE INTO inviteUses VALUES(?,?,?,?)",
    code,
    user.id,
    coupon?.storeId || storeId,
    now(),
  );
  run("UPDATE users SET invited=1 WHERE id=?", user.id);
}

/** 이미 사용한 할인 쿠폰인지. 환불 완료된 주문에 쓴 쿠폰은 다시 쓸 수 있다. */
export function couponUsed(userId: string, code: string) {
  return !!one(
    "SELECT 1 FROM orders o JOIN items i ON i.orderId=o.id WHERE o.userId=? AND upper(o.coupon)=? AND o.status!='refunded' AND i.lineDiscount>0 LIMIT 1",
    userId,
    code.toUpperCase(),
  );
}

const kstDay = (iso: string) =>
  new Date(Date.parse(iso) + 9 * 3600000).toISOString().slice(0, 10);
export const LIVE_MIN = 20,
  LIVE_MAX = 30;

/** 방송 시각에 판매 중인 상품(판매 시작일 이후, 신청 마감 전). */
export function liveEligible(start: string) {
  const date = kstDay(start);
  return rows("SELECT id,name,saleStart,deadline FROM products").filter(
    (p) => p.saleStart <= date && Date.parse(p.deadline) >= Date.parse(start),
  );
}

/**
 * 라이브 편성 규칙: 하루 한 방송, 상품 최대 30개(판매 중인 상품이 20개 이상이면 20개 이상),
 * 지난 시각 편성 금지, 방송 시각에 판매하지 않는 상품 제외.
 */
export function checkBroadcast(
  productIds: unknown,
  start: string,
  exceptId = "",
  startChanged = true,
  previousStart = "",
) {
  ensure(
    Array.isArray(productIds) &&
      productIds.length > 0 &&
      productIds.every((p) => typeof p === "string") &&
      new Set(productIds).size === productIds.length,
    "방송 상품을 선택해 주세요.",
  );
  const ids = productIds as string[];
  ensure(
    ids.length <= LIVE_MAX,
    `한 방송에는 상품을 최대 ${LIVE_MAX}개까지 편성할 수 있습니다.`,
  );
  if (startChanged)
    ensure(
      Date.parse(start) > Date.now(),
      "지난 시각에는 방송을 편성할 수 없습니다. 시작 예정 시각을 확인해 주세요.",
      409,
    );
  const eligible = liveEligible(start);
  const open = new Set(eligible.map((p) => String(p.id)));
  for (const pid of ids) {
    const p = one("SELECT name FROM products WHERE id=?", pid);
    ensure(p, "방송 상품을 선택해 주세요.");
    ensure(
      open.has(pid),
      `‘${p.name}’은 방송 시각에 판매하지 않는 상품입니다. 판매 기간을 확인해 주세요.`,
      409,
    );
  }
  if (eligible.length >= LIVE_MIN)
    ensure(
      ids.length >= LIVE_MIN,
      `한 방송에는 상품 ${LIVE_MIN}~${LIVE_MAX}개를 소개합니다. 지금 ${ids.length}개를 선택했습니다.`,
    );
  // 방송일을 그대로 두는 수정은 하루 한 방송 검사를 다시 하지 않는다(이미 편성된 날짜의 상품·제목만 고칠 수 있게).
  const sameDay = previousStart && kstDay(previousStart) === kstDay(start)
    ? []
    : rows("SELECT id,start FROM broadcasts WHERE id!=?", exceptId).filter(
        (b) => kstDay(b.start) === kstDay(start),
      );
  ensure(
    !sameDay.length,
    "라이브는 하루 한 방송입니다. 이 날짜에는 이미 편성된 방송이 있습니다.",
    409,
  );
}

/** 방송 전 회차 삭제. 특가 판매나 시청 기록이 생긴 회차는 남겨 둔다. */
export function deleteBroadcast(user: Row, input: Row) {
  ensure(user.role === "admin", "본사에서 방송을 편성합니다.", 403);
  const show = one("SELECT * FROM broadcasts WHERE id=?", String(input.broadcastId || ""));
  ensure(show, "방송 회차가 없습니다.", 404);
  ensure(
    ["scheduled", "rehearsal"].includes(show.state),
    "방송 전 회차만 삭제할 수 있습니다. 진행한 방송은 종료 상태로 정리해 주세요.",
    409,
  );
  ensure(
    !one("SELECT 1 FROM offers WHERE broadcastId=? AND sold>0", show.id),
    "특가 판매 기록이 있는 회차는 삭제할 수 없습니다.",
    409,
  );
  for (const table of ["offers", "subscriptions", "chats"])
    run(`DELETE FROM ${table} WHERE broadcastId=?`, show.id);
  run("DELETE FROM broadcasts WHERE id=?", show.id);
  return {};
}
/**
 * 라이브 영상 시청 자격: 카카오·네이버 간편로그인으로 들어온 회원. 운영 계정은 언제나 볼 수 있다.
 * 자격이 없으면 재생 주소를 보내지 않는다(화면에서 가리는 것만으로는 주소가 새어 나간다).
 */
export function socialMember(user: Row | undefined) {
  if (!user) return false;
  if (["admin", "owner"].includes(user.role)) return true;
  return !!one("SELECT 1 FROM socialIdentities WHERE userId=?", user.id);
}
export function watchView(b: Row, canWatch: boolean) {
  if (canWatch) return { ...b, watch: true };
  const { video: _v, playbackUrl: _p, vodUrl: _o, ...rest } = b;
  return { ...rest, watch: false };
}
