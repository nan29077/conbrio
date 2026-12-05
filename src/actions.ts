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
  type Row,
} from "./db.ts";
import { ensure, str, integer, dateValue, datetime, scoped } from "./model.ts";
import { buy, procure, receive, fulfill, refund } from "./commerce.ts";
import { campaign, retry } from "./messages.ts";
import { communityAction } from "./community.ts";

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
  return member ? { code: member.code, storeId: "" } : false;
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
    "SELECT u.* FROM users u JOIN sessions s ON s.userId=u.id WHERE s.token=? AND expires>? AND disabled=0",
    sha(token),
    Date.now(),
  );
}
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
  ensure(demo, "시연 로그인은 로컬 시연 환경에서 이용할 수 있습니다.", 403);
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
      const hash = scryptSync(
        b.password,
        credential?.salt || "conbrio-local-account",
        64,
      );
      ensure(
        credential &&
          timingSafeEqual(hash, Buffer.from(credential.hash, "hex")),
        "아이디 또는 비밀번호를 확인해 주세요.",
        401,
      );
      uid = credential.userId;
    } else {
      ensure(!credential, "이미 사용 중인 아이디입니다.", 409);
      const code = b.code?.trim();
      const invited = code ? invitation(code) : false;
      ensure(!code || invited, "유효한 초대 코드를 확인해 주세요.");
      const sid =
        (invited && invited.storeId) || b.storeId || visitorStore || "unjeong";
      ensure(
        one("SELECT id FROM stores WHERE id=?", sid),
        "픽업점을 확인해 주세요.",
      );
      uid = addUser(
        str(b.name, 35),
        "customer",
        sid,
        !!code,
        source || "direct",
      );
      run(
        "UPDATE users SET refStore=? WHERE id=?",
        (invited && invited.storeId) || visitorStore || sid,
        uid,
      );
      if (invited) recordInvite(invited, uid);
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
    live < member && member <= regular,
    "라이브 특가 < 회원가 ≤ 일반가로 설정해 주세요.",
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
  run(
    "INSERT INTO allocations(productId,storeId,date,stock,enabled) VALUES(?,?,?,?,?) ON CONFLICT(productId,storeId,date) DO UPDATE SET stock=excluded.stock,enabled=excluded.enabled",
    pid,
    sid,
    date,
    integer(b.stock),
    b.enabled === false ? 0 : 1,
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
    `INSERT INTO stores VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,region=excluded.region,address=excluded.address,hours=excluded.hours,type=excluded.type,phone=excluded.phone`,
    sid,
    take("name", true),
    take("region", true),
    take("address"),
    take("hours"),
    take("type", true),
    take("phone"),
  );
  return { id: sid };
}
export function action(user: Row | undefined, b: Row): any {
  ensure(user, "로그인이 필요합니다.", 401);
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
      return {};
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
    case "preferences":
      for (const k of ["marketing", "kakao", "push", "device"])
        if (typeof b[k] === "boolean" && Number(user[k]) !== +b[k]) {
          run("UPDATE users SET " + k + "=? WHERE id=?", +b[k], uid);
          insert("consentHistory", {
            userId: uid,
            channel: k,
            enabled: +b[k],
            created: new Date().toISOString(),
          });
        }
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
    case "restock":
      ensure(
        one("SELECT id FROM products WHERE id=?", str(b.productId)),
        "상품이 없습니다.",
      );
      run("INSERT OR IGNORE INTO restocks VALUES(?,?)", uid, b.productId);
      return {};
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
      const { storeIds, productIds } = b,
        start = datetime(b.start);
      ensure(
        Array.isArray(storeIds) &&
          storeIds.length &&
          storeIds.every((s) =>
            one("SELECT id FROM stores WHERE id=?", str(s)),
          ),
        "참여 점포를 선택해 주세요.",
      );
      ensure(
        Array.isArray(productIds) &&
          productIds.length &&
          productIds.every((p) =>
            one("SELECT id FROM products WHERE id=?", str(p)),
          ),
        "방송 상품을 선택해 주세요.",
      );
      const startDay = new Date(Date.parse(start) + 9 * 3600000)
        .toISOString()
        .slice(0, 10);
      const count = rows("SELECT start FROM broadcasts").filter(
        (x) =>
          new Date(Date.parse(x.start) + 9 * 3600000)
            .toISOString()
            .slice(0, 10) === startDay,
      ).length;
      ensure(count < 2, "하루 최대 두 회차를 편성할 수 있습니다.", 409);
      const image = b.image || "/media/live.webp";
      ensure(
        /^\/media\/[a-zA-Z0-9_.-]+$/.test(image),
        "썸네일 경로를 확인해 주세요.",
      );
      const bid = id("broadcast");
      insert("broadcasts", {
        id: bid,
        title: str(b.title),
        state: "scheduled",
        start,
        productIds: JSON.stringify(productIds),
        storeIds: JSON.stringify(storeIds),
        image,
        video: "/media/sample.mp4",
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
    case "broadcastState": {
      const show = one(
        "SELECT * FROM broadcasts WHERE id=?",
        str(b.broadcastId),
      );
      ensure(show, "방송 회차가 없습니다.");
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
