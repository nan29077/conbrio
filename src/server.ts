import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import { createReadStream, statSync, existsSync, readFileSync } from "node:fs";
import { resolve, extname, sep } from "node:path";
import { randomUUID, timingSafeEqual } from "node:crypto";
import QRCode from "qrcode";
import { rows, one, run, atomic, demo, type Row } from "./db.ts";
import { action, authorize, getUser } from "./actions.ts";
import { AppError, brand, state, ensure, orderList } from "./model.ts";
import { mallAccess, publicMall, siteAppearance } from "./mall.ts";
import { defaultFont, findFont } from "./fonts.ts";
import { chatList, createLead } from "./community.ts";
import { onboardAction } from "./onboard.ts";
import { demoSocialLogin } from "./live-access.ts";
import { allowedStores, entryStore as enteredStore } from "./access.ts";
import { drainScheduled } from "./messages.ts";
import { deliverStoreTalk } from "./store-talk.ts";
import { startSocial, completeSocial, socialReady, type Provider } from "./social.ts";

const port = Number(process.env.PORT || 3096),
  host = process.env.HOST || "127.0.0.1";
const publicDir = resolve("public");
const configuredOrigin = new URL(
  process.env.PUBLIC_BASE_URL || "http://localhost:" + port,
).origin;
const isLocalPreview = demo && ["localhost", "127.0.0.1", "[::1]"].includes(new URL(configuredOrigin).hostname);
const mobileHost =
  demo && host === "127.0.0.1" ? process.env.CONBRIO_MOBILE_HOST : undefined;
const mobileOrigin = mobileHost
  ? "http://" + mobileHost + ":" + port
  : undefined;
const pairingKey = randomUUID();
const shutdownKey = process.env.CONBRIO_STOP_TOKEN;
const types: Record<string, string> = {
  ".css": "text/css",
  ".js": "text/javascript",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".mp4": "video/mp4",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
};
const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
const sources = new Set([
  "direct",
  "storeqr",
  "bagqr",
  "kakao",
  "karrot",
  "partner",
  "referral",
  "push",
  "share",
]);
/** 고객이 들어온 가맹점(src/access.ts). 운영 계정은 null, 들어온 가맹점이 없으면 빈 문자열. */
const entryStore = enteredStore;
const cookie = (k: string, v: string, age = 2592000) =>
  k +
  "=" +
  encodeURIComponent(v) +
  "; Path=/; SameSite=Lax; HttpOnly; Max-Age=" +
  age +
  (configuredOrigin.startsWith("https:") ? "; Secure" : "");
function reply(res: ServerResponse, status: number, result: unknown) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(JSON.stringify(result));
}
async function body(req: IncomingMessage) {
  const parts: Buffer[] = [];
  let size = 0;
  for await (const p of req) {
    size += p.length;
    ensure(size <= 950000, "파일이 너무 큽니다.", 413);
    parts.push(p);
  }
  let b;
  try {
    b = JSON.parse(Buffer.concat(parts).toString());
  } catch {
    throw new AppError(400, "요청 내용을 읽지 못했습니다. 화면을 새로 고친 뒤 다시 시도해 주세요.");
  }
  ensure(
    b && typeof b === "object" && !Array.isArray(b),
    "입력 형식을 확인해 주세요.",
  );
  return b;
}
function previewOrigin(req: IncomingMessage) {
  const forwardedHost = req.headers.host;
  const ray = req.headers["cf-ray"];
  if (
    isLocalPreview &&
    ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(req.socket.remoteAddress || "") &&
    typeof forwardedHost === "string" &&
    /^[a-z0-9][a-z0-9-]{0,62}\.trycloudflare\.com$/i.test(forwardedHost) &&
    req.headers["x-forwarded-proto"] === "https" &&
    typeof ray === "string" && /^[a-f0-9]+(?:-[a-z]+)?$/i.test(ray)
  ) return "https://" + forwardedHost.toLowerCase();
  return configuredOrigin;
}
async function handle(req: IncomingMessage, res: ServerResponse) {
  try {
    const mobile = !!mobileHost && req.socket.localAddress === mobileHost;
    const origin = mobile ? mobileOrigin! : configuredOrigin;
    const shareOrigin = mobile ? origin : previewOrigin(req);
    const url = new URL(req.url || "/", origin),
      path = url.pathname,
      query = url.searchParams;
    const cookies = Object.fromEntries(
      (req.headers.cookie || "").split(";").map((c) => {
        const [k, ...v] = c.trim().split("=");
        // 깨진 쿠키 값 하나 때문에 모든 요청이 500으로 막히지 않게 한다.
        try {
          return [k, decodeURIComponent(v.join("="))];
        } catch {
          return [k, ""];
        }
      }),
    );
    res.setHeader("X-Content-Type-Options", "nosniff");
    // 다른 사이트가 콘브리오 화면을 iframe으로 감싸 클릭을 가로채지 못하게 한다(같은 출처만 허용).
    res.setHeader("X-Frame-Options", "SAMEORIGIN");
    res.setHeader("Content-Security-Policy", "frame-ancestors 'self'");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), payment=()");
    if (configuredOrigin.startsWith("https:"))
      res.setHeader("Strict-Transport-Security", "max-age=15552000");
    if (mobile) {
      ensure(
        req.headers.host === new URL(origin).host,
        "연결 주소를 확인해 주세요.",
        403,
      );
      if (path === "/mobile-pair" && req.method === "GET") {
        ensure(
          query.get("key") === pairingKey,
          "PC에서 최신 모바일 미리보기 QR을 스캔해 주세요.",
          403,
        );
        res.writeHead(303, {
          Location: "/",
          "Cache-Control": "no-store",
          "Referrer-Policy": "no-referrer",
          "Set-Cookie":
            "mobilePair=" + pairingKey + "; Path=/; HttpOnly; SameSite=Strict",
        });
        res.end();
        return;
      }
      if (req.method !== "GET" && req.method !== "HEAD") {
        ensure(
          cookies.mobilePair === pairingKey,
          "로그인과 주문을 이용하려면 PC에서 모바일 미리보기 QR을 스캔해 주세요.",
          403,
        );
      }
    }
    if (path === "/mobile-preview" && req.method === "GET") {
      ensure(
        mobileOrigin &&
          !mobile &&
          ["127.0.0.1:" + port, "localhost:" + port].includes(
            req.headers.host || "",
          ) &&
          ["127.0.0.1", "::1"].includes(req.socket.remoteAddress || ""),
        "모바일 미리보기를 PC에서 실행해 주세요.",
        403,
      );
      const pairUrl = mobileOrigin + "/mobile-pair?key=" + pairingKey;
      const qr = await QRCode.toDataURL(pairUrl, { width: 320, margin: 3 });
      res.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "Referrer-Policy": "no-referrer",
      });
      res.end(
        `<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>콘브리오 모바일 미리보기</title><link rel="stylesheet" href="/shop.css"><main style="max-width:32rem;margin:8vh auto;padding:1.25rem;text-align:center"><img src="/media/wordmark.webp" width="128" alt="콘브리오"><h1>휴대폰으로 미리보기</h1><p>PC와 같은 공유기의 Wi-Fi에 연결한 뒤 카메라로 QR을 스캔하세요. 로그인과 주문까지 시연할 수 있습니다.</p><img src="${qr}" width="260" height="260" alt="휴대폰 연결 QR"><p><a href="${esc(pairUrl)}">휴대폰 연결 링크</a></p><p>둘러보기 주소 · <a href="${esc(mobileOrigin)}">${esc(mobileOrigin)}</a></p></main></html>`,
      );
      return;
    }
    if (path === "/health" && req.method === "GET") {
      reply(res, 200, {
        service: "conbrio",
        mode: demo ? "demo" : "production",
        pid: process.pid,
        mobileOrigin,
      });
      return;
    }
    if (path === "/internal/stop" && req.method === "POST") {
      const key = req.headers["x-conbrio-stop"];
      ensure(
        shutdownKey &&
          typeof key === "string" &&
          Buffer.byteLength(key) === Buffer.byteLength(shutdownKey) &&
          timingSafeEqual(Buffer.from(key), Buffer.from(shutdownKey)) &&
          ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(
            req.socket.remoteAddress || "",
          ),
        "종료 권한이 없습니다.",
        403,
      );
      res.setHeader("Connection", "close");
      reply(res, 200, { stopping: true });
      mobileServer?.close();
      server.close(() => process.exit(0));
      setTimeout(() => {
        server.closeAllConnections();
        mobileServer?.closeAllConnections();
      }, 400).unref();
      return;
    }
    const user = getUser(cookies.sid || "");
    const authRoute = /^\/auth\/(kakao|naver)\/(start|callback)$/.exec(path);
    if (authRoute && req.method==="GET") {
      const provider=authRoute[1] as Provider;
      const callback=configuredOrigin+"/auth/"+provider+"/callback";
      const key="oauth_"+provider;
      // Provider registration and the browser-bound state cookie must share an origin.
      if(req.headers.host !== new URL(configuredOrigin).host || !socialReady(provider)){
        res.writeHead(303,{Location:"/#login/connection","Cache-Control":"no-store"});res.end();return;
      }
      if(authRoute[2]==="start"){
        const start=startSocial(provider,callback);
        res.writeHead(303,{Location:start.url,"Set-Cookie":cookie(key,start.state,600),"Cache-Control":"no-store"});
      } else {
        try {
          const result=await completeSocial(provider,callback,query,cookies[key] || "",cookies.sid || "",cookies.entry || cookies.refStore || "");
          res.writeHead(303,{Location:"/#auth-complete","Set-Cookie":[cookie(key,"",0),cookie("sid",result.token)],"Referrer-Policy":"no-referrer","Cache-Control":"no-store"});
        } catch {
          res.writeHead(303,{Location:"/#login/retry","Set-Cookie":cookie(key,"",0),"Referrer-Policy":"no-referrer","Cache-Control":"no-store"});
        }
      }
      res.end();return;
    }
    if (path === "/api/action" && req.method === "POST") {
      if (req.headers.origin) {
        // 'null' 같은 잘못된 Origin은 500이 아니라 출처 거부(403)로 처리한다.
        const from = URL.canParse(req.headers.origin) ? new URL(req.headers.origin) : null;
        ensure(from, "요청 출처를 확인해 주세요.", 403);
        ensure(
          from.origin === origin || from.origin === shareOrigin ||
            (demo &&
              ["127.0.0.1", "localhost"].includes(from.hostname) &&
              from.port === String(port)),
          "요청 출처를 확인해 주세요.",
          403,
        );
      }
      ensure(
        req.headers["content-type"]?.startsWith("application/json"),
        "JSON 요청만 가능합니다.",
        415,
      );
      const b = await body(req);
      if (b.action === "choosePickup") {
        ensure(user?.role==="customer","구매 회원 로그인이 필요합니다.",401);
        ensure(user.address || user.profileLater || !one("SELECT 1 FROM socialIdentities WHERE userId=?",user.id),"먼저 구매자 프로필을 저장해 주세요.");
        ensure(typeof b.storeId==="string" && one("SELECT id FROM stores WHERE id=?",b.storeId),"가맹점을 확인해 주세요.");
        // 가맹점 링크·QR·초대 코드로 들어온 점포만 고를 수 있다.
        ensure(allowedStores(user,cookies).includes(b.storeId),"가맹점에서 받은 링크나 QR, 초대 코드로 들어온 점포만 선택할 수 있어요.",403);
        run("UPDATE users SET favoriteStore=?,preferredPickup=?,needsPickup=0 WHERE id=?",b.storeId,b.storeId,user.id);
        res.setHeader("Set-Cookie",cookie("entry",b.storeId,7776000));
        reply(res,200,{ok:true});return;
      }
      if (b.action === "favorite" && user?.role === "customer") {
        // 단골 점포도 가맹점 링크·QR·초대 코드로 들어온 점포만 지정할 수 있다(가맹점 귀속·발송 대상 보호).
        ensure(allowedStores(user,cookies).includes(String(b.storeId || "")),"가맹점에서 받은 링크나 QR, 초대 코드로 들어온 점포만 선택할 수 있어요.",403);
      }
      if (["buyerConsent", "buyerSetup", "buyerLater"].includes(b.action)) {
        reply(res, 200, { ok: true, ...atomic(() => onboardAction(user, b)) });
        return;
      }
      if (b.action === "socialDemo") {
        // 시연용 카카오·네이버 간편로그인(앱 연결 키가 없을 때). 실제 키가 있으면 /auth/<provider>/start 를 쓴다.
        const session = atomic(() => demoSocialLogin(b, cookies.sid || "", cookies.entry || cookies.refStore || ""));
        res.setHeader("Set-Cookie", cookie("sid", session.token, 2592000));
        reply(res, 200, { ok: true });
        return;
      }
      if (["login", "signin", "signup", "logout"].includes(b.action)) {
        const session = atomic(() =>
          authorize(
            b,
            cookies.sid || "",
            cookies.entry || cookies.refStore || "",
            cookies.source || "direct",
          ),
        );
        res.setHeader(
          "Set-Cookie",
          cookie("sid", session.token, session.token ? 2592000 : 0),
        );
        reply(res, 200, { ok: true });
        return;
      }
      if (b.action === "lead" && !user) {
        ensure(demo, "운영 연동 설정이 필요합니다.", 503);
        reply(res, 200, { ok: true, ...atomic(() => createLead(undefined, b)) });
        return;
      }
      if (user?.role === "customer") {
        b.entryStore = entryStore(user, cookies);
        b.offerCode = cookies.offer || "";
      }
      const result = atomic(() => action(user, b));
      reply(res, 200, { ok: true, ...result });
      return;
    }
    ensure(
      req.method === "GET" || req.method === "HEAD",
      "허용되지 않은 요청입니다.",
      405,
    );
    if (path === "/api/state") {
      const data = state(user, query.get("store"), query.get("mall") || undefined,
        query.get("coupon") || query.get("invite") || query.get("ref") || undefined,
        query.get("preview") === "1", entryStore(user, cookies), cookies.offer || "");
      const entryStores = user && ["admin","owner"].includes(user.role) ? [] : allowedStores(user, cookies);
      reply(res, 200, {...data,entryStores,socialLogin:{kakao:socialReady("kakao"),naver:socialReady("naver")}});
      return;
    }
    if (path === "/api/chat") {
      ensure(entryStore(user, cookies) !== "", "가맹점에서 받은 링크나 QR로 들어와 주세요.", 403);
      reply(
        res,
        200,
        chatList(
          user,
          query.get("broadcast") || "",
          Math.max(0, Number(query.get("after")) || 0),
          cookies.visitor || cookies.sid || req.socket.remoteAddress || "",
        ),
      );
      return;
    }
    if (path === "/api/orders.csv") {
      ensure(
        user && ["admin", "owner"].includes(user.role),
        "운영 권한이 필요합니다.",
        403,
      );
      const owner = user.role === "owner";
      const search = query.get("q")?.trim();
      const list = orderList(
        owner ? "o.storeId=?" : "1=1",
        ...(owner ? [user.storeId] : []),
      ).filter(
        (o) =>
          (!query.get("status") || o.status === query.get("status")) &&
          (!query.get("store") || o.storeId === query.get("store")) &&
          (!search || [o.id, o.customer, o.code, o.storeName].some(value => String(value ?? "").toLowerCase().includes(search.toLowerCase()))),
      );
      const csv = (v: unknown) =>
        '"' +
        (typeof v === "string" && /^[=+@\-\t\r]/.test(v) ? "'" : "") +
        String(v ?? "").replaceAll('"', '""') +
        '"';
      // 표계산 프로그램에서 바로 읽히도록 픽업점은 이름, 상태는 운영 화면과 같은 한글로 내보낸다.
      const orderStateNames: Record<string, string> = { paid: "결제 완료", ready: "픽업 준비", picked: "수령 완료", missed: "미수령", refunded: "환불 완료" };
      // 결제시각은 한국 시각(YYYY-MM-DD HH:MM)으로 적는다.
      const koreaTime = (iso: unknown) => {
        const t = Date.parse(String(iso ?? ""));
        return Number.isFinite(t) ? new Date(t + 9 * 3600000).toISOString().slice(0, 16).replace("T", " ") : String(iso ?? "");
      };
      const head = ["결제번호", "구매회원", "픽업점", "수령일", "수령번호", "품목", "결제액", "상태", "결제시각"];
      res.writeHead(200, {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": "attachment; filename=conbrio-orders.csv",
        "Cache-Control": "no-store",
      });
      res.end(
        "﻿" +
          [
            head.map(csv).join(","),
            ...list.map((o) =>
              [
                o.id,
                o.customer,
                o.storeName || o.storeId,
                o.date,
                o.code,
                o.items.map((i: any) => i.name + " x" + i.quantity).join(" / "),
                o.total,
                orderStateNames[o.status] || o.status,
                koreaTime(o.created),
              ]
                .map(csv)
                .join(","),
            ),
          ].join("\r\n"),
      );
      return;
    }
    if (path === "/api/settlements.csv") {
      ensure(
        user && ["admin", "owner"].includes(user.role),
        "운영 권한이 필요합니다.",
        403,
      );
      const supplier = query.get("kind") === "supplier";
      ensure(
        !supplier || user.role === "admin",
        "공급사 정산은 본사에서 조회합니다.",
        403,
      );
      const records = rows(
        "SELECT * FROM " +
          (supplier ? "supplierSettlements" : "settlements") +
          (user.role === "owner" ? " WHERE storeId=?" : ""),
        ...(user.role === "owner" ? [user.storeId] : []),
      ).filter(
        (r) =>
          (!query.get("store") || r.storeId === query.get("store")) &&
          (!query.get("start") || r.date >= query.get("start")!) &&
          (!query.get("end") || r.date <= query.get("end")!),
      );
      const keys = supplier
        ? [
            "id",
            "supplier",
            "storeId",
            "date",
            "name",
            "quantity",
            "unitCost",
            "total",
            "status",
          ]
        : [
            "id",
            "storeId",
            "groupId",
            "date",
            "handling",
            "extra",
            "reward",
            "shareRate",
            "shareBase",
            "shareAmount",
            "adjustment",
            "total",
            "status",
          ];
      // 머리글·상태는 운영자가 읽는 한글로, 식별자 열(ID)은 대사용으로 그대로 둔다.
      const settlementLabels: Record<string, string> = {
        id: "정산 ID", supplier: "공급사", storeId: "점포 ID", groupId: "수령 묶음 ID", date: "수령일", name: "상품",
        quantity: "양품 수량", unitCost: "공급 단가", handling: "기본 보상", extra: "추가 결제 취급비", reward: "최초 유입 보상",
        shareRate: "가맹 배분률(%)", shareBase: "배분 기준액", shareAmount: "가맹 배분액", adjustment: "조정액", total: "정산액", status: "상태",
      };
      const settlementStates: Record<string, string> = { pending: "승인 대기", approved: "승인", hold: "보류", paid: "지급 완료" };
      const storeNames = new Map(rows("SELECT id,name FROM stores").map((x) => [x.id, x.name]));
      const csv = (v: unknown) =>
        '"' +
        (typeof v === "string" && /^[=+@\-\t\r]/.test(v) ? "'" : "") +
        String(v ?? "").replaceAll('"', '""') +
        '"';
      res.writeHead(200, {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": "attachment; filename=conbrio-settlements.csv",
        "Cache-Control": "no-store",
      });
      res.end(
        "\ufeff" +
          [
            [...keys.map((k) => settlementLabels[k] || k), "점포명"].map(csv).join(","),
            ...records.map((r) =>
              [
                ...keys.map((k) => (k === "status" ? settlementStates[r.status] || r.status : r[k])),
                storeNames.get(r.storeId) || "",
              ].map(csv).join(","),
            ),
          ].join("\r\n"),
      );
      return;
    }
    if (path === "/api/qr") {
      let target = "";
      if (query.has("code")) {
        ensure(
          user &&
            one(
              "SELECT id FROM pickupGroups WHERE code=? AND userId=?",
              query.get("code"),
              user.id,
            ),
          "내 수령번호만 조회할 수 있습니다.",
          403,
        );
        target = query.get("code")!;
      } else {
        const sid = query.get("store") || "";
        ensure(
          one("SELECT id FROM stores WHERE id=?", sid),
          "점포를 선택해 주세요.",
        );
        const u = new URL(shareOrigin);
        u.searchParams.set("store", sid);
        const mall = query.get("page") === "mall";
        if (mall) {
          ensure(publicMall(sid), "공개된 콘브리오몰이 없습니다.", 404);
          u.searchParams.set("mall", sid);
        }
        u.searchParams.set(
          "source",
          sources.has(query.get("source") || "")
            ? query.get("source")!
            : "storeqr",
        );
        const invite = (query.get("invite") || "").toUpperCase();
        // 쿠폰·추천 링크 QR: 이 점포에서 유효한 코드만 싣는다. 할인 쿠폰은 coupon, 그 밖은 invite.
        if (invite && mallAccess(sid, invite))
          u.searchParams.set(
            one("SELECT kind FROM coupons WHERE code=?", invite)?.kind === "discount"
              ? "coupon"
              : "invite",
            invite,
          );
        const page = query.get("page") || "shop";
        const [kind, entity] = page.split("/");
        if (
          page === "shop" ||
          (kind === "live" &&
            entity &&
            one("SELECT id FROM broadcasts WHERE id=?", entity)) ||
          (kind === "product" &&
            entity &&
            one(
              "SELECT productId FROM allocations WHERE storeId=? AND productId=?",
              sid,
              entity,
            ))
        )
          u.hash = page;
        target = u.href;
      }
      const svg = await QRCode.toString(target, { type: "svg", margin: 2 });
      res.writeHead(200, {
        "Content-Type": "image/svg+xml",
        "Cache-Control": "no-store",
      });
      res.end(svg);
      return;
    }
    if (path === "/") {
      const sid = query.get("mall") || query.get("store") || "",
        shop = one("SELECT * FROM stores WHERE id=?", sid);
      if (demo && req.method === "GET") {
        const visitor = cookies.visitor || randomUUID(),
          source = query.get("source") || "direct",
          seen = cookies.source || "";
        const attrs = [cookie("visitor", visitor)];
        if (!seen || seen === "direct") {
          attrs.push(cookie("source", sources.has(source) ? source : "direct"));
          if (shop) attrs.push(cookie("refStore", sid));
        }
        run(
          "INSERT OR IGNORE INTO visits VALUES (?,?,?)",
          visitor,
          shop?.id || "unjeong",
          sources.has(source) ? source : "direct",
        );
        res.setHeader("Set-Cookie", attrs);
      }
      if (shop && req.method === "GET") {
        // 가맹점 링크·QR로 들어온 기록: 이 가맹점의 폐쇄몰·라이브를 보고 구매할 수 있다.
        const prev = res.getHeader("Set-Cookie");
        // 쿠폰·추천 링크로 들어오면 그 점포에서 할인가를 볼 수 있다. 코드는 사용할 때마다 다시 검증한다.
        const offer = (query.get("coupon") || query.get("invite") || query.get("ref") || "").trim().toUpperCase();
        res.setHeader("Set-Cookie", [
          ...(Array.isArray(prev) ? prev : prev ? [String(prev)] : []),
          cookie("entry", String(shop.id), 7776000),
          ...(offer && mallAccess(String(shop.id), offer) ? [cookie("offer", offer)] : []),
        ]);
      }
      const share = new URL(shareOrigin);
      for (const k of ["store", "mall", "source", "broadcast", "product", "catalog"])
        if (query.get(k))
          share.searchParams.set(k, query.get(k)!.slice(0, 100));
      const entity = query.get("product")
        ? one(
            "SELECT name AS title FROM products WHERE id=?",
            query.get("product"),
          )
        : query.get("broadcast")
          ? one(
              "SELECT title FROM broadcasts WHERE id=? AND state!='rehearsal'",
              query.get("broadcast"),
            )
          : null;
      const appearance = siteAppearance();
      const title =
        brand.name +
        " · " +
        (entity?.title ||
          (shop ? shop.name + " 오늘의 공동구매" : appearance.slogan || brand.slogan));
      const desc =
        "본사 라이브와 제철 공동구매를 한곳에서. " +
        (shop ? shop.name : "우리 동네 픽업점") +
        "에서 편하게 찾아가세요.";
      const font = findFont(appearance.font) || defaultFont;
      const html = readFileSync(resolve(publicDir, "index.html"), "utf8")
        .replaceAll("{{title}}", () => esc(title))
        .replaceAll("{{description}}", () => esc(desc))
        .replaceAll("{{origin}}", esc(shareOrigin))
        .replaceAll("{{url}}", () => esc(share.href))
        .replaceAll("{{brand}}", () => esc(brand.name))
        .replaceAll("{{color}}", brand.color)
        .replaceAll("{{slogan}}", () => esc(appearance.slogan || brand.slogan))
        .replaceAll("{{font}}", font.id)
        .replaceAll("{{buildingStyle}}", appearance.buildingStyle)
        .replaceAll("{{fontFile}}", font.file)
        .replaceAll("{{logo}}", esc(brand.logo));
      res.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-cache",
      });
      res.end(req.method === "HEAD" ? undefined : html);
      return;
    }
    let decoded = "";
    try {
      decoded = decodeURIComponent(path);
    } catch {
      throw new AppError(404, "페이지를 찾을 수 없습니다.");
    }
    const asset = resolve(publicDir, "." + decoded);
    ensure(
      asset.startsWith(publicDir + sep) &&
        types[extname(asset)] &&
        existsSync(asset),
      "페이지를 찾을 수 없습니다.",
      404,
    );
    const stats = statSync(asset);
    ensure(stats.isFile(), "파일을 찾을 수 없습니다.", 404);
    const range = req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
    const start = range ? Number(range[1]) : 0,
      end =
        range && range[2]
          ? Math.min(stats.size - 1, Number(range[2]))
          : stats.size - 1;
    ensure(start <= end && start >= 0, "요청한 범위를 확인해 주세요.", 416);
    res.writeHead(range ? 206 : 200, {
      "Content-Type": types[extname(asset)],
      "Accept-Ranges": "bytes",
      "Content-Length": end - start + 1,
      ...(range
        ? { "Content-Range": "bytes " + start + "-" + end + "/" + stats.size }
        : {}),
    });
    if (req.method === "HEAD") {
      res.end();
      return;
    }
    createReadStream(asset, { start, end })
      .on("error", () => res.destroy())
      .pipe(res);
  } catch (e) {
    if (!(e instanceof AppError)) console.error(e);
    if (!res.headersSent)
      reply(res, e instanceof AppError ? e.status : 500, {
        error:
          e instanceof AppError ? e.message : "처리 중 오류가 발생했습니다.",
      });
    else res.end();
  }
}
const server = createServer(handle);
const mobileServer = mobileHost ? createServer(handle) : undefined;
if (mobileServer) {
  mobileServer.on("error", (e) => {
    console.error("모바일 미리보기 시작 실패", e.message);
    process.exit(1);
  });
  mobileServer.listen(port, mobileHost);
}
server.on("error", (e) => {
  console.error("서버 시작 실패", e.message);
  process.exit(1);
});
server.listen(port, host, () =>
  console.log(
    "콘브리오 " + (demo ? "시연" : "운영") + " · http://" + host + ":" + port,
  ),
);
if (demo)
  setInterval(() => {
    try {
      atomic(drainScheduled);
    } catch (e) {
      console.error("예약 처리 실패", e);
    }
  }, 15000).unref();
else {
  let working=false;
  setInterval(async ()=>{
    if (working) return;
    working=true;
    try { await deliverStoreTalk(); }
    catch { console.error("매장 메시지 큐 처리 실패"); }
    finally { working=false; }
  },1000).unref();
}
