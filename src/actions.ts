import {
  randomBytes,
  createHash,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import {
  db,
  one,
  rows,
  run,
  insert,
  demo,
  id,
  addUser,
  day,
  now,
  notice,
  productKinds,
  guessKind,
  type Row,
} from "./db.ts";
import { AppError, ensure, str, integer, dateValue, datetime, scoped, liveTitle, ALL_STORES } from "./model.ts";
import { buy, procure, procurePreview, receive, fulfill, refund } from "./commerce.ts";
import { campaign, retry } from "./messages.ts";
import { storeTalk } from "./store-talk.ts";
import { communityAction } from "./community.ts";
import { checkBroadcast } from "./access.ts";
import { saveMall, saveAppearance, saveShare } from "./mall.ts";
import { streamSettings } from "./stream.ts";

export const sha = (s: string) => createHash("sha256").update(s).digest("hex");
/** 유효한 초대 코드이면 코드 정보를, 아니면 false를 돌려준다. */
function invitation(code: unknown) {
  if (typeof code !== "string") return false;
  const value = code.trim().toUpperCase();
  const coupon = one(
    "SELECT code,storeId FROM coupons WHERE code=? AND kind='invite' AND enabled=1 AND (expires='' OR expires>=?)",
    value,
    day(),
  );
  if (coupon) return coupon;
  const member = one(
    "SELECT referral AS code,favoriteStore AS storeId FROM users WHERE referral=? AND disabled=0",
    value,
  );
  // 회원 추천 코드는 추천한 회원의 단골 점포에서만 유효하다.
  return member ? { code: member.code, storeId: member.storeId || "" } : false;
}
function recordInvite(code: Row, uid: string) {
  run(
    "INSERT OR IGNORE INTO inviteUses VALUES(?,?,?,?)",
    code.code,
    uid,
    code.storeId || "",
    now(),
  );
}
export function getUser(token: string) {
  if (!token) return;
  return one(
    "SELECT u.*, c.username FROM users u JOIN sessions s ON s.userId=u.id LEFT JOIN credentials c ON c.userId=u.id WHERE s.token=? AND s.expires>? AND u.disabled=0",
    sha(token),
    Date.now(),
  );
}
// 아이디별 연속 로그인 실패 제한: 10분 안에 5번 틀리면 10분간 막는다(서버 메모리, 재시작 시 초기화).
const SIGNIN_LIMIT = 5,
  SIGNIN_LOCK_MS = 10 * 60 * 1000;
const signinFailures = new Map<string, { count: number; since: number }>();
export function authorize(
  b: Row,
  oldToken: string,
  visitorStore: string,
  source: string,
) {
  if (b.action === "logout") {
    run("DELETE FROM sessions WHERE token=?", sha(oldToken));
    return { token: "", userId: "" };
  }
  ensure(demo || b.action==="signin", "시연 로그인은 로컬 시연 환경에서 이용할 수 있습니다.", 403);
  let uid: string;
  if (b.action === "signin" || b.action === "signup") {
    const username = str(b.username, 32).toLowerCase();
    ensure(
      /^[a-z0-9._-]{3,32}$/.test(username),
      "아이디는 영문 소문자·숫자·마침표·밑줄·붙임표 3~32자로 입력해 주세요.",
    );
    ensure(
      typeof b.password === "string" &&
        b.password.length >= 8 &&
        b.password.length <= 72,
      "비밀번호는 8~72자로 입력해 주세요.",
    );
    const credential = one(
      "SELECT * FROM credentials WHERE username=?",
      username,
    );
    if (b.action === "signin") {
      // 오래된 실패 기록은 지워 메모리가 계속 늘지 않게 한다.
      if (signinFailures.size > 1000)
        for (const [name, t] of signinFailures)
          if (Date.now() - t.since > SIGNIN_LOCK_MS) signinFailures.delete(name);
      const tries = signinFailures.get(username);
      ensure(
        !tries || tries.count < SIGNIN_LIMIT || Date.now() - tries.since > SIGNIN_LOCK_MS,
        "로그인 시도가 많아 10분 동안 잠시 막았습니다. 잠시 후 다시 시도하거나 비밀번호를 확인해 주세요.",
        429,
      );
      const hash = scryptSync(
        b.password,
        credential?.salt || "conbrio-local-account",
        64,
      );
      if (!credential || !timingSafeEqual(hash, Buffer.from(credential.hash, "hex"))) {
        const prev = signinFailures.get(username);
        const fresh = !prev || Date.now() - prev.since > SIGNIN_LOCK_MS;
        signinFailures.set(username, { count: fresh ? 1 : prev.count + 1, since: fresh ? Date.now() : prev.since });
        throw new AppError(401, "아이디 또는 비밀번호를 확인해 주세요.");
      }
      signinFailures.delete(username);
      uid = credential.userId;
    } else {
      ensure(!credential, "이미 사용 중인 아이디입니다.", 409);
      const code = typeof b.code === "string" ? b.code.trim() : "";
      const invited = code ? invitation(code) : false;
      ensure(!code || invited, "유효한 초대 코드를 확인해 주세요.");
      // 가입 점포는 초대 코드의 점포나 가맹점 링크·QR로 들어온 점포만 인정한다.
      // 어느 쪽도 없으면 점포 없이 가입하고, 가맹점 링크·초대 코드로 들어올 때까지 상품은 열리지 않는다.
      const linked =
        visitorStore && one("SELECT id FROM stores WHERE id=?", visitorStore)
          ? visitorStore
          : "";
      const sid = (invited && invited.storeId) || linked;
      uid = addUser(
        str(b.name, 35),
        "customer",
        sid,
        !!code,
        source || "direct",
      );
      run("UPDATE users SET refStore=? WHERE id=?", sid, uid);
      if (invited) recordInvite(invited, uid);
      run("UPDATE users SET needsPickup=1 WHERE id=?", uid);
      const salt = randomBytes(16).toString("hex");
      insert("credentials", {
        username,
        userId: uid,
        salt,
        hash: scryptSync(b.password, salt, 64).toString("hex"),
      });
    }
  } else {
    ensure(
      ["customer", "owner", "admin"].includes(b.role),
      "테스트 계정을 선택해 주세요.",
    );
    uid = "demo-" + b.role;
  }
  return issueSession(uid, oldToken);
}
export function issueSession(uid: string, oldToken: string) {
  ensure(
    one("SELECT id FROM users WHERE id=? AND disabled=0", uid),
    "중지된 계정입니다.",
    403,
  );
  const token = randomBytes(32).toString("hex");
  run(
    "DELETE FROM sessions WHERE token=? OR expires<=?",
    sha(oldToken),
    Date.now(),
  );
  insert("sessions", {
    token: sha(token),
    userId: uid,
    expires: Date.now() + 30 * 86400000,
  });
  return { token, userId: uid };
}
function product(user: Row, b: Row) {
  ensure(user.role === "admin", "본사에서 상품을 등록할 수 있습니다.", 403);
  const pid = b.id ? str(b.id) : id("product");
  if (b.id)
    ensure(
      one("SELECT id FROM products WHERE id=?", pid),
      "수정할 상품이 없습니다.",
      404,
    );
  const regular = integer(b.regular, 1),
    member = integer(b.member, 1),
    live = integer(b.live, 1);
  ensure(
    live < member && member < regular,
    "라이브 특가 < 콘브리오몰 할인가 < 정가로 설정해 주세요.",
  );
  const deadline = datetime(b.deadline),
    image = b.image || "/media/product-1.webp";
  const saleStart = dateValue(
    b.saleStart ??
      (b.id &&
        one("SELECT saleStart FROM products WHERE id=?", pid)?.saleStart) ??
      day(),
  );
  ensure(
    saleStart <=
      new Date(Date.parse(deadline) + 9 * 3600000).toISOString().slice(0, 10),
    "판매 시작일은 마감일 이전이어야 합니다.",
  );
  ensure(
    /^\/media\/[a-zA-Z0-9_.-]+$/.test(image),
    "프로젝트 내 상품 이미지를 선택해 주세요.",
  );
  ensure(
    ["daily", "regular"].includes(b.category),
    "상품 종류를 확인해 주세요.",
  );
  run(
    `INSERT INTO products(id,name,unit,category,image,regular,member,live,description,supplier,deadline) VALUES(?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,unit=excluded.unit,category=excluded.category,image=excluded.image,regular=excluded.regular,member=excluded.member,live=excluded.live,description=excluded.description,supplier=excluded.supplier,deadline=excluded.deadline`,
    pid,
    str(b.name),
    str(b.unit),
    b.category,
    image,
    regular,
    member,
    live,
    String(b.description || "").slice(0, 1400),
    str(b.supplier),
    deadline,
  );
  const family = String(b.family ?? "")
      .trim()
      .slice(0, 100),
    optionName = String(b.optionName ?? "")
      .trim()
      .slice(0, 100);
  const unitCost = b.unitCost == null ? null : integer(b.unitCost);
  let comparison = null;
  if (b.comparison) {
    const c = b.comparison,
      checkedAt = datetime(c.checkedAt);
    ensure(["네이버", "쿠팡"].includes(c.source), "비교 출처를 선택해 주세요.");
    const link = URL.canParse(c.url) ? new URL(c.url) : null;
    ensure(
      link && link.protocol === "https:" && !link.username && !link.password,
      "비교 상품의 HTTPS 주소를 확인해 주세요.",
    );
    const hosts =
      c.source === "쿠팡"
        ? ["coupang.com", "coupangcdn.com"]
        : ["naver.com", "naver.me"];
    ensure(
      hosts.some((h) => link.hostname === h || link.hostname.endsWith("." + h)),
      "비교 출처와 주소가 일치해야 합니다.",
    );
    ensure(Date.parse(checkedAt) <= Date.now(), "확인 시각이 미래입니다.");
    comparison = JSON.stringify({
      source: c.source,
      url: link.href,
      price: integer(c.price, 1),
      shipping: integer(c.shipping ?? 0),
      unit: str(c.unit),
      conditions: str(c.conditions, 500),
      checkedAt,
      verified: c.verified === true,
      demo,
    });
  }
  const kind = b.kind ? str(b.kind, 20) : guessKind(str(b.name));
  ensure(productKinds.includes(kind), "상품 카테고리를 확인해 주세요.");
  run("UPDATE products SET kind=? WHERE id=?", kind, pid);
  run(
    "UPDATE products SET family=?,optionName=?,unitCost=?,comparison=?,saleStart=? WHERE id=?",
    family,
    optionName,
    unitCost,
    comparison,
    saleStart,
    pid,
  );
  run("INSERT OR IGNORE INTO suppliers(name) VALUES(?)", str(b.supplier));
  if (b.id && b.keepAllocations === true) return { id: pid };
  const date = dateValue(b.date),
    stock = integer(b.stock);
  ensure(
    Date.parse(deadline) <= Date.parse(date + "T23:59:59+09:00"),
    "수령일 이전 마감을 입력해 주세요.",
  );
  const storeIds = b.storeIds;
  ensure(
    Array.isArray(storeIds) &&
      storeIds.length > 0 &&
      storeIds.every(
        (s) =>
          typeof s === "string" && one("SELECT id FROM stores WHERE id=?", s),
      ),
    "판매할 점포를 선택해 주세요.",
  );
  const all = rows(
    "SELECT DISTINCT storeId FROM allocations WHERE productId=?",
    pid,
  );
  for (const s of all)
    if (!storeIds.includes(s.storeId))
      run(
        "UPDATE allocations SET enabled=0 WHERE productId=? AND storeId=?",
        pid,
        s.storeId,
      );
  for (const s of storeIds)
    setAllocation(user, {
      productId: pid,
      storeId: s,
      stock,
      date,
      enabled: true,
    });
  return { id: pid };
}
function setAllocation(user: Row, b: Row) {
  const sid = str(b.storeId),
    pid = str(b.productId),
    date = dateValue(b.date);
  scoped(user, sid);
  ensure(
    one("SELECT id FROM stores WHERE id=?", sid) &&
      one("SELECT id FROM products WHERE id=?", pid),
    "상품 또는 점포가 없습니다.",
  );
  ensure(
    user.role === "admin" ||
      one(
        "SELECT 1 FROM allocations WHERE productId=? AND storeId=?",
        pid,
        sid,
      ),
    "본사가 배정한 상품만 변경할 수 있습니다.",
    403,
  );
  const stock = integer(b.stock);
  const enabled = b.enabled === false ? 0 : 1;
  if (Object.hasOwn(b, "originalDate")) {
    const originalDate = dateValue(b.originalDate);
    const original = one(
      "SELECT stock,closed FROM allocations WHERE productId=? AND storeId=? AND date=?",
      pid, sid, originalDate,
    );
    ensure(original, "변경할 점포 배정이 없습니다.", 404);
    ensure(original.stock === integer(b.originalStock), "잔여 재고가 변경되었습니다. 다시 열어 확인해 주세요.", 409);
    if (date !== originalDate || b.addRound === true) {
      ensure(date >= day(), "오늘 이후의 픽업일을 선택해 주세요.");
      const product = one("SELECT deadline FROM products WHERE id=?", pid)!;
      ensure(Date.parse(product.deadline) <= Date.parse(date + "T23:59:59+09:00"), "공구 마감 이후의 픽업일을 선택해 주세요.");
      ensure(
        !one("SELECT 1 FROM allocations WHERE productId=? AND storeId=? AND date=?", pid, sid, date),
        "해당 픽업일에 배정이 이미 있습니다. 목록에서 해당 날짜를 수정해 주세요.",
        409,
      );
      if (b.addRound !== true) {
        const hasOrders = one(
          "SELECT 1 FROM orders o JOIN items i ON i.orderId=o.id WHERE o.storeId=? AND o.date=? AND i.productId=?",
          sid, originalDate, pid,
        );
        ensure(!original.closed && !hasOrders, "주문이나 발주 마감 기록이 있는 픽업일은 옮길 수 없습니다. 새 회차를 추가해 주세요.", 409);
        run(
          "UPDATE allocations SET date=?,stock=?,enabled=? WHERE productId=? AND storeId=? AND date=?",
          date, stock, enabled, pid, sid, originalDate,
        );
        return {};
      }
    }
  }
  run(
    "INSERT INTO allocations(productId,storeId,date,stock,enabled) VALUES(?,?,?,?,?) ON CONFLICT(productId,storeId,date) DO UPDATE SET stock=excluded.stock,enabled=excluded.enabled",
    pid,
    sid,
    date,
    stock,
    enabled,
  );
  return {};
}
function storeUpdate(user: Row, b: Row) {
  const sid = b.id ? str(b.id) : id("store");
  scoped(user, sid);
  const s = one("SELECT * FROM stores WHERE id=?", sid);
  const take = (k: string, admin = false) =>
    str((admin && user.role !== "admin" ? s?.[k] : b[k]) || s?.[k], 140);
  run(
    `INSERT INTO stores(id,name,region,address,hours,type,phone) VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,region=excluded.region,address=excluded.address,hours=excluded.hours,type=excluded.type,phone=excluded.phone`,
    sid,
    take("name", true),
    take("region", true),
    take("address"),
    take("hours"),
    take("type", true),
    take("phone"),
  );
  if (user.role === "admin" && (Object.hasOwn(b,"latitude") || Object.hasOwn(b,"longitude"))) {
    const coord = (value: unknown, max: number) => {
      if (value === "" || value == null) return null;
      const n = Number(value);
      ensure(Number.isFinite(n) && Math.abs(n) <= max, "매장 좌표를 확인해 주세요.");
      return n;
    };
    const lat=coord(b.latitude,90), lon=coord(b.longitude,180);
    ensure((lat===null)===(lon===null),"위도와 경도를 함께 입력해 주세요.");
    run("UPDATE stores SET latitude=?,longitude=? WHERE id=?",lat,lon,sid);
  }
  return { id: sid };
}
function savePreferences(user: Row, values: Row) {
  for (const k of ["marketing","kakao","push","device"]) {
    if (typeof values[k] !== "boolean" || Number(user[k])===+values[k]) continue;
    run("UPDATE users SET "+k+"=? WHERE id=?",+values[k],user.id);
    insert("consentHistory",{userId:user.id,channel:k,enabled:+values[k],created:now()});
  }
  return {};
}
export function action(user: Row | undefined, b: Row): any {
  ensure(user, "로그인이 필요합니다.", 401);
  if (["talkTopup","talkApprove","talkPreview","talkSend","talkReconcile"].includes(b.action)) return storeTalk(user,b);
  if (b.action==="preferences") return savePreferences(user,b);
  if (b.action==="mallSave") return saveMall(user,b);
  if (b.action === "buyerProfile") {
    ensure(user.role === "customer","구매 회원 전용입니다.",403);
    const phone=str(b.phone,20).replace(/[\s-]/g,"");
    ensure(/^01[016789]\d{7,8}$/.test(phone),"휴대전화 번호를 확인해 주세요.");
    const name=str(b.name,35), address=str(b.address,180);
    ensure(typeof b.kakao === "boolean","수신 동의 여부를 확인해 주세요.");
    run("UPDATE users SET name=?,phone=?,address=? WHERE id=?",name,phone,address,user.id);
    return savePreferences(user,{kakao:b.kakao,...(b.kakao?{marketing:true}:{})});
  }
  ensure(demo, "운영 연동 설정이 필요합니다.", 503);
  const uid = user.id;
  const shared = communityAction(user, b);
  if (shared) return shared;
  switch (b.action) {
    case "invite": {
      const code = invitation(b.code);
      ensure(code, "초대 코드가 올바르지 않습니다.");
      run("UPDATE users SET invited=1 WHERE id=?", uid);
      recordInvite(code, uid);
      if (code.storeId && !user.favoriteStore)
        run("UPDATE users SET favoriteStore=? WHERE id=?", code.storeId, uid);
      if (code.storeId && !user.refStore)
        run("UPDATE users SET refStore=?,storeId=? WHERE id=?", code.storeId, code.storeId, uid);
      return { storeId: code.storeId || "" };
    }
    case "favorite":
      ensure(
        one("SELECT id FROM stores WHERE id=?", str(b.storeId)),
        "점포를 확인해 주세요.",
      );
      run("UPDATE users SET favoriteStore=? WHERE id=?", b.storeId, uid);
      return {};
    case "profile": {
      if (b.photo) {
        ensure(
          typeof b.photo === "string" &&
            /^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/=]+$/.test(
              b.photo,
            ) &&
            b.photo.length <= 800000,
          "600KB 이하의 사진을 선택해 주세요.",
        );
        run("UPDATE users SET photo=?,chosen=1 WHERE id=?", b.photo, uid);
      } else
        run(
          "UPDATE users SET avatar=?,photo='',chosen=1 WHERE id=?",
          integer(b.avatar, 1, 30),
          uid,
        );
      return {};
    }
    case "demoSocial":
      ensure(
        ["kakao", "naver"].includes(b.provider),
        "연결할 계정을 선택해 주세요.",
      );
      run(
        "UPDATE users SET socialPhoto=? WHERE id=?",
        "/media/avatar-" + (b.provider === "kakao" ? 12 : 24) + ".webp",
        uid,
      );
      return {};
    case "subscribe": {
      ensure(
        one("SELECT id FROM broadcasts WHERE id=?", str(b.broadcastId)),
        "회차가 없습니다.",
      );
      if (
        one(
          "SELECT 1 FROM subscriptions WHERE userId=? AND broadcastId=?",
          uid,
          b.broadcastId,
        )
      )
        run(
          "DELETE FROM subscriptions WHERE userId=? AND broadcastId=?",
          uid,
          b.broadcastId,
        );
      else insert("subscriptions", { userId: uid, broadcastId: b.broadcastId });
      return {};
    }
    case "restock": {
      const sid = user.role === "customer" ? b.entryStore : user.storeId || b.storeId;
      const pid = str(b.productId);
      ensure(
        sid && (!b.storeId || b.storeId === sid) &&
          one("SELECT 1 FROM allocations WHERE storeId=? AND productId=?", sid, pid),
        "이 상품을 신청할 점포를 확인해 주세요.",
      );
      run("INSERT OR IGNORE INTO restocks(userId,productId,storeId) VALUES(?,?,?)", uid, pid, sid);
      return {};
    }
    case "ticket": {
      const order = b.orderId
        ? one(
            "SELECT * FROM orders WHERE id=? AND userId=?",
            str(b.orderId),
            uid,
          )
        : null;
      ensure(!b.orderId || order, "본인 주문을 선택해 주세요.", 403);
      const sid = order?.storeId || b.storeId || "";
      ensure(
        !sid || one("SELECT id FROM stores WHERE id=?", sid),
        "점포가 없습니다.",
      );
      insert("tickets", {
        id: id("ticket"),
        userId: uid,
        storeId: sid,
        orderId: order?.id || "",
        subject: str(b.subject),
        body: str(b.body, 1500),
        created: now(),
      });
      return {};
    }
    case "quote":
    case "checkout":
      return buy(user, b, b.action === "checkout");
    case "refundRequest":
    case "refund":
      return refund(user, b);
  }
  ensure(
    user.role === "admin" || user.role === "owner",
    "운영 권한이 필요합니다.",
    403,
  );
  switch (b.action) {
    case "product":
      return product(user, b);
    case "allocation":
      return setAllocation(user, b);
    case "store":
      return storeUpdate(user, b);
    case "procurePreview":
      return procurePreview(user, b);
    case "procure":
      return procure(user, b);
    case "receive":
      return receive(user, b);
    case "prepare":
    case "pickup":
    case "missed":
      return fulfill(user, b);
    case "supplyRequest":
      scoped(user, str(b.storeId));
      ensure(
        one(
          "SELECT 1 FROM allocations WHERE storeId=? AND productId=?",
          b.storeId,
          str(b.productId),
        ),
        "배정 상품을 선택해 주세요.",
      );
      insert("requests", {
        id: id("req"),
        storeId: b.storeId,
        productId: b.productId,
        body: str(b.body, 1000),
      });
      return {};
    case "reply": {
      const ticket = one("SELECT * FROM tickets WHERE id=?", str(b.id));
      ensure(ticket, "문의가 없습니다.", 404);
      scoped(user, ticket.storeId);
      run(
        "UPDATE tickets SET reply=? WHERE id=?",
        str(b.reply, 1500),
        ticket.id,
      );
      notice(
        ticket.userId,
        "문의 답변 도착",
        "‘" + ticket.subject + "’ 문의에 답변이 등록됐어요.",
        "#my",
      );
      return {};
    }
    case "messagePreview":
    case "message":
      return campaign(user, b);
    case "retry":
      return retry(user, b);
    case "coupon": {
      // 본사는 전체·점포 쿠폰을, 점주는 자기 점포 전용 쿠폰과 폐쇄몰 초대 코드만 발급한다.
      const owner = user.role === "owner";
      let code = b.code ? str(b.code, 32).toUpperCase() : "";
      if (!code) {
        const prefix =
          (b.kind === "invite" ? "VIP" : "SAVE") +
          "-" +
          String(owner ? user.storeId : b.storeId || "ALL")
            .toUpperCase()
            .replace(/[^A-Z0-9]/g, "")
            .slice(0, 8);
        do code = prefix + "-" + randomBytes(3).toString("hex").toUpperCase();
        while (one("SELECT code FROM coupons WHERE code=?", code));
      }
      ensure(
        /^[A-Z0-9-]{3,32}$/.test(code) && ["invite", "discount"].includes(b.kind),
        "쿠폰 종류와 코드를 확인해 주세요.",
      );
      ensure(
        !one("SELECT id FROM users WHERE referral=?", code),
        "회원 추천 코드와 중복됩니다.",
      );
      const sid = owner ? user.storeId : b.storeId ? str(b.storeId) : "";
      ensure(
        !sid || one("SELECT id FROM stores WHERE id=?", sid),
        "점포를 확인해 주세요.",
      );
      const existing = one("SELECT * FROM coupons WHERE code=?", code);
      ensure(
        !existing || !owner || existing.storeId === user.storeId,
        "다른 곳에서 발급한 코드입니다. 다른 코드를 입력해 주세요.",
        409,
      );
      const expires = b.expires ? dateValue(b.expires) : "";
      const amount =
        b.kind === "discount" ? integer(b.amount, 1, owner ? 5000 : 1000000) : 0;
      run(
        "INSERT INTO coupons(code,kind,amount,enabled,storeId,label,expires,source,created) VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(code) DO UPDATE SET kind=excluded.kind,amount=excluded.amount,enabled=excluded.enabled,storeId=excluded.storeId,label=excluded.label,expires=excluded.expires,source=excluded.source",
        code,
        b.kind,
        amount,
        b.enabled === false ? 0 : 1,
        sid,
        String(b.label || "").trim().slice(0, 40),
        expires,
        [
          "storeqr",
          "bagqr",
          "kakao",
          "karrot",
          "partner",
          "referral",
        ].includes(b.source)
          ? b.source
          : "",
        existing?.created || now(),
      );
      return { code };
    }
  }
  ensure(user.role === "admin", "본사 전용 기능입니다.", 403);
  switch (b.action) {
    case "siteAppearance":
      return saveAppearance(b);
    case "shareRate":
      return saveShare(b);
    case "supplier":
      run(
        "INSERT INTO suppliers VALUES(?,?) ON CONFLICT(name) DO UPDATE SET contact=excluded.contact",
        str(b.name),
        String(b.contact || "").slice(0, 140),
      );
      return {};
    case "template":
      ensure(
        ["order", "delay", "ready", "deadline"].includes(b.key),
        "정보성 템플릿을 선택해 주세요.",
      );
      run(
        "UPDATE templates SET body=?,approved=? WHERE key=?",
        str(b.body, 1200),
        b.approved ? 1 : 0,
        b.key,
      );
      return {};
    case "member":
      ensure(
        typeof b.invited === "boolean" && typeof b.disabled === "boolean",
        "회원 상태를 확인해 주세요.",
      );
      ensure(
        one(
          "SELECT 1 FROM users WHERE id=? AND role='customer'",
          str(b.userId),
        ),
        "구매 회원을 선택해 주세요.",
      );
      run(
        "UPDATE users SET invited=?,disabled=? WHERE id=?",
        +b.invited,
        +b.disabled,
        b.userId,
      );
      if (b.disabled) run("DELETE FROM sessions WHERE userId=?", b.userId);
      return {};
    case "settings":
      run(
        "UPDATE settings SET handling=?,extra=?,reward=?,cycle=? WHERE id=1",
        integer(b.handling),
        integer(b.extra),
        integer(b.reward),
        str(b.cycle),
      );
      return {};
    case "settleSupplier":
    case "settle": {
      const table =
        b.action === "settleSupplier" ? "supplierSettlements" : "settlements";
      const s = one("SELECT * FROM " + table + " WHERE id=?", str(b.id));
      ensure(s, "정산이 없습니다.");
      const allowed: Record<string, string[]> = {
        pending: ["approved", "hold"],
        hold: ["approved", "pending"],
        approved: ["paid", "hold"],
        paid: [],
      };
      ensure(
        allowed[s.status]?.includes(b.status),
        "현재 정산 상태에서 가능한 처리를 선택해 주세요.",
        409,
      );
      run("UPDATE " + table + " SET status=? WHERE id=?", b.status, s.id);
      return {};
    }
    case "broadcast": {
      // 본사 방송은 모든 가맹점 콘브리오몰에 송출하므로 참여 점포를 따로 받지 않는다.
      const { productIds } = b,
        start = datetime(b.start);
      // 하루 한 방송, 상품 20~30개, 지난 시각·판매 기간 밖 상품 금지(src/access.ts).
      checkBroadcast(productIds, start);
      const image = b.image || "/media/live.webp";
      ensure(
        /^\/media\/[a-zA-Z0-9_.-]+$/.test(image),
        "썸네일 경로를 확인해 주세요.",
      );
      const bid = id("broadcast");
      insert("broadcasts", {
        id: bid,
        // 라이브 제목은 방송일의 날짜와 요일로 정한다(예: 12월 5일 토요일).
        title: liveTitle(start),
        state: "scheduled",
        start,
        productIds: JSON.stringify(productIds),
        storeIds: ALL_STORES,
        image,
        video: "/media/sample.mp4",
        ...streamSettings(b),
      });
      for (const offer of b.offers || []) {
        ensure(
          productIds.includes(offer.productId),
          "편성한 상품만 특가를 설정할 수 있습니다.",
        );
        const p = one("SELECT * FROM products WHERE id=?", offer.productId)!;
        const price =
          offer.price == null ? p.live : integer(offer.price, 1, p.member - 1);
        insert("offers", {
          broadcastId: bid,
          productId: p.id,
          price,
          cap: offer.limit == null ? null : integer(offer.limit, 1),
        });
      }
      return { id: bid };
    }
    case "broadcastStream": {
      const show = one("SELECT * FROM broadcasts WHERE id=?", str(b.broadcastId));
      ensure(show, "방송 회차가 없습니다.", 404);
      const stream = streamSettings({ ...b, previewUrl: b.previewUrl ?? show.previewUrl });
      ensure(show.state !== "vod" || stream.provider !== "ivs" || stream.vodUrl,
        "공개된 다시보기 주소를 입력해 주세요.");
      run("UPDATE broadcasts SET provider=?,playbackUrl=?,vodUrl=?,previewUrl=? WHERE id=?",
        stream.provider, stream.playbackUrl, stream.vodUrl, stream.previewUrl, show.id);
      return {};
    }
    case "broadcastFeature": {
      const show = one("SELECT * FROM broadcasts WHERE id=?", str(b.broadcastId));
      ensure(show, "방송 회차가 없습니다.", 404);
      ensure(["scheduled", "rehearsal", "live", "paused"].includes(show.state),
        "편성 중이거나 진행 중인 방송에서 소개 상품을 바꿀 수 있습니다.", 409);
      const productId = b.productId ? str(b.productId) : "";
      ensure(!productId || JSON.parse(show.productIds).includes(productId), "회차에 편성된 상품을 선택해 주세요.");
      run("UPDATE broadcasts SET featuredProduct=? WHERE id=?", productId, show.id);
      return {};
    }
    case "broadcastState": {
      const show = one(
        "SELECT * FROM broadcasts WHERE id=?",
        str(b.broadcastId),
      );
      ensure(show, "방송 회차가 없습니다.");
      ensure(b.state !== "vod" || show.provider !== "ivs" || show.vodUrl,
        "AWS 방송을 다시보기로 공개하려면 먼저 다시보기 주소를 저장해 주세요.", 409);
      const transitions: Record<string, string[]> = {
        scheduled: ["rehearsal", "live", "ended"],
        rehearsal: ["scheduled", "live", "ended"],
        live: ["paused", "ended"],
        paused: ["live", "ended"],
        ended: ["processing", "vod"],
        processing: ["vod"],
        vod: [],
      };
      ensure(
        show.state === b.state || transitions[show.state]?.includes(b.state),
        "방송 상태 전환 순서를 확인해 주세요.",
        409,
      );
      run("UPDATE broadcasts SET state=? WHERE id=?", b.state, show.id);
      const announce = (title: string, body: string) => {
        for (const s of rows(
          "SELECT userId FROM subscriptions WHERE broadcastId=?",
          show.id,
        ))
          notice(s.userId, title, body, "#live/" + show.id);
      };
      if (b.state === "live" && !["live", "paused"].includes(show.state))
        announce(
          "라이브 시작",
          "알림 신청한 ‘" + show.title + "’ 방송이 시작됐어요.",
        );
      if (b.state === "vod" && show.state !== "vod")
        announce("다시보기 공개", "‘" + show.title + "’ 다시보기가 공개됐어요.");
      return {};
    }
    default:
      ensure(false, "지원하지 않는 요청입니다.", 404);
  }
}
