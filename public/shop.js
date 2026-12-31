import { requestKey } from "./request-key.js";
import { nearbyPage, bindNearby } from "./nearby.js";
import { bindFloorMotion, buildingHome, buildingFloor, buildingNav } from "./building.js";
import { mallPage, bindMall } from "./mall.js";
import { startLiveDock, syncLiveDock } from "./live-dock.js";
import { watchGate } from "./live-gate.js";
import { lobbyMarkup } from "./live-lobby.js";
import { mountBrioLive } from "./brio-live.js";
import "./visible-viewport.js";
import { showOnboard, closeOnboard } from "./onboard.js";
import { loginGallery, bindLoginGallery } from "./login-gallery.js";
import { buyerAppeal, buyerExtras } from "./appeal.js";
import { kindChips } from "./kinds.js";
import { gbCard, gbToolbar, gbGridClass, bindGroupbuy } from "./groupbuy.js";
import "./live-stage.js";
import { patchLive, watchMarkup } from "./live-watch.js";
import { disposeStream, mountStream, streamMarkup } from "./stream-player.js";
import {
  bindPageDots,
  floatingActions,
  franchise,
  franchiseNav,
  inquiryPage,
  menuButton,
  openChapter,
} from "./portal.js";
const root = document.querySelector("#app");
const dialog = document.querySelector("#dialog");
const toastBox = document.querySelector("#toast");
let data,
  serial = 0,
  currentFilter = "all",
  toastTimer,
  busy = false,
  detailQty = 1;
const params = new URLSearchParams(location.search);
const initialInvite = params.get("invite") || "";
const mallId = params.get("mall") || "";
const mallCode = params.get("coupon") || initialInvite || params.get("ref") || "";
const source = params.get("source") || "";
const firstStore = params.get("store");
let selectedStore = firstStore || read("pickup", "");
let route = "";
function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem("conbrio:" + key)) ?? fallback;
  } catch {
    return fallback;
  }
}
function save(key, value) {
  try {
    localStorage.setItem("conbrio:" + key, JSON.stringify(value));
  } catch {
    /* Some browsers restrict storage. */
  }
}
function esc(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
}
const money = (n) => `${Number(n || 0).toLocaleString("ko-KR")}원`;
// 결제 건 ID(order-<UUID>)는 화면에서 앞 8자리만 대문자로 보여 준다. 검색·CSV에는 전체 ID가 남는다.
const orderNo = (id) =>
  String(id ?? "").replace(/^order-([0-9a-f]{8})-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, (_, head) => head.toUpperCase());
const dateLabel = (value) => {
  if (!value) return "일정 확인 중";
  const dt = new Date(value.length === 10 ? `${value}T12:00:00+09:00` : value);
  return Number.isNaN(dt.getTime())
    ? "일정 확인 중"
    : dt.toLocaleDateString("ko-KR", {
        month: "short",
        day: "numeric",
        weekday: "short",
        timeZone: "Asia/Seoul",
      });
};
const timeLabel = (value) =>
  value && !Number.isNaN(Date.parse(value))
    ? `${dateLabel(value)} ${new Date(value).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Seoul", hour12: false })}`
    : "시간 확인 중";
const imageUrl = (url, fallback = "/media/mark.svg") =>
  typeof url === "string" &&
  (/^\/(?!\/)/.test(url) ||
    /^https:\/\//.test(url) ||
    /^data:image\/(jpeg|png|webp);base64,/.test(url))
    ? esc(url)
    : fallback;
const icons = {
  home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
  shop: '<path d="m4 8 2-5h12l2 5m-17 0h18l-2 12H5L3 8Zm6 3v5m6-5v5"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  live: '<rect x="3" y="6" width="18" height="14" rx="3"/><path d="m8 2 4 4 4-4m-6 8 5 3-5 3z"/>',
  bag: '<path d="M5 7h14l1 14H4L5 7Z"/><path d="M9 9V6a3 3 0 0 1 6 0v3"/>',
  cart: '<path d="M2 3h3l2.5 12h11l2-8H6"/><circle cx="9" cy="20" r="1"/><circle cx="18" cy="20" r="1"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.4"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
  chevron: '<path d="m9 5 7 7-7 7"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  back: '<path d="m15 5-7 7 7 7"/>',
  play: '<path d="m8 4 12 8-12 8z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
  calendar:
    '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v5m10-5v5M3 11h18"/>',
  chat: '<path d="M21 11a8.7 8.7 0 0 1-9 9c-1 0-2-.1-3-.5L3 21l1.7-5.1A9 9 0 1 1 21 11Z"/><path d="M8 11h.1m3.9 0h.1m3.9 0h.1"/>',
  close: '<path d="m5 5 14 14M19 5 5 19"/>',
  bell: '<path d="M5 16c2-2 2-4 2-7a5 5 0 0 1 10 0c0 3 0 5 2 7l1 2H4l1-2Zm5 4a2 2 0 0 0 4 0"/>',
  share: '<path d="M12 15V2m-5 5 5-5 5 5M5 12v8h14v-8"/>',
  box: '<path d="m3 7 9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5m-9 5v10"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  settings:
    '<path d="M3 6h18M3 18h18"/><circle cx="8" cy="6" r="3"/><circle cx="16" cy="18" r="3"/>',
  leaf: '<path d="M20 3C9 2 3 8 5 15s14 5 15-12ZM4 21l11-12"/>',
  plus: '<path d="M12 4v16M4 12h16"/>',
  heart:
    '<path d="M12 20s-7-4.4-9-9a4.8 4.8 0 0 1 9-3 4.8 4.8 0 0 1 9 3c-2 4.6-9 9-9 9Z"/>',
  send: '<path d="m3 11 18-8-8 18-2-8-8-2Z"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.6 2.6 0 0 1 5 .9c0 1.7-2.5 2.2-2.5 3.6M12 17h.01"/>',
};
function icon(name, size = 20) {
  return `<svg aria-hidden="true" width="${Number(size) || 20}" height="${Number(size) || 20}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icons[name] || icons.grid}</svg>`;
}
function toast(message) {
  toastBox.textContent = message;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toastBox.textContent = ""), 3400);
}
async function api(path, options = {}) {
  const res = await fetch(path, {
    credentials: "same-origin",
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });
  const value = await res.json();
  if (!res.ok) {
    const error = new Error(
      value.error || "요청을 처리하지 못했습니다. 다시 시도해 주세요.",
    );
    error.status = res.status;
    throw error;
  }
  return value;
}
const post = (path, body) =>
  api(path, { method: "POST", body: JSON.stringify(body) });
const action = (name, fields = {}) =>
  post("/api/action", { action: name, ...fields });
function closeModal() {
  if (dialog.open) dialog.close();
}
function modal(title, html) {
  if (dialog.open) dialog.close();
  dialog.className = "shop-dialog";
  dialog.setAttribute("aria-labelledby", "modal-title");
  dialog.innerHTML = `<div class="dialog-head"><h2 id="modal-title">${esc(title)}</h2><button class="ib" type="button" data-close-dialog aria-label="닫기">${icon("close")}</button></div><div class="dialog-body">${html}</div>`;
  dialog.showModal();
  dialog.querySelector("[data-close-dialog]").onclick = closeModal;
}
dialog.addEventListener("close", () => {
  root.querySelector(".menu-toggle")?.setAttribute("aria-expanded", "false");
});
matchMedia("(min-width: 831px)").addEventListener("change", (e) => {
  if (e.matches && dialog.classList.contains("nav-drawer")) closeModal();
  if (root.querySelector(".brio-house")) render();
});
dialog.addEventListener("click", (e) => {
  if (e.target === dialog) {
    const r = dialog.getBoundingClientRect();
    if (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    )
      closeModal();
  }
});
function go(hash) {
  const next = "#" + String(hash || "home").replace(/^#/, "");
  closeModal();
  if (location.hash === next) refresh();
  else location.hash = next;
}
const store = () =>
  data.stores.find((s) => s.id === data.storeId) || data.stores[0] || {};
const findProduct = (id) => data.products.find((p) => p.id === id);
const findBroadcast = (id) => data.broadcasts.find((b) => b.id === id);
// 가맹점 링크·QR·초대 코드로 들어온 점포(서버 계산). 고객은 이 점포들 사이에서만 바꿀 수 있다.
const enteredStores = () =>
  data.stores.filter((s) => (data.entryStores || []).includes(s.id));
const cartKey = (userId = data.user?.id || "guest", storeId = data.storeId) =>
  `cart:${userId}:${storeId}${mallId ? ":mall" : ""}`;
const cart = () => read(cartKey(), []);
const itemKey = (item) => JSON.stringify([item.productId, item.date]);
function writeCart(items) {
  save(cartKey(), items);
  save(cartKey() + ":attempt", null);
  save(cartKey() + ":quote", null);
  syncBag();
}
const quantity = () => cart().reduce((n, i) => n + i.quantity, 0);
const unread = () => (data.notices || []).filter((n) => !n.read).length;
const wished = (id) => (data.wishes || []).includes(id);
function wishButton(p, large = false) {
  const on = wished(p.id);
  return `<button type="button" class="${large ? "btn" : "wish"}${on ? " on" : ""}" data-shop="wish" data-id="${esc(p.id)}" aria-pressed="${on}" aria-label="${esc(p.name)} ${on ? "찜 해제" : "찜하기"}">${icon("heart", large ? 16 : 18)}${large ? (on ? "찜한 상품" : "찜하기") : ""}</button>`;
}
function bagContents(count) {
  return icon("bag") + (count ? `<span class="qty-badge" aria-hidden="true">${count > 99 ? "99+" : count}</span>` : "");
}
function bagLink(className) {
  const count = quantity();
  return `<a class="${className}" data-cart-link href="#cart" aria-label="장바구니 ${count}개">${bagContents(count)}</a>`;
}
function syncBag() {
  const count = quantity();
  for (const bag of root.querySelectorAll("[data-cart-link]")) {
    bag.setAttribute("aria-label", `장바구니 ${count}개`);
    bag.innerHTML = bagContents(count);
  }
  keepLive();
}
window.addEventListener("storage", event => {
  if (!data || (event.key !== null && event.key !== "conbrio:" + cartKey())) return;
  syncBag();
  if (pagePart() !== "cart") return;
  if (busy) cartChanged = true;
  else render();
});
let cartChanged = false;
const shopNav = [
  ["home", "home", "홈"],
  ["shop", "grid", "오늘의 공구"],
  ["live", "live", "라이브"],
  ["orders", "bag", "픽업·주문"],
  ["my", "user", "마이"],
];
const stateName = {
  scheduled: "방송 예정",
  live: "생방송 중",
  ended: "방송 종료",
  vod: "다시보기",
  paused: "잠시 중단",
  rehearsal: "리허설",
  processing: "VOD 준비 중",
};
// 예정 시각이 지났는데 아직 시작 전인 회차는 "곧 시작"으로 보여 준다.
const showState = (b) =>
  ["scheduled", "rehearsal"].includes(b.state) && Date.parse(b.start) <= Date.now() ? "곧 시작" : stateName[b.state] || "";
const statusName = {
  paid: "입고 대기",
  ready: "픽업 준비 완료",
  picked: "수령 완료",
  missed: "미수령",
  refunded: "환불 완료",
};
const priceName = {
  regular: "일반가",
  member: "회원 공구가",
  live: "라이브 특가",
};
const pagePart = () => route.split("/")[0] || "home";
const topNav = [
  ["home", "홈"],
  ["shop", "오늘의 공구"],
  ["live", "본사 LIVE"],
  ["regular", "상시 상품"],
  ["stores", "픽업점 찾기"],
  ["story", "콘브리오 소개"],
  ["orders", "픽업·주문"],
];
function nav(active, mobile = false) {
  const items = mobile
    ? shopNav
    : topNav.map(([key, label]) => [key, "", label]);
  return items
    .filter(([key]) => !(mallId && key === "stores"))
    .map(
      ([key, im, label]) =>
        `<a class="${key === active ? "on" : ""}" ${key === active ? 'aria-current="page"' : ""} href="#${key}">${mobile ? icon(im, 21) : ""}${label}</a>`,
    )
    .join("");
}
function brand() {
  return `<a href="/" class="brand" aria-label="${esc(data.brand.name)} 홈"><img class="wordmark" src="${imageUrl(data.brand.wordmark || "/media/wordmark.webp")}" alt="${esc(data.brand.name)} CON BRIO"></a>`;
}
function shell(body) {
  const active = pagePart() === "product" ? "shop" : pagePart();
  if (pagePart() === "login") {
    const label = route === "login/register" ? "회원가입 양식" : "로그인 양식";
    return `<div class="shop account-view"><header class="site-head"><div class="wrap head-row">${menuButton()}${brand()}<button class="account-jump" type="button" data-shop="account-fields">${label} ↓</button></div></header><div class="wrap main-area">${body}</div></div>`;
  }
  const pickupControl = mallId || active==="mall-stores" ? "" : `<button class="place" type="button" data-shop="stores" aria-label="내 픽업점 선택">${icon("pin",16)}<span>${placeName(store().name || "픽업점 선택")}</span>${icon("down",13)}</button>`;
  return `<div class="shop"><header class="site-head"><div class="wrap head-row">${menuButton()}${brand()}<nav class="desk-nav" aria-label="주요 메뉴">${nav(active)}</nav><div class="head-acts">${pickupControl}<button class="ib" data-shop="search" aria-label="상품 검색">${icon("search")}</button>${data.user ? `<a class="ib" href="#inbox" aria-label="알림함 ${unread()}개 새 알림">${icon("bell")}${unread() ? `<span class="qty-badge">${unread()}</span>` : ""}</a>` : ""}${bagLink("ib")}<a class="ib account" href="#my" aria-label="마이페이지">${icon("user")}</a></div></div></header><div class="${pagePart() === "home" ? "home-sections" : "wrap main-area"}">${body}</div><footer class="footer"><div class="wrap foot-inner"><div>${brand()}<p>${esc(data.brand.slogan || "함께 담고, 동네에서 만나요.")}</p></div><div>${esc(store().name)} · ${esc(store().hours || "수령 시간은 점포별 안내")}<br><a href="#help">고객센터 · 자주 묻는 질문</a> · <button class="text-link" data-shop="ticket">1:1 문의</button> · <button class="text-link" data-shop="share">콘브리오 공유하기</button><br><a href="#entry">건물 전체 보기</a> · <a href="#franchise">가맹점 안내</a> · <a href="#terms">이용약관</a> · <a href="#privacy"><strong>개인정보처리방침</strong></a></div></div></footer><div class="mobile-dock${mallId ? " mall-navigation" : ""}">${mallId ? `<aside class="float-actions mall-float" aria-label="본사 라이브"></aside>` : floatingActions()}<nav class="bottom-nav" aria-label="모바일 메뉴">${nav(active, true)}</nav></div></div>`;
}
function page(title, lead, body, narrow = false) {
  return `<section class="subpage${narrow ? " narrow" : ""}"><a class="crumb" href="#home">${icon("back", 14)}홈</a><div class="page-head"><h1 class="page-title">${esc(title)}</h1>${lead ? `<p class="page-lead">${esc(lead)}</p>` : ""}</div>${body}</section>`;
}
const btn = (label, act, attrs = "", primary = false) =>
  `<button type="button" class="btn${primary ? " primary" : ""}" data-shop="${act}" ${attrs}>${label}</button>`;
const link = (label, hash, primary = false) =>
  `<a class="btn${primary ? " primary" : ""}" href="#${esc(hash)}">${label}</a>`;
// 좁은 휴대폰 화면에서는 지역명(앞 단어)을 숨기고 점포명만 보이도록 나눈다. 예: 운정 산내점 → 산내점
const placeName = (name) => {
  const cut = String(name).lastIndexOf(" ");
  return cut > 0 ? `<i class="place-pre">${esc(name.slice(0, cut + 1))}</i>${esc(name.slice(cut + 1))}` : esc(name);
};
const more = (label, hash) =>
  `<a class="more" href="#${esc(hash)}">${esc(label)}${icon("chevron", 16)}</a>`;
const sectionTop = (title, sub = "", tail = "") =>
  `<div class="section-top"><div><h2>${esc(title)}</h2>${sub ? `<p>${esc(sub)}</p>` : ""}</div>${tail}</div>`;
function empty(title, info = "", next = "") {
  return `<div class="panel empty"><img src="/media/avatar-19.webp" alt="" loading="lazy"><h3>${esc(title)}</h3>${info ? `<p class="meta">${esc(info)}</p>` : ""}${next}</div>`;
}
const stockFor = (p, date) => Number(p?.stocks?.[date] ?? p?.stock ?? 0);
function isOpen(p) {
  return p.stock > 0 && (!p.deadline || Date.parse(p.deadline) > Date.now());
}
function productPriceLabel(p) {
  if (data.mall && p.priceType === "member") return "몰 할인가";
  if (data.mall && p.priceType === "regular") return "정가";
  return priceName[p.priceType] || "";
}
function productCard(p) {
  return gbCard(p, { esc, money, imageUrl, icon, isOpen, dateLabel, today: koreaDay(), wishButton, priceLabel: productPriceLabel, quick: !data.mall?.preview, mall: !!data.mall, href: productHref(p.id) });
}
function extraPickupDate() {
  const parts = route.split("/");
  const date = parts[0] === "extra" ? parts[1] : parts[0] === "product" ? parts[2] : "";
  return /^\d{4}-\d{2}-\d{2}$/.test(date || "") ? date : "";
}
function productHref(id) {
  const date = extraPickupDate();
  return "#product/" + encodeURIComponent(id) + (date ? "/" + date + "/" + encodeURIComponent(data.storeId) : "");
}
function openPickupShopping(storeId, date) {
  const destination = new URL(location.href);
  if (storeId !== data.storeId || (!mallId && params.get("store") !== storeId)) {
    destination.search = new URLSearchParams({ store: storeId }).toString();
  }
  destination.hash = "extra/" + date + "/" + encodeURIComponent(storeId);
  if (destination.search !== location.search) location.assign(destination.href);
  else if (storeId !== data.storeId) {
    history.pushState(null, "", destination.href);
    location.reload();
  } else go(destination.hash);
}
const grid = (items) =>
  items.length
    ? `<div class="${gbGridClass()}">${items.map(productCard).join("")}</div>`
    : empty(
        "이 점포에 등록된 상품이 없습니다.",
        "다른 픽업점을 선택해 보세요.",
        btn("픽업점 선택", "stores"),
      );
// 목록 화면: 개수·카드형/리스트형 전환 + 상품 목록.
const catalog = (items, label = "상품") => (items.length ? gbToolbar(items.length, label) : "") + grid(items);
function bestBroadcast() {
  return (
    data.broadcasts.find((b) => b.state === "live") ||
    data.broadcasts.find((b) => b.state === "scheduled") ||
    data.broadcasts[0]
  );
}
function koreaDay(value = Date.now()) {
  return new Date(new Date(value).getTime() + 9 * 3600000)
    .toISOString()
    .slice(0, 10);
}
function shoppingDay(day) {
  return data.products.filter(
    (p) =>
      p.category === "daily" &&
      p.saleStart <= day &&
      koreaDay(p.deadline) >= day,
  );
}
function dateBar(selected, kind = "") {
  const days = Array.from({ length: 7 }, (_, i) =>
    new Date(Date.parse(selected + "T00:00:00Z") + (i - 3) * 86400000)
      .toISOString()
      .slice(0, 10),
  );
  return `<nav class="date-bar" aria-label="공구 판매일 선택">${days
    .map((day) => {
      const weekday = new Date(day + "T12:00:00+09:00").toLocaleDateString(
        "ko-KR",
        { weekday: "short", timeZone: "Asia/Seoul" },
      );
      return `<a href="#shop/day/${day}${kind ? "/" + encodeURIComponent(kind) : ""}" aria-label="${dateLabel(day)} 공구" ${day === selected ? 'aria-current="date"' : ""}><small>${day === koreaDay() ? "오늘" : weekday}</small><strong>${Number(day.slice(8))}</strong></a>`;
    })
    .join("")}</nav>`;
}
function dailyPage(arg, inBuilding = false) {
  const today = koreaDay(),
    daily = data.products.filter((p) => p.category === "daily");
  const past = arg === "past",
    raw = route.split("/")[2] || today;
  const valid =
    /^\d{4}-\d{2}-\d{2}$/.test(raw) &&
    Number.isFinite(Date.parse(raw)) &&
    new Date(raw).toISOString().slice(0, 10) === raw;
  const day = valid ? raw : today;
  const tabs = `<nav class="market-tabs" aria-label="공구 목록"><a href="#shop" ${!past ? 'aria-current="page"' : ""}>날짜별 공구</a><a href="#shop/past" ${past ? 'aria-current="page"' : ""}>지난 공구</a></nav>`;
  if (past) {
    const ended = daily.filter((p) => p.saleStart <= today && !isOpen(p));
    const dates = [...new Set(ended.map((p) => p.saleStart))].sort().reverse();
    return page(
      "지난 공구",
      store().name + "에서 판매를 마친 공동구매입니다.",
      tabs +
        (dates
          .map(
            (d) =>
              `<section class="archive-group"><h2>${dateLabel(d)} 시작 공구</h2>${grid(ended.filter((p) => p.saleStart === d))}</section>`,
          )
          .join("") ||
          empty(
            "마감된 공구가 없습니다.",
            "",
            link("오늘의 공구 보기", "shop"),
          )),
    );
  }
  const items = shoppingDay(day);
  if (inBuilding) {
    const kinds = [...new Set([...(data.kinds || []), ...daily.map(p => p.kind || "기타")])];
    const selected = kinds.find(k => encodeURIComponent(k) === route.split("/")[3]) || "";
    const shown = selected ? items.filter(p => (p.kind || "기타") === selected) : items;
    const suffix = selected ? "/" + encodeURIComponent(selected) : "";
    const calendar = `<section class="brio-calendar"><div class="brio-section-head"><h2>${day.slice(0,4)}년 ${Number(day.slice(5,7))}월</h2><div><a href="#shop/day/${today}${suffix}">오늘</a><label>날짜 선택 <input type="date" aria-label="공구 판매일 직접 선택" data-sale-date data-kind-suffix="${esc(suffix)}" value="${day}"></label></div></div>${dateBar(day,selected)}</section>`;
    if (data.gate) return calendar + floorAccess("market");
    // 카테고리 칩: 이 판매일에 상품이 있는 분류만 개수와 함께 보여준다.
    const counted = (k) => (k ? items.filter(p => (p.kind || "기타") === k).length : items.length);
    const filters = ["", ...kinds].filter(k => !k || k === selected || counted(k)).map(k => `<a href="#shop/day/${day}${k ? "/" + encodeURIComponent(k) : ""}" ${k===selected?'aria-current="true"':""}>${esc(k || "전체")} <small>${counted(k)}</small></a>`).join("");
    return calendar + `<nav class="brio-kinds" aria-label="상품 카테고리">${filters}</nav><div class="brio-section-head"><div><small>${esc(store().name)} · 판매일 기준</small><h2>${dateLabel(day)} ${esc(selected || "전체 상품")}</h2></div></div>`
      + (shown.length ? catalog(shown) : empty("이 조건의 공구가 없습니다.", "다른 판매일이나 카테고리를 선택해 보세요.", link("전체 상품 보기","shop/day/"+day)))
      + '<a class="brio-text-link" href="#shop/past">지난 공구 모아보기 →</a>';
  }
  return page(
    "오늘의 공구",
    store().name + "의 공동구매를 판매일별로 살펴보세요.",
    tabs +
      `<section class="calendar-box"><div class="calendar-heading"><h2>${day.slice(0, 4)}년 ${Number(day.slice(5, 7))}월</h2><label>날짜 선택 <input type="date" aria-label="공구 판매일 직접 선택" data-sale-date value="${day}"></label></div>${dateBar(day)}</section>` +
      sectionTop(dateLabel(day) + " 공구", items.length + "개 상품") +
      (items.length
        ? `<div data-kind-scope>${kindChips(items, data.kinds)}${catalog(items)}</div>`
        : empty(
            "이 날짜에 등록된 공구가 없습니다.",
            "다른 판매일을 선택하거나 지난 공구를 살펴보세요.",
            link("지난 공구 보기", "shop/past"),
          )),
  );
}
function pickupSteps() {
  return `<ol class="pickup-steps"><li><strong>오늘의 공구에서 고르고</strong><span>구성과 마감 시간을 보고 필요한 만큼 담으세요.</span></li><li><strong>우리 동네 픽업점을 정하고</strong><span>결제할 때 방문하기 좋은 점포와 수령일을 선택하세요.</span></li><li><strong>준비 알림이 오면 찾으세요</strong><span>점포에서 수령번호나 QR을 보여주면 됩니다.</span></li></ol>`;
}
function floorAccess(floor) {
  const market = floor === "market", destination = market ? "shop" : "floor/studio";
  const demo = data.demo && data.stores[0];
  return `<section class="brio-access"><h2>내 가맹점의 ${market ? "공구 상품" : "방송"} 보기</h2><p>매장에서 받은 링크나 QR로 들어오면 해당 점포의 ${market ? "판매 상품과 픽업 일정" : "방송 편성과 소개 상품"}을 확인할 수 있어요. 초대 코드가 있다면 계정에 등록해 주세요.</p><div class="brio-actions">${link(data.user ? "초대 코드 등록" : "로그인·가입",data.user ? "my" : "login",true)}${link("픽업점 찾기","stores")}${demo ? `<a href="/?store=${encodeURIComponent(demo.id)}&source=storeqr#${destination}">${esc(demo.name)} 시연 보기</a>` : ""}</div></section>`;
}
function studioListings() {
  const current = data.showcase;
  const playable = current && ["live","vod"].includes(current.state);
  const feature = playable ? `<article class="brio-live-feature">
    <img src="${imageUrl(current.provider === "demo" && current.state === "live" ? "/media/showcase-preview.webp" : current.image, "/media/live.webp")}" alt="" loading="lazy">
    <div><p class="brio-live-status${current.state === "live" ? " on" : ""}">${current.state === "live" ? "방송 중" : "다시보기"}</p>
    <h2>${esc(current.title)}</h2><p>${current.productIds?.length || 0}개 방송 상품 · ${esc(timeLabel(current.start))}</p>
    <div class="brio-live-actions"><button type="button" data-bl="toggle">지금 시청하기</button>${!data.gate ? `<a href="#live/${encodeURIComponent(current.id)}">방송 상세 ↗</a>` : ""}</div></div>
  </article>` : "";
  if (data.gate) return feature + floorAccess("studio");
  const states = [
    ["방송 중", ["live","paused"]], ["다음 방송", ["scheduled","rehearsal"]], ["지난 방송", ["vod","ended","processing"]],
  ];
  const rows = states.map(([title, statuses]) => {
    const shows = data.broadcasts.filter(b => statuses.includes(b.state) && !(playable && current.id === b.id)).sort((a,b) => title === "지난 방송" ? Date.parse(b.start)-Date.parse(a.start) : Date.parse(a.start)-Date.parse(b.start));
    if (!shows.length) return "";
    return `<section class="brio-list"><h2>${title}</h2>${shows.map(b=>`<a href="#live/${encodeURIComponent(b.id)}"><img src="${imageUrl(b.image, "/media/live.webp")}" alt="" loading="lazy"><div><small>${esc(showState(b) || title)} · ${esc(timeLabel(b.start))}</small><strong>${esc(b.title)}</strong><small>방송 상품 ${b.productIds.length}개</small></div><span aria-hidden="true">↗</span></a>`).join("")}</section>`;
  }).join("");
  return feature + rows || '<section class="brio-access"><h2>새 방송을 준비하고 있어요.</h2><p>다음 편성이 등록되면 이곳에서 확인할 수 있습니다.</p><a href="#shop">오늘의 공구 둘러보기 →</a></section>';
}
function pickupDesk() {
  const s = !data.gate && store();
  return s ? `<section class="brio-pickup-desk" data-floor-reveal><div><h2>${esc(s.name)}</h2>
    <dl><div><dt>매장 주소</dt><dd>${esc(s.address || "픽업점에서 확인해 주세요.")}</dd></div>
    <div><dt>운영 시간</dt><dd>${esc(s.hours || "픽업점에서 확인해 주세요.")}</dd></div></dl></div>
    <a href="#stores">다른 픽업점 보기 ↗</a></section>` : "";
}
function gatePage(part) {
  const what = part === "live" ? "본사 라이브" : part === "mall" ? "콘브리오몰" : "공동구매";
  const demoStore = data.stores[0];
  return `<section class="gate-hero"><div class="gate-inner"><p class="overline">${icon("pin", 18)} 가맹점 전용 장보기</p><h1>${what}는<br>우리 동네 가맹점을 통해 열려요.</h1><p>콘브리오의 공동구매와 본사 라이브, 콘브리오몰은 단골 가맹점에서 받은 링크나 QR, 초대 코드로 들어온 고객만 보고 구매할 수 있어요. 주문은 들어온 가맹점에서 픽업하고, 그 가맹점의 주문으로 처리됩니다.</p>
    <ol class="gate-ways"><li><strong>매장 QR 찍기</strong><span>가맹점 계산대나 안내판의 QR을 휴대폰 카메라로 찍어 주세요.</span></li><li><strong>점주님이 보낸 링크 열기</strong><span>단톡방이나 문자로 받은 콘브리오 링크를 누르면 바로 열려요.</span></li><li><strong>초대 코드로 가입하기</strong><span>가맹점에서 받은 초대 코드를 가입할 때 입력하면 회원가도 함께 열려요.</span></li></ol>
    <div class="actions">${data.user ? link("내 정보에서 초대 코드 등록", "my", true) : link("초대 코드로 가입하기", "login", true)}${data.demo && demoStore ? `<a class="btn" href="/?store=${encodeURIComponent(demoStore.id)}&source=storeqr">시연: ${esc(demoStore.name)} 링크로 들어가기</a>` : ""}</div></div></section>
    <section class="chapter"><div class="chapter-inner">${sectionTop("콘브리오 가맹점", "가까운 가맹점에 방문해 QR이나 링크를 받아 보세요.")}<div class="location-grid">${data.stores.map((s) => `<article class="location-card"><div class="kicker">${icon("pin", 17)}${esc(s.region)}</div><h2>${esc(s.name)}</h2><p>${esc(s.address)}</p><dl><dt>운영 시간</dt><dd>${esc(s.hours)}</dd>${s.phone ? `<dt>연락처</dt><dd><a href="tel:${esc(s.phone)}">${esc(s.phone)}</a></dd>` : ""}</dl></article>`).join("")}</div></div></section>` + buyerAppeal() + buyerExtras(data.user);
}
function storesPage() {
  return page(
    "픽업점 찾기",
    "점포를 선택하면 그곳에서 받을 수 있는 상품과 일정이 표시됩니다.",
    `<div class="location-grid">${data.stores.map((s) => `<article class="location-card"><div class="kicker">${icon("pin", 17)}${esc(s.region)}</div><h2>${esc(s.name)}</h2><p>${esc(s.address)}</p><dl><dt>픽업 시간</dt><dd>${esc(s.hours)}</dd><dt>운영 형태</dt><dd>${esc(s.type)}</dd></dl>${s.id === data.storeId && !data.gate ? link("이 점포 공구 보기", "shop", true) : (data.entryStores || []).includes(s.id) && data.user?.role === "customer" ? btn("이 점포로 바꾸기", "select-store", `data-id="${esc(s.id)}"`, true) : `<p class="meta">이 가맹점의 링크나 QR, 초대 코드로 들어오면 이곳에서 장볼 수 있어요.</p>${data.demo ? `<a class="btn" href="/?store=${encodeURIComponent(s.id)}&source=storeqr">시연: 이 가맹점 링크로 들어가기</a>` : ""}`}${data.mallStores?.includes(s.id) && (data.entryStores || []).includes(s.id) ? ` <a class="btn" href="/?mall=${encodeURIComponent(s.id)}">콘브리오몰 보기</a>` : ""}</article>`).join("")}</div>`,
  );
}
function infoCards(title, items, lead = "") {
  return `<section class="info-block"><h2>${title}</h2>${lead ? `<p class="info-lead">${lead}</p>` : ""}<div class="info-grid">${items.map(([h, p]) => `<article><h3>${h}</h3><p>${p}</p></article>`).join("")}</div></section>`;
}
function storyPage() {
  return page(
    "콘브리오 소개",
    "음악에서 ‘생기 있게’를 뜻하는 con brio처럼, 동네 장보기에 활기를 더합니다.",
    `<div class="story-layout"><img src="/media/neighborhood-pickup.webp" alt="동네 매장에서 신선한 식재료를 건네는 모습"><div><h2>함께 담고,<br>동네에서 만나요.</h2>${pickupSteps()}${link("내 주변 픽업점 찾기", "stores", true)}</div></div>
    ${infoCards("콘브리오가 지키는 세 가지", [
      ["본사가 먼저 고르고 확인해요", "산지와 구성, 중량과 포장 단위를 본사가 먼저 확인한 상품만 공동구매로 열어요. 상품 상세에서 구성과 주문 마감, 남은 수량을 그대로 볼 수 있어요."],
      ["방송으로 직접 보여드려요", "라이브에서는 진행자가 상품의 단면과 포장 구성을 카메라 앞에서 보여드리고 채팅 질문에 답해요. 지난 방송은 다시보기로 보고 지금 판매 조건대로 담을 수 있어요."],
      ["동네 가게에서 건네받아요", "주문은 들어온 가맹점으로 모이고, 매장이 입고한 상품을 검수한 뒤 준비 알림을 보내요. 택배 상자를 기다리는 대신 가까운 매장에서 수령번호로 받아요."],
    ])}
    ${infoCards("함께 만드는 사람들", [
      ["본사", "상품을 고르고 방송을 진행해요. 회차별 주문을 모아 가맹점에 배정하고, 취소·환불 요청을 확인해 결과를 알려드려요."],
      ["우리 동네 가맹점", "가까운 픽업 매장이에요. 배정된 상품을 입고·검수하고, 수령번호나 QR을 확인한 뒤 상품을 건네요. 매장 링크·QR로 들어오면 그 매장의 공구가 열려요."],
      ["이웃", "같은 날 함께 주문하는 동네 구매자예요. 주문이 모일수록 공동구매가 든든해지고, 추천 링크로 가까운 이웃을 초대할 수 있어요."],
    ])}
    <section class="info-block info-note"><h2>con brio, 생기 있게</h2><p>콘브리오(CON BRIO)는 악보에서 ‘생기 있게, 활기차게’ 연주하라는 뜻의 말이에요. 엠블럼의 음표와 재생 삼각형은 방송으로 먼저 만나는 장보기를, 바깥을 감싸는 황토빛 곡선은 이웃을 맞이하는 동네 가게를 담았어요. 오늘 저녁 식탁에 오를 먹거리를 이웃과 함께 고르고, 익숙한 골목의 가게에서 건네받는 일. 콘브리오가 매일 만들고 싶은 장면이에요.</p></section>
    <div class="info-actions">${link("오늘의 공구 보기", "shop", true)}${link("본사 라이브 편성", "floor/studio")}${link("주문·픽업 안내", "floor/pickup")}${link("가맹 안내", "franchise")}</div>`,
  );
}
function responsivePhoto(src, desktopSize) {
  const widths = {
    "/media/hero.webp": 1440,
    "/media/live.webp": 1200,
    "/media/neighborhood-pickup.webp": 1200,
  };
  if (!widths[src]) return "";
  return `width="${widths[src]}" height="${Math.round((widths[src] * 2) / 3)}" srcset="${src.replace(".webp", "-720.webp")} 720w, ${src} ${widths[src]}w" sizes="(max-width:830px) 100vw, ${desktopSize}"`;
}
function homeCalendar() {
  const days = Array.from({ length: 4 }, (_, index) => {
    const day = koreaDay(Date.now() + index * 86400000);
    const count = shoppingDay(day).filter((p) => p.stock > 0).length;
    return `<a href="#shop/day/${day}"><span>${index === 0 ? "오늘 · " : ""}${dateLabel(day)}</span><strong>${count ? `공구 ${count}개` : "등록된 공구 없음"}</strong>${icon("chevron", 16)}</a>`;
  });
  return `<nav class="home-calendar" aria-label="날짜별 공동구매">${days.join("")}</nav>`;
}
function homeBroadcastSchedule(featured) {
  const scheduled = data.broadcasts
    .filter((b) => b.state === "scheduled" && b.id !== featured?.id)
    .sort((a, b) => Date.parse(a.start) - Date.parse(b.start))
    .slice(0, 2);
  if (!scheduled.length) return "";
  return `<div class="home-broadcast-schedule"><h3>이어지는 방송</h3>${scheduled.map((b) => `<a href="#live/${encodeURIComponent(b.id)}"><span><strong>${esc(b.title)}</strong><small>${timeLabel(b.start)}</small></span>${icon("chevron", 17)}</a>`).join("")}</div>`;
}
function homePickupAndTools(next) {
  const location = store();
  return `<section class="chapter buyer-guide" aria-labelledby="buyer-guide-title"><div class="chapter-inner">
    <h2 id="buyer-guide-title">내 동네 장보기</h2>
    <div class="buyer-guide-grid">
      <article class="buyer-home-store">
        <p class="overline">${icon("pin", 19)} 선택한 픽업점</p>
        <h3>${esc(location.name || "가까운 점포를 찾아보세요")}</h3>
        ${location.address ? `<p>${esc(location.address)}</p>` : ""}
        ${location.hours ? `<p><strong>픽업 시간</strong> · ${esc(location.hours)}</p>` : ""}
        ${next ? `<p><strong>${dateLabel(next.date)}</strong> · ${esc(statusName[next.status])}</p>` : ""}
        <div class="actions">${link("픽업점 찾기", "stores", true)}${link("내 주문·수령번호", "orders")}</div>
      </article>
      <nav class="buyer-home-tools" aria-label="장보기 관리">
        <a href="#wish">${icon("heart", 21)}<span><strong>찜한 상품</strong><small>관심 상품을 한곳에서 확인하세요.</small></span>${icon("chevron", 17)}</a>
        <a href="#inbox">${icon("bell", 21)}<span><strong>방송·픽업 알림${unread() ? ` · 새 알림 ${unread()}개` : ""}</strong><small>방송 시작과 픽업 준비 소식을 확인하세요.</small></span>${icon("chevron", 17)}</a>
        <a href="#help">${icon("help", 21)}<span><strong>자주 묻는 질문</strong><small>주문 변경, 수령과 환불이 궁금할 때</small></span>${icon("chevron", 17)}</a>
      </nav>
    </div>
  </div></section>`;
}
function home() {
  const appearance = data.appearance || {};
  const daily = shoppingDay(koreaDay()).filter(isOpen),
    featured = daily[0],
    show = bestBroadcast();
  const regular = data.products.filter(
    (p) => p.category === "regular" && isOpen(p),
  );
  const next = data.orders.find(
    (o) => o.storeId === data.storeId && ["paid", "ready"].includes(o.status),
  );
  const extras = next
    ? data.products.filter((p) => isOpen(p) && p.dates.includes(next.date))
    : regular;
  const dailyPhoto = featured?.image.endsWith("product-1.webp")
    ? "/media/hero.webp"
    : featured?.image || "/media/neighborhood-pickup.webp";
  const photo = appearance.buyerHero || dailyPhoto;
  const pickupPhoto = appearance.buyerPickup || "/media/neighborhood-pickup.webp";
  const broadcastPhoto = appearance.buyerBroadcast || show?.image;
  const dailyHeadline =
    featured?.id === "1"
      ? "제철 딸기 한 바구니,<br>우리 동네에서."
      : featured
        ? esc(featured.name) + "<br>우리 동네에서."
        : "함께 담고,<br>동네에서 만나요.";
  const headline = appearance.buyerHeadline ? esc(appearance.buyerHeadline) : dailyHeadline;
  const hero = `<section class="chapter market-hero" aria-labelledby="home-title"><div class="hero-photo"><img src="${imageUrl(photo)}" ${responsivePhoto(photo, "100vw")} alt="${esc(appearance.buyerHero ? "콘브리오의 제철 장보기" : featured?.name || "동네 픽업점에서 장바구니를 건네는 모습")}" fetchpriority="high"></div><div class="chapter-inner"><p class="overline">${icon("leaf", 18)} ${featured ? "오늘의 제철 공구" : esc(data.brand.name)}</p><h1 id="home-title">${headline}</h1>${appearance.buyerIntro ? `<p class="feature-product">${esc(appearance.buyerIntro)}</p>` : ""}${featured ? `<p class="feature-product">${esc(featured.name)} · ${esc(featured.unit)}</p><div class="feature-price"><strong>${money(featured.price)}</strong><span>${esc(priceName[featured.priceType])} · ${dateLabel(featured.date)} 픽업</span></div>` : ""}<div class="actions">${link("오늘의 공구 보기", "shop", true)}${link(icon("play", 15) + " 라이브 보기", "live")}</div></div><button class="chapter-next" data-shop="next-chapter" aria-label="아래 오늘의 공동구매로 이동">${icon("down", 24)}</button></section>`;
  const market = `<section class="chapter market-chapter" id="market-chapter"><div class="chapter-inner">${sectionTop("오늘의 공동구매", dateLabel(koreaDay()) + " · " + store().name, more("공구 달력", "shop"))}${homeCalendar()}${daily.length ? `<div data-kind-scope data-kind-limit="8">${kindChips(daily, data.kinds)}${grid(daily)}<p class="kind-more" data-kind-more hidden><a class="btn" href="#shop">오늘의 공구 <span data-kind-count>${daily.length}</span>개 모두 보기</a></p></div>` : empty("오늘 신청할 공구가 없습니다.", "원하는 날짜의 공구나 지난 회차를 둘러보세요.", link("지난 공구", "shop/past"))}<div class="market-links">${more("지난 공구 다시 보기", "shop/past")}</div></div></section>`;
  const vod = data.broadcasts.find((b) => b.state === "vod");
  const broadcast = show
    ? `<section class="chapter broadcast-chapter"><div class="chapter-inner broadcast-panel">
        <div class="broadcast-image"><img loading="lazy" src="${imageUrl(broadcastPhoto)}" ${responsivePhoto(broadcastPhoto, "52vw")} alt="${esc(show.title)} 방송"><a class="screen-play" href="#live/${encodeURIComponent(show.id)}" aria-label="${esc(show.title)} 보기">${icon("play", 30)}</a></div>
        <div><p class="overline">${icon("live", 20)} 본사 LIVE</p><span class="show-state">${esc(showState(show))}</span><h2>${esc(show.title)}</h2><p>${timeLabel(show.start)}</p>
        <div class="actions">${link(show.state === "live" ? "지금 라이브 보기" : "방송 보기", "live/" + show.id, true)}${vod && vod.id !== show.id ? link("지난 방송 다시보기", "live/" + vod.id) : ""}</div>
        ${homeBroadcastSchedule(show)}</div>
      </div></section>`
    : "";
  const pickup = `<section class="chapter pickup-chapter"><div class="chapter-inner story-layout"><div><p class="overline">${icon("pin", 19)} 동네 픽업</p><h2>우리 동네에서<br>만나는 장바구니.</h2>${pickupSteps()}<div class="actions">${link("픽업점 찾기", "stores", true)}${more("콘브리오 소개", "story")}</div></div><img loading="lazy" src="${imageUrl(pickupPhoto)}" ${responsivePhoto(pickupPhoto, "52vw")} alt="픽업점에서 식재료가 담긴 초록 가방을 건네는 모습"></div></section>`;
  const specials = data.products.filter(
    (p) => isOpen(p) && p.priceType !== "regular",
  );
  const memberSection = specials.length
    ? `<section class="chapter market-chapter"><div class="chapter-inner">${sectionTop("회원 특가", store().name + "에 적용되는 현재 가격")}${grid(specials.slice(0, 4))}</div></section>`
    : "";
  const shelf = extras.length
    ? `<section class="chapter pantry-chapter"><div class="chapter-inner">${sectionTop(next ? "이번 픽업에 더 담기" : "언제나 만나는 상품", next ? dateLabel(next.date) + " · " + store().name : "동네 픽업으로 만나는 상시 상품", more(next ? "픽업·주문" : "상시 상품 전체", next ? "orders" : "regular"))}${grid(extras.slice(0, 4))}</div></section>`
    : "";
  const shortcuts = `<nav class="buyer-shortcuts" aria-label="내 장보기 바로가기"><a href="#shop">${icon("shop")}<span>오늘의 공구<strong>${daily.length}개 상품</strong></span></a><a href="#live">${icon("live")}<span>본사 라이브<strong>${show ? esc(showState(show)) : "방송 일정"}</strong></span></a><a href="#stores">${icon("pin")}<span>내 픽업점<strong>${esc(store().name || "점포 선택")}</strong></span></a></nav>`;
  return hero + shortcuts + market + buyerAppeal() + broadcast + memberSection + shelf + pickup + buyerExtras(data.user) + homePickupAndTools(next);
}

function listing(kind) {
  const q =
    kind === "search"
      ? decodeURIComponent(route.split("/").slice(1).join("/") || "")
      : "";
  const value =
    kind === "search" ? "all" : route.split("/")[1] || currentFilter;
  const filtered = data.products.filter(
    (p) =>
      (!q ||
        `${p.name} ${p.unit} ${p.description || ""}`
          .toLowerCase()
          .includes(q.toLowerCase())) &&
      (value === "all" ||
        (value === "live" ? p.priceType === "live" : p.category === value)),
  );
  return page(
    kind === "search" ? "상품 검색" : "오늘의 공구",
    `${store().name}에서 받을 수 있는 상품`,
    `${
      kind === "search"
        ? `<form data-shop-form="search" class="search-form"><input aria-label="상품명 검색" name="query" value="${esc(q)}" placeholder="상품명 또는 구성 검색"><button class="btn primary">검색</button></form><p class="meta" style="margin:14px 0">${filtered.length}개의 상품</p>`
        : `<div class="filter-row">${[
            ["all", "전체"],
            ["daily", "당일 공구"],
            ["regular", "상시 상품"],
            ["live", "라이브 특가"],
          ]
            .map(
              ([key, label]) =>
                `<button class="chip ${value === key ? "active" : ""}" aria-pressed="${value === key}" data-shop="filter" data-value="${key}">${label}</button>`,
            )
            .join("")}</div>`
    }${filtered.length ? `<div data-kind-scope>${kindChips(filtered, data.kinds)}${catalog(filtered)}</div>` : empty("조건에 맞는 상품이 없습니다.", "다른 검색어나 분류를 선택해 주세요.", link("전체 상품 보기", "shop/all"))}`,
  );
}
function buyForm(p, mini = false) {
  if (data.mall?.preview) return '<p class="inline-note">점주 미리보기에서는 전단 내용을 확인할 수 있습니다.</p>';
  if (p.saleStart > koreaDay())
    return `<p class="inline-note">${dateLabel(p.saleStart)}부터 주문할 수 있습니다.</p>`;
  if (!isOpen(p))
    return `<div class="inline-note">이 상품의 이번 회차 판매가 마감되었습니다.</div>${btn(data.requests.some((r) => r.productId === p.id && r.storeId === data.storeId) ? "재공구 신청됨" : "재공구 신청", "restock", `data-id="${esc(p.id)}"`)}`;
  const extraDate = extraPickupDate();
  const dates = extraDate ? p.dates.filter((d) => d === extraDate) : p.dates?.length ? p.dates : [p.date];
  if (!dates.length) return '<p class="inline-note">이 수령일에는 주문할 수 없습니다.</p>';
  const previous = data.orders.find(
    (o) =>
      o.storeId === data.storeId &&
      ["paid", "ready"].includes(o.status) &&
      dates.includes(o.date),
  );
  const preferred =
    extraDate && dates.includes(extraDate) ? extraDate : previous?.date;
  return `<form data-shop-form="add" data-id="${esc(p.id)}" class="stack">
  ${mini ? `<div class="line-row"><strong>${esc(p.name)} · ${esc(p.unit)}</strong><strong>${money(p.price)}</strong></div>` : ""}
  <label class="field">수령일<select name="date">${dates.map((d) => `<option value="${esc(d)}" ${d === preferred ? "selected" : ""}>${dateLabel(d)}${d === previous?.date ? " · 기존 픽업" : ""}</option>`).join("")}</select></label>
  <div class="line-row"><span>수량</span><div class="stepper"><button type="button" data-shop="dqty" data-delta="-1" aria-label="수량 줄이기">−</button><span data-qty>1</span><button type="button" data-shop="dqty" data-delta="1" data-max="${Number(p.stock)}" aria-label="수량 늘리기">+</button></div></div>
  <div class="line-row"><strong>상품 금액</strong><strong data-product-sum class="total">${money(p.price)}</strong></div><button class="btn primary">${icon("bag", 18)}장바구니에 담기</button></form>`;
}
function optionLinks(product) {
  if (!product.family) return "";
  const options = data.products.filter((p) => p.family === product.family);
  if (options.length <= 1 && !product.optionName) return "";
  return `<fieldset class="sku-options"><legend>상품 옵션</legend><div class="filter-row">${options.map((p) => `<a class="chip ${p.id === product.id ? "active" : ""}" ${p.id === product.id ? 'aria-current="true"' : ""} href="${productHref(p.id)}">${esc(p.optionName || p.unit)} · ${p.stock > 0 ? `잔여 ${Number(p.stock)}개` : "품절"}</a>`).join("")}</div></fieldset>`;
}
function comparisonPanel(product) {
  const c = product.comparison;
  if (
    !c?.verified ||
    !c.source ||
    !c.checkedAt ||
    !c.unit ||
    !/^https?:\/\//.test(c.url || "")
  )
    return "";
  const reference = Number(c.price) + Number(c.shipping);
  if (!Number.isFinite(reference) || reference <= 0) return "";
  return `<section class="panel stack"><h2>${c.demo ? "시연 가격 비교" : "확인된 가격 비교"}</h2><div class="line-row"><span>${esc(c.source)} · 배송비 포함</span><strong>${money(reference)}</strong></div><p class="meta">상품 ${money(c.price)} + 배송비 ${money(c.shipping)}<br>구성 · ${esc(c.unit)}<br>적용 조건 · ${esc(c.conditions || "별도 조건 없음")}<br>확인 시각 · ${timeLabel(c.checkedAt)}</p>${reference > product.price ? `<p>현재 적용가 기준 <strong>${money(reference - product.price)} 절감</strong></p>` : ""}${c.demo ? '<p class="inline-note">가격 비교를 설명하기 위한 시연 자료입니다.</p>' : ""}<a class="text-link" href="${esc(c.url)}" target="_blank" rel="noreferrer">비교 출처 확인</a></section>`;
}
function receiptLeft(order, item) {
  const pending = (data.refunds || [])
    .filter(
      (r) =>
        r.orderId === order.id &&
        r.productId === item.productId &&
        r.status === "pending",
    )
    .reduce((sum, r) => sum + Number(r.quantity), 0);
  return Math.max(0, Number(item.quantity) - Number(item.refunded || 0) - pending);
}
function receiptItem(order, item) {
  const requests = (data.refunds || []).filter(
    (r) => r.orderId === order.id && r.productId === item.productId,
  );
  const pending = requests
    .filter((r) => r.status === "pending")
    .reduce((sum, r) => sum + Number(r.quantity), 0);
  const available = Math.max(
    0,
    Number(item.quantity) - Number(item.refunded || 0) - pending,
  );
  const labels = {
    pending: "접수 대기",
    approved: "환불 승인",
    rejected: "요청 반려",
  };
  return `<div class="receipt-item"><div class="line-row"><p>${esc(item.name)} × ${item.quantity}${item.refunded ? ` (환불 ${item.refunded}개)` : ""}</p>${available && order.status !== "refunded" ? `<button class="text-link" data-shop="refund" data-order="${esc(order.id)}" data-id="${esc(item.productId)}" data-max="${available}">환불 요청</button>` : ""}</div>${requests.map((r) => `<div class="meta">${labels[r.status] || esc(r.status)} · ${r.quantity}개${r.status === "approved" ? ` · ${money(r.amount)}` : ""}${r.reason ? ` · 사유 ${esc(r.reason)}` : ""}${r.status === "rejected" && r.answer ? `<br>본사 답변 · ${esc(r.answer)}` : ""}</div>`).join("")}${pending ? `<p class="meta">요청 중 ${pending}개 · 추가 요청 가능 ${available}개</p>` : ""}</div>`;
}
function accountForm(register) {
  const username = `<label class="field">아이디<input name="username" type="text" pattern="[a-z0-9._\\-]{3,32}" minlength="3" maxlength="32" required autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="영문·숫자 3~32자"></label>`;
  const password = `<label class="field">비밀번호<input name="password" type="password" minlength="8" maxlength="72" required autocomplete="${register ? "new-password" : "current-password"}" placeholder="8자 이상"></label>`;
  if (register) return `<form data-shop-form="signup" class="account-fields"><label class="field">이름 또는 닉네임<input name="name" maxlength="35" required autocomplete="nickname"></label>${username}${password}<label class="field">초대 코드 (선택)<input name="code" value="${esc(initialInvite)}" maxlength="64"></label><button class="btn primary">계정 만들기</button></form>`;
  return `<form data-shop-form="signin" class="account-fields">${username}${password}<button class="btn primary">로그인</button></form>`;
}
function productDetail(id) {
  const p = findProduct(id);
  if (!p)
    return page(
      "상품을 찾을 수 없습니다.",
      "이 점포의 판매 상품을 확인해 주세요.",
      link("상품 목록", "shop"),
    );
  detailQty = 1;
  const b = findBroadcast(p.broadcastId);
  return page(
    p.name,
    `${store().name} 픽업`,
    `<div class="two-col"><div class="stack"><img class="detail-img" src="${imageUrl(p.image)}" alt="${esc(p.name)}"><div class="panel stack"><h2>상품 안내</h2><p>${esc(p.description || p.name + " " + p.unit)}</p><p class="meta">구성 · ${esc(p.unit)}<br>마감 · ${timeLabel(p.deadline)}<br>픽업 장소 · ${esc(store().address)}<br>수령 가능 시간 · ${esc(store().hours)}</p></div>${comparisonPanel(p)}</div><aside class="panel stack"><p class="kicker">${p.category === "regular" ? "상시 상품" : "오늘의 공동구매"}</p><h2>${esc(p.name)}</h2><p>${esc(p.unit)} · 잔여 ${Number(p.stock)}개</p><div class="price"><strong>${money(p.price)}</strong> <small>${productPriceLabel(p)}</small></div>${optionLinks(p)}${buyForm(p)}<div class="actions">${wishButton(p, true)}${btn(icon("share", 16) + "상품 공유", "share")}</div>${b ? link("관련 방송 보기", "live/" + b.id) : ""}</aside></div>`,
  );
}
function livePage(id, view = "") {
  const b = findBroadcast(id) || bestBroadcast();
  if (!b)
    return page(
      "본사 라이브",
      "방송 일정과 다시보기를 확인하세요.",
      empty("이 점포의 방송이 아직 없습니다."),
    );
  // 대문: #live/<id>. 송출 화면은 #live/<id>/watch, 영상 자격이 없으면 대문 위에 간편로그인 시트를 연다.
  if (b && (view !== "watch" || b.watch === false))
    return lobbyMarkup({ b, data, esc, money, imageUrl, timeLabel, dateLabel, stateName, store, streamMarkup, cartCount: quantity(), sheet: view === "watch" });
  // 송출 화면: 셀러브릭스 PC·모바일 라이브 화면 구성을 콘브리오 디자인으로 (public/live-watch.js)
  return watchMarkup({
    b,
    data,
    esc,
    money,
    imageUrl,
    productPriceLabel,
    isOpen,
    timeLabel,
    dateLabel,
    stateName,
    store,
    // 간편로그인 회원이 아니면 서버가 재생 주소를 보내지 않는다(b.watch === false). 영상 자리에 로그인 안내를 둔다.
    streamMarkup: b.watch === false ? () => watchGate(b, { esc, imageUrl, user: data.user }) : streamMarkup,
    cartCount: quantity(),
    composer: chatComposer(b),
  });
}
/** 채팅 폴링 결과로 ‘지금 소개 중’ 상품과 시청자 수를 새로고침 없이 바꾼다. */
function updateLiveStage(result) {
  const stage = root.querySelector("[data-live-stage]");
  if (!stage) return;
  if (result.watching) {
    for (const w of stage.querySelectorAll("[data-live-watching]")) {
      w.hidden = false;
      w.querySelector("b").textContent = String(result.watching);
    }
    for (const w of stage.querySelectorAll("[data-live-watching-stat]"))
      w.textContent = String(result.watching);
  }
  for (const w of stage.querySelectorAll("[data-live-talkers]"))
    w.textContent = String(result.talkers || 0);
  const id = result.featured || "";
  if (stage.dataset.featured === id) return;
  stage.dataset.featured = id;
  for (const r of stage.querySelectorAll("[data-live-product]"))
    r.classList.toggle("is-featured", r.dataset.liveProduct === id);
  const tpl = id && stage.querySelector(`template[data-live-card="${CSS.escape(id)}"]`);
  for (const slot of stage.querySelectorAll("[data-live-featured]"))
    slot.innerHTML = tpl ? tpl.innerHTML : "";
}
function chatComposer(b) {
  const open = ["live", "paused"].includes(b.state);
  return !open
    ? `<p class="meta chat-closed">${b.state === "scheduled" || b.state === "rehearsal" ? "방송이 시작되면 채팅을 남길 수 있어요." : "방송이 끝나 채팅이 닫혔어요."}</p>`
    : data.user
      ? `<form class="chat-form" data-shop-form="chat" data-id="${esc(b.id)}"><input name="body" maxlength="150" autocomplete="off" required aria-label="채팅 입력" placeholder="${b.state === "paused" ? "방송이 잠시 멈췄어요. 채팅은 남길 수 있어요." : "채팅을 입력해 주세요"}"><button class="btn primary" aria-label="채팅 보내기">${icon("send", 17)}</button></form>`
      : `<div class="chat-form">${btn("로그인하고 채팅 참여", "login-needed", "", true)}</div>`;
}
let chatTimer = 0,
  chatLast = 0,
  chatFor = "";
function chatLine(c) {
  return `<li class="chat-line${c.role === "admin" ? " host" : ""}${c.mine ? " mine" : ""}" data-chat-id="${Number(c.id)}"><img src="${imageUrl(c.avatar, "/media/avatar-1.webp")}" alt="" width="28" height="28"><div><strong>${esc(c.name)}${c.role === "admin" ? ' <span class="badge">본사</span>' : ""}</strong><p>${esc(c.body)}</p></div><time class="meta">${new Date(c.created).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Seoul" })}</time></li>`;
}
async function pollChat(reset = false) {
  const panel = root.querySelector("[data-chat]");
  clearTimeout(chatTimer);
  if (!panel) {
    chatFor = "";
    return;
  }
  const bid = panel.dataset.chat;
  if (reset || chatFor !== bid) {
    chatFor = bid;
    chatLast = 0;
  }
  const list = panel.querySelector("[data-chat-list]");
  try {
    const result = await api(
      `/api/chat?broadcast=${encodeURIComponent(bid)}&after=${chatLast}`,
    );
    if (!panel.isConnected || chatFor !== bid) return;
    // 조회가 겹쳐도(보내기 직후) 같은 채팅을 두 번 붙이지 않는다.
    result.chats = result.chats.filter((c) => Number(c.id) > chatLast);
    // 본사가 숨긴 채팅은 이미 보고 있던 화면에서도 지운다.
    for (const id of result.removed || []) list.querySelector(`[data-chat-id="${Number(id)}"]`)?.remove();
    updateLiveStage(result);
    const nearBottom =
      list.scrollHeight - list.scrollTop - list.clientHeight < 80;
    if (!chatLast) list.innerHTML = "";
    if (!chatLast && !result.chats.length)
      list.innerHTML = `<li class="meta chat-empty">${result.open ? "첫 채팅을 남겨 보세요." : "남겨진 채팅이 없습니다."}</li>`;
    if (result.chats.length) {
      list.querySelector(".chat-empty")?.remove();
      list.insertAdjacentHTML("beforeend", result.chats.map(chatLine).join(""));
      chatLast = Number(result.chats.at(-1).id);
      if (nearBottom || result.chats.some((c) => c.mine))
        list.scrollTop = list.scrollHeight;
    }
    const pin = panel.querySelector("[data-chat-pin]");
    pin.hidden = !result.pinned;
    pin.innerHTML = result.pinned
      ? `${icon("bell", 15)}<span><strong>공지</strong> ${esc(result.pinned.body)}</span>`
      : "";
    panel.querySelector("[data-chat-count]").textContent = result.talkers
      ? `최근 30분 ${result.talkers}명 참여`
      : "";
    if (result.open)
      chatTimer = setTimeout(() => !document.hidden && pollChat(), 3000);
  } catch {
    chatTimer = setTimeout(pollChat, 8000);
  }
}
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && root.querySelector("[data-chat]")) pollChat();
});
function inboxPage() {
  if (!data.user) return requireLogin("알림함");
  const list = data.notices || [];
  return page(
    "알림함",
    "주문·픽업·방송 소식을 모아 보여드려요.",
    list.length
      ? `<div class="panel notice-list">${unread() ? `<div class="line-row"><span class="meta">읽지 않은 알림 ${unread()}개</span>${btn("모두 읽음", "notices-read")}</div>` : ""}${list.map((n) => `<a class="notice-item${n.read ? "" : " unread"}" href="${/^(?:#[\w/-]+|\/\?(?:mall|store|source)=[\w%&#=-]+)$/.test(n.link || "") ? esc(n.link) : "#inbox"}"><span class="dot" aria-hidden="true"></span><div><strong>${esc(n.title)}</strong><p>${esc(n.body)}</p><time class="meta">${timeLabel(n.created)}</time></div>${icon("chevron", 15)}</a>`).join("")}</div>`
      : empty(
          "새 알림이 없습니다.",
          "주문하거나 회차 알림을 신청하면 여기에서 소식을 받아요.",
          link("본사 라이브 보기", "live", true),
        ),
    true,
  );
}
function wishPage() {
  if (!data.user) return requireLogin("찜한 상품");
  const items = (data.wishes || []).map(findProduct).filter(Boolean);
  const elsewhere = (data.wishes || []).length - items.length;
  return page(
    "찜한 상품",
    `${store().name}에서 받을 수 있는 찜한 상품`,
    (items.length
      ? grid(items)
      : empty(
          "찜한 상품이 없습니다.",
          "상품 사진의 하트를 눌러 관심 상품을 모아 보세요.",
          link("오늘의 공구 보기", "shop", true),
        )) +
      (elsewhere > 0
        ? `<p class="meta" style="margin-top:14px">다른 픽업점에만 배정된 찜 상품 ${elsewhere}개는 해당 점포를 선택하면 보입니다.</p>`
        : ""),
  );
}
const faqs = [
  [
    "주문",
    "공동구매는 어떻게 주문하나요?",
    "오늘의 공구나 라이브에서 상품을 고르고 받을 픽업점과 수령일을 선택해 장바구니에 담으세요. 결제를 마치면 수령번호가 발급됩니다.",
  ],
  [
    "주문",
    "같은 날 여러 번 주문하면 어떻게 되나요?",
    "같은 픽업점과 수령일의 주문은 하나의 수령번호로 묶여 한 번에 찾아갈 수 있어요.",
  ],
  [
    "가격",
    "회원 공구가와 라이브 특가는 무엇인가요?",
    "초대 코드를 등록한 회원은 회원 공구가로 구매할 수 있고, 본사 생방송 중에는 회차별 라이브 특가가 적용됩니다.",
  ],
  [
    "픽업",
    "상품은 언제 찾을 수 있나요?",
    "픽업점 입고와 검수가 끝나면 ‘픽업 준비 완료’ 알림을 보내드려요. 픽업·주문 메뉴의 수령 QR이나 수령번호를 점포에 보여주세요.",
  ],
  [
    "픽업",
    "수령일에 방문하지 못하면 어떻게 하나요?",
    "수령일이 지나면 미수령으로 기록될 수 있어요. 방문이 어려우면 미리 주문 문의로 픽업점에 알려주세요.",
  ],
  [
    "취소·환불",
    "주문을 취소할 수 있나요?",
    "입고 전 주문은 픽업·주문 메뉴에서 전체 취소를 요청할 수 있고, 상품별 부분 환불도 요청할 수 있어요. 본사 확인 후 처리 결과를 알림함으로 알려드립니다.",
  ],
  [
    "라이브",
    "방송 알림은 어떻게 받나요?",
    "라이브 화면에서 ‘회차 알림 신청’을 누르면 방송 시작과 다시보기 공개를 알림함으로 받아요. 마이페이지에서 광고성 수신 설정도 바꿀 수 있어요.",
  ],
  [
    "계정",
    "초대 코드는 어디서 받나요?",
    "픽업점 QR, 이웃의 추천 링크, 카카오 채널 안내에서 받을 수 있어요. 마이페이지에서 언제든 등록할 수 있습니다.",
  ],
  ["주문", "결제는 언제 확정되나요?", "결제하기를 누르면 서버가 상품 가격과 적용 할인을 다시 계산한 뒤 확정해요. 결제가 끝나면 픽업·주문 메뉴에 주문과 수령번호가 바로 표시됩니다."],
  ["주문", "다른 가맹점 장바구니가 따로 보여요.", "장바구니는 들어온 가맹점마다 따로 담겨요. 주문도 가맹점별로 결제하고, 그 가맹점에서 찾아가요. 장바구니 화면에서 다른 매장에 담아 둔 상품을 확인할 수 있어요."],
  ["가격", "방송이 끝나도 라이브 가격으로 살 수 있나요?", "방송이 끝난 상품은 상품 상세에 표시된 지금의 판매 조건과 가격으로 주문돼요. 다시보기 화면에서 담을 때도 현재 가격이 적용됩니다."],
  ["픽업", "수령번호를 잃어버렸어요.", "픽업·주문 메뉴에서 주문을 열면 수령번호와 수령 QR을 언제든 다시 볼 수 있어요. 매장에서는 그 화면을 보여주시면 됩니다."],
  ["픽업", "매장 운영 시간은 어디서 보나요?", "상단의 픽업점 이름을 누르거나 픽업점 찾기에서 매장별 주소와 운영 시간, 연락처를 확인할 수 있어요."],
  ["취소·환불", "받은 상품에 문제가 있어요.", "픽업·주문 메뉴에서 해당 상품의 환불을 요청하거나 1:1 문의에 상품 상태를 적어 주세요. 본사가 가맹점과 확인한 뒤 결과를 알림함으로 알려드려요."],
  ["라이브", "라이브 영상은 누가 볼 수 있나요?", "콘브리오 회원이면 누구나 볼 수 있어요. 카카오·네이버 간편로그인, 회원가입, 일반 로그인 모두 가능하고, 로그인 전에는 방송 미리보기만 보여요."],
  ["라이브", "다시보기에서도 구매할 수 있나요?", "네. 다시보기 화면의 방송 상품도 바로 담을 수 있어요. 가격과 남은 수량은 지금 판매 조건을 따릅니다."],
  ["계정", "닉네임은 어떻게 정하면 좋나요?", "픽업할 때 점주님이 바로 알아볼 수 있게 ‘단지·동네 이름 + 숫자 4자리’로 지어 주세요. 예: 가람마을 1234. 마이페이지에서 언제든 바꿀 수 있어요."],
  ["계정", "가맹점 링크 없이 들어왔어요.", "공구 상품과 방송 상품은 가맹점에서 받은 링크나 QR, 초대 코드로 들어와야 담을 수 있어요. 가까운 매장에 링크를 요청하거나 픽업점 찾기에서 매장을 확인해 보세요."],
  ["계정", "알림 수신은 어디서 바꾸나요?", "마이페이지의 알림 설정에서 픽업 안내, 방송 알림, 혜택 소식 수신을 채널별로 켜고 끌 수 있어요."],
];
function helpPage() {
  const groups = [...new Set(faqs.map((f) => f[0]))];
  return page(
    "고객센터",
    "자주 묻는 질문을 먼저 확인해 보세요. 해결되지 않으면 1:1 문의를 남겨 주세요.",
    `<nav class="info-quick" aria-label="빠른 해결">${[["orders","주문·수령번호 확인","수령번호와 QR, 준비 상태"],["stores","픽업점 찾기","주소와 운영 시간"],["inbox","알림함","준비 완료·답변 알림"],["floor/studio","방송 편성","라이브와 다시보기"]].map(([to,h,p])=>`<a href="#${to}"><strong>${h}</strong><span>${p}</span></a>`).join("")}</nav><div class="two-col"><section class="stack">${groups.map((g) => `<div class="panel stack faq-group"><h2>${esc(g)}</h2>${faqs
      .filter((f) => f[0] === g)
      .map(
        ([, q, a]) =>
          `<details class="faq"><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`,
      )
      .join("")}</div>`).join("")}</section><aside class="panel stack"><h2>도움이 더 필요하신가요?</h2><p class="meta">${esc(store().name)} · ${esc(store().hours)}<br>${esc(store().phone || "")}</p><p>주문·상품 문의는 본사로, 수령 일정과 매장 이용은 픽업점으로 남기면 더 빨리 확인할 수 있어요. 답변은 알림함과 마이페이지에서 볼 수 있어요.</p>${btn(icon("chat", 16) + "1:1 문의하기", "ticket", "", true)}${link("픽업·주문 조회", "orders")}${link("내 문의 내역", "my")}<p class="meta">문의할 때 주문 날짜, 상품명, 수령번호를 함께 적어 주시면 확인이 빨라요.</p></aside></div>`,
  );
}
function policyPage(kind) {
  const terms = [
    ["제1조 목적", "이 약관은 콘브리오가 제공하는 라이브 공동구매·동네 픽업 서비스의 이용 조건과 절차를 정합니다."],
    ["제2조 주문과 결제", "회원은 상품별 판매 기간 안에 픽업점과 수령일을 선택해 주문합니다. 결제 금액은 결제 직전 서버에서 다시 계산한 금액으로 확정됩니다."],
    ["제3조 픽업", "주문 상품은 선택한 픽업점에서 수령번호 또는 QR 확인 후 전달합니다. 수령일이 지난 상품은 미수령으로 처리될 수 있습니다."],
    ["제4조 취소와 환불", "입고 전 주문은 전체 취소를, 수령 전후 상품 이상은 상품별 환불을 요청할 수 있습니다. 환불은 본사 확인 후 결제 수단으로 처리합니다."],
    ["제5조 라이브 채팅", "방송 채팅에 타인을 비방하거나 광고·개인정보를 게시하면 본사가 숨김 처리할 수 있습니다."],
    ["제6조 회원 가입과 계정", "회원은 간편로그인(카카오·네이버) 또는 아이디 가입으로 계정을 만들 수 있습니다. 회원은 닉네임과 연락처, 배송지를 정확하게 유지하고 계정을 타인에게 양도하거나 빌려주지 않습니다."],
    ["제7조 가맹점 연결", "공동구매와 방송 상품 주문은 회원이 가맹점 링크·QR·초대 코드로 연결된 가맹점을 통해 이루어지며, 장바구니와 주문은 가맹점별로 구분됩니다."],
    ["제8조 가격 표시", "상품 가격은 판매 기간과 회원 등급, 방송 진행 여부에 따라 달라질 수 있으며, 주문 시점에 상품 상세와 결제 화면에 표시된 금액이 적용됩니다."],
    ["제9조 회원의 의무", "회원은 수령일에 맞춰 상품을 찾아가고, 서비스를 이용하며 다른 회원과 가맹점의 권리를 침해하지 않습니다. 부정한 방법으로 할인이나 혜택을 받으면 이용이 제한될 수 있습니다."],
    ["제10조 서비스 변경과 중단", "콘브리오는 방송 편성, 판매 상품, 화면 구성을 바꿀 수 있으며, 점검이나 장애로 서비스를 일시 중단할 때는 가능한 한 미리 알립니다."],
    ["제11조 분쟁 해결", "서비스 이용과 관련한 불만은 고객센터 1:1 문의로 접수하며, 콘브리오는 접수된 내용을 확인해 처리 결과를 알림함으로 안내합니다."],
  ];
  const privacy = [
    ["수집 항목", "아이디, 이름 또는 닉네임, 픽업점, 주문·수령 내역, 문의 내용, 알림 수신 설정. 가맹 상담 시 이름·연락처·희망 지역."],
    ["이용 목적", "주문 처리와 픽업 안내, 고객 문의 응대, 가맹 상담 연락, 동의한 경우에 한해 광고성 안내 발송."],
    ["보관 기간", "회원 탈퇴 시까지 보관하며, 전자상거래 관련 법령이 정한 거래 기록은 해당 기간 동안 보관합니다."],
    ["제3자 제공", "픽업 처리를 위해 선택한 픽업점에 주문자 이름과 수령번호를 제공합니다."],
    ["수신 동의 철회", "마이페이지 알림 설정에서 광고성 안내와 채널별 수신을 언제든 끌 수 있습니다."],
    ["수집 방법", "회원 가입과 프로필 설정, 간편로그인 연동(이용자가 동의한 항목), 주문과 문의 작성, 가맹 상담 신청 과정에서 수집합니다."],
    ["파기 절차", "보관 기간이 끝나거나 처리 목적을 달성한 정보는 지체 없이 파기합니다. 전자 파일은 복구할 수 없는 방법으로 삭제합니다."],
    ["이용자의 권리", "이용자는 언제든 자신의 개인정보를 조회·수정하고, 처리 정지나 회원 탈퇴를 요청할 수 있습니다. 마이페이지 또는 고객센터 1:1 문의로 요청해 주세요."],
    ["안전성 확보 조치", "접근 권한을 역할별로 나누고, 비밀번호는 암호화해 저장하며, 접속 기록을 보관해 개인정보를 보호합니다."],
    ["개인정보 보호 문의", "개인정보 처리와 관련한 문의, 열람·정정 요청은 고객센터 1:1 문의로 접수할 수 있으며 본사 담당자가 확인해 답변합니다."],
  ];
  const rows = kind === "terms" ? terms : privacy;
  return page(
    kind === "terms" ? "이용약관" : "개인정보처리방침",
    "시연용 초안입니다. 실제 운영 전 법률 검토를 거쳐 교체해 주세요.",
    `<article class="panel stack policy">${rows.map(([h, p]) => `<section><h2>${esc(h)}</h2><p>${esc(p)}</p></section>`).join("")}</article>`,
    true,
  );
}
function itemRows(items) {
  return items
    .map((i) => {
      const key = esc(itemKey(i));
      const p = findProduct(i.productId),
        label = p?.name || i.name || "판매 종료 상품";
      return `<div class="item-row"><img src="${imageUrl(p?.image)}" alt=""><div><h3>${esc(label)}</h3><p class="meta">${esc(p?.unit || "")} · ${dateLabel(i.date)}</p><strong>${money(i.price)}</strong></div><div class="item-tools"><div class="stepper"><button data-shop="cart-step" data-item="${key}" data-delta="-1" aria-label="${esc(label)} 수량 줄이기">−</button><span>${i.quantity}</span><button data-shop="cart-step" data-item="${key}" data-delta="1" aria-label="${esc(label)} 수량 늘리기">+</button></div><button class="text-link" data-shop="remove" data-item="${key}">삭제</button></div></div>`;
    })
    .join("");
}
// 장바구니는 가맹점마다 따로 담긴다. 다른 가맹점에 담아 둔 상품이 있으면 알려준다.
function otherCarts() {
  const others = enteredStores()
    .filter((s) => s.id !== data.storeId)
    .map((s) => [s, read(cartKey(undefined, s.id), []).reduce((n, i) => n + i.quantity, 0)])
    .filter(([, n]) => n > 0);
  if (!others.length) return "";
  return `<p class="inline-note">${others.map(([s, n]) => `${esc(s.name)} 장바구니에 ${n}개`).join(", ")}가 따로 담겨 있어요. 주문은 들어온 가맹점별로 결제하고 그 가맹점에서 찾아가요.${data.user?.role === "customer" ? " " + others.map(([s]) => btn(esc(s.name) + "으로 바꾸기", "select-store", `data-id="${esc(s.id)}"`)).join(" ") : ""}</p>`;
}
function cartScreen() {
  const items = cart();
  if (!items.length)
    return page(
      "장바구니",
      `${store().name} 픽업`,
      otherCarts() +
      empty(
        "장바구니가 비어 있어요.",
        "오늘의 공구에서 수령할 상품을 담아보세요.",
        link("오늘의 공구 보기", "shop", true),
      ),
      true,
    );
  const mismatches = items.filter(
    (i) =>
      !findProduct(i.productId) ||
      findProduct(i.productId).price !== i.price ||
      !isOpen(findProduct(i.productId)) ||
      !findProduct(i.productId).dates.includes(i.date) ||
      i.quantity > stockFor(findProduct(i.productId), i.date),
  );
  const uniqueDates = [...new Set(items.map((i) => i.date))].sort(),
    sum = items.reduce((s, i) => s + i.quantity * i.price, 0);
  const savedQuote = read(cartKey() + ":quote", null);
  const q = savedQuote?.basket === JSON.stringify(cartPayload(items)) ? savedQuote : null;
  return page(
    "장바구니",
    `${store().name} · ${uniqueDates.length}회 방문 예정`,
    otherCarts() + `<div class="two-col"><div class="stack">${mismatches.length ? `<div class="panel stack"><p class="warning inline-note">가격·수량 또는 수령 가능 일정이 변경되었습니다.</p>${mismatches.map((i) => `<p>${esc(i.name || findProduct(i.productId)?.name)} · ${money(i.price)} → ${findProduct(i.productId) ? money(findProduct(i.productId).price) : "판매 종료"}</p>`).join("")}${btn("변경 사항 확인하고 장바구니 갱신", "reprice")}</div>` : ""}<section class="panel"><h2>담은 상품</h2>${itemRows(items)}</section></div><aside class="panel stack"><h2>수령·결제</h2><strong>${esc(store().name)}</strong><p class="meta">${esc(store().address)}<br>${esc(store().hours)}</p><p>${uniqueDates.map(dateLabel).join(" / ")}</p><div class="line-row"><span>상품 합계</span><strong>${money(sum)}</strong></div><form data-shop-form="quote" class="stack">${mallId ? '<p class="meta">콘브리오몰에서 적용된 판매가로 결제합니다.</p>' : `<label class="field">할인 쿠폰<input name="coupon" placeholder="쿠폰 코드 입력 (선택)" maxlength="32" value="${esc(q?.coupon || "")}"></label>${data.demo ? '<p class="meta">시연 할인 코드 · PICK500</p>' : ""}`}<button class="btn primary" ${mismatches.length ? "disabled" : ""}>결제 금액 확인</button></form>${q && !mismatches.length ? `<div class="line-row"><span>쿠폰 할인</span><strong>−${money(q.discount)}</strong></div><div class="line-row"><strong>결제 금액</strong><strong class="total">${money(q.total)}</strong></div>${btn(`${data.demo ? "시연 결제" : "결제"} ${money(q.total)}`, "checkout", "", true)}` : ""}${data.demo ? '<p class="inline-note">시연 결제 · 실제 결제 금액은 청구되지 않습니다.</p>' : ""}</aside></div>`,
  );
}
function requireLogin(label) {
  return page(
    label,
    "로그인 후 이용할 수 있습니다.",
    `<div class="panel empty"><img src="/media/avatar-19.webp" alt=""><h2>내 동네 장보기를 시작하세요.</h2>${btn("로그인·가입", "login-needed", "", true)}</div>`,
    true,
  );
}
function ordersPage() {
  if (!data.user) return requireLogin("픽업·주문");
  const groups = new Map();
  for (const o of data.orders) {
    if (!groups.has(o.groupId)) groups.set(o.groupId, []);
    groups.get(o.groupId).push(o);
  }
  return page(
    "픽업·주문",
    "같은 점포와 수령일의 주문은 수령번호 하나로 모아 볼 수 있어요.",
    groups.size
      ? `<div class="stack-lg">${[...groups.values()]
          .map((receipts) => {
            const first = receipts[0],
              loc = data.stores.find((s) => s.id === first.storeId),
              open = receipts.some((r) => ["paid", "ready"].includes(r.status));
            return `<article class="panel stack"><div class="line-row"><h2>${esc(loc?.name || first.storeId)}</h2><span class="badge">${dateLabel(first.date)}</span></div><p>수령번호 <strong class="total">${esc(first.code)}</strong> ${btn("수령 QR", "qr", `data-code="${esc(first.code)}"`)}</p>${receipts.map((o) => `<div class="entry"><div class="line-row"><strong>${statusName[o.status] || esc(o.status)}</strong><strong>${money(o.total)}</strong></div><p class="meta">결제번호 ${esc(orderNo(o.id))} · ${timeLabel(o.created)}</p>${o.items.map((i) => receiptItem(o, i)).join("")}<div class="actions">${btn("이 주문 문의", "ticket", `data-order="${esc(o.id)}" data-store="${esc(o.storeId)}"`)}${o.canCancel && o.items.some((i) => receiptLeft(o, i) > 0) ? btn("전체 취소 요청", "cancel-order", `data-order="${esc(o.id)}"`) : ""}</div></div>`).join("")}${open ? `<div>${btn("같은 픽업에 더 담기", "extra", `data-store="${esc(first.storeId)}" data-date="${esc(first.date)}"`)}</div>` : ""}</article>`;
          })
          .join("")}</div>`
      : empty(
          "아직 주문이 없습니다.",
          "오늘의 상품을 골라 내 픽업점을 지정해 주세요.",
          link("오늘의 공구 보기", "shop", true),
        ),
    true,
  );
}
function loginPage(mode) {
  const owner = mode === "owner";
  const register = mode === "register";
  const title = owner ? "가맹점 로그인" : register ? "콘브리오 회원가입" : "콘브리오 로그인";
  const social = !owner ? `<div class="social-actions">
    <button type="button" class="social-login kakao" data-shop="social-login" data-provider="kakao"><b aria-hidden="true">●</b> 카카오로 계속하기</button>
    <button type="button" class="social-login naver" data-shop="social-login" data-provider="naver"><b aria-hidden="true">N</b> 네이버로 계속하기</button>
    ${mode==="retry"?'<p role="status">인증이 완료되지 않았습니다. 다시 시도해 주세요.</p>':mode==="connection"?'<p role="status">이 주소의 소셜 로그인 연결을 확인해 주세요.</p>':""}
  </div>` : "";
  const test = data.demo ? `<section class="account-test" aria-label="테스트 로그인"><h2>테스트 로그인</h2><div class="account-test-actions">
    ${[["customer", "구매자"], ["owner", "가맹점주"], ["admin", "최고관리자"]].map(([role, caption]) => `<button type="button" class="btn" data-shop="login" data-role="${role}">${caption}</button>`).join("")}
  </div><p class="account-feedback" role="status" aria-live="polite"></p></section>` : "";
  return `<section class="account-shell" aria-labelledby="login-title">
    ${loginGallery(owner)}
    <div class="account-card">
      <nav class="account-roles" aria-label="로그인 유형"><a href="#login" ${!owner ? 'aria-current="page"' : ""}>구매자</a><a href="#login/owner" ${owner ? 'aria-current="page"' : ""}>가맹점주</a></nav>
      <h1 id="login-title" tabindex="-1">${title}</h1>
      <p class="meta">${owner ? "가맹점 운영, 주문과 픽업을 관리하세요." : "주문 내역과 픽업 일정을 확인하세요."}</p>
      ${data.user ? `<p class="account-signed" role="status">이미 <strong>${esc(data.user.name)}</strong> 님으로 로그인되어 있어요. <a href="#${data.user.role === "customer" ? "my" : "ops"}">${data.user.role === "customer" ? "마이페이지" : "운영 화면"}로 가기</a><button type="button" data-shop="logout">로그아웃</button></p>` : ""}
      ${test}
      ${social}
      ${data.demo || owner ? accountForm(register) : ""}
      ${data.demo && !owner ? `<a class="account-join" href="${register ? "#login" : "#login/register"}">${register ? "이미 계정이 있어요. 로그인" : "처음이신가요? 회원가입"}</a>` : ""}
    </div>
  </section>`;
}
function myPage() {
  const u = data.user;
  if (!u) return requireLogin("마이페이지");
  const today = koreaDay();
  const waiting = data.orders.filter((o) => ["paid", "ready"].includes(o.status));
  const upcoming = waiting.filter((o) => o.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date))[0];
  const overdue = new Set(waiting.filter((o) => o.date < today).map((o) => o.groupId)).size;
  const favorite = data.stores.find((s) => s.id === u.favoriteStore);
  return page(
    "마이페이지",
    "내 회원 자격과 픽업 일정을 확인하세요.",
    `<div class="stack-lg"><section class="panel stack"><div class="profile"><img src="${imageUrl(u.profileImage, `/media/avatar-${Number(u.avatar) || 1}.webp`)}" alt="내 프로필" data-fallback="${Number(u.defaultAvatar || u.avatar) || 1}"><div><h2>${esc(u.name)} 님</h2><p>${u.role === "admin" ? "최고 관리자" : u.role === "owner" ? "가맹점 점주" : u.invited ? "초대 회원" : "일반 회원"}</p></div></div><div class="actions">${btn("프로필 변경", "profile")}${u.role==="customer" ? link("구매자 정보","buyer-profile") : ""}${u.role !== "customer" ? link("운영 대시보드", "ops") : ""}${btn("로그아웃", "logout")}</div><nav class="my-shortcuts" aria-label="마이 바로가기"><a href="#inbox">${icon("bell", 18)}알림함${unread() ? `<strong>${unread()}</strong>` : ""}</a><a href="#wish">${icon("heart", 18)}찜한 상품<strong>${(data.wishes || []).length}</strong></a><a href="#orders">${icon("bag", 18)}픽업·주문<strong>${data.orders.length}</strong></a><a href="#help">${icon("help", 18)}고객센터</a></nav></section>${u.role === "customer" ? `<div class="paired"><section class="panel stack"><h2>다음 픽업</h2>${upcoming ? `<p>${dateLabel(upcoming.date)} · ${esc(data.stores.find((s) => s.id === upcoming.storeId)?.name)}<br>수령번호 <strong>${esc(upcoming.code)}</strong></p>` : "<p>예정된 픽업이 없습니다.</p>"}${overdue ? `<p class="inline-note">수령일이 지난 미수령 픽업 ${overdue}건이 있습니다.</p>` : ""}${link("주문·취소·환불 조회", "orders")}</section><section class="panel stack"><h2>단골 점포</h2><p>${esc(favorite?.name || "단골 점포를 선택해 주세요.")}</p>${mallId ? "" : btn("단골 점포 설정", "stores", 'data-favorite="1"')}</section></div>` : ""}
  <section class="panel stack"><h2>초대 자격과 쿠폰</h2><p>${u.invited ? "초대 코드를 등록한 가맹점에서 회원 할인가가 적용됩니다. 다른 가맹점의 초대 코드도 등록할 수 있어요." : "가맹점에서 받은 초대 코드를 등록하면 그 가맹점에 입장하고 회원 할인가가 열립니다."}</p>${u.role === "customer" ? `<form class="search-form" data-shop-form="invite"><input aria-label="초대 코드" name="code" placeholder="초대 코드 입력" maxlength="64" value="${esc(initialInvite)}" required><button class="btn primary">등록</button></form>` : ""}${u.referral ? `<div>내 추천 코드 <strong>${esc(u.referral)}</strong> ${btn("초대 링크 공유", "share-invite")}</div>` : ""}${data.demo ? `<p class="meta">시연 초대 코드 · ${esc(data.demoInvite)}<br>결제 할인 쿠폰 · PICK500</p>` : ""}</section>
  <section class="panel stack"><h2>관심 방송 · 재공구 신청</h2><div><h3>관심 방송</h3>${data.subscriptions.length ? data.subscriptions.map((id) => `<div class="entry"><a href="#live/${encodeURIComponent(id)}">${esc(findBroadcast(id)?.title || id)} ${icon("chevron", 15)}</a></div>`).join("") : '<p class="meta">알림을 신청한 회차가 없습니다.</p>'}</div><div><h3>재공구 신청</h3>${data.requests.length ? data.requests.map((r) => `<p class="entry">${esc(r.name || r.productId)} · ${esc(data.stores.find((s) => s.id === r.storeId)?.name || "점포 미기록")}</p>`).join("") : '<p class="meta">재공구를 신청한 상품이 없습니다.</p>'}</div></section>
  <form data-shop-form="preferences" class="panel stack"><h2>알림 설정</h2>${[
    ["marketing", "광고성 안내 수신 동의"],
    ["kakao", "카카오 광고성 메시지 수신"],
    ["push", "앱 푸시 수신"],
    ["device", "기기 알림 허용 (시연)"],
  ]
    .map(
      ([k, l]) =>
        `<label class="check"><input type="checkbox" name="${k}" ${u[k] ? "checked" : ""}>${l}</label>`,
    )
    .join("")}<div><button class="btn primary">설정 저장</button></div></form>
  <section class="panel stack"><h2>문의 내역</h2>${data.tickets.length ? data.tickets.map((t) => `<details><summary>${esc(t.subject)} · ${t.reply ? "답변 완료" : "답변 대기"}${t.created ? ` <span class="meta">${timeLabel(t.created)}</span>` : ""}</summary><p>${esc(t.body)}</p>${t.reply ? `<p class="inline-note">답변 · ${esc(t.reply)}</p>` : ""}</details>`).join("") : '<p class="meta">등록한 문의가 없습니다.</p>'}${btn("문의하기", "ticket")}</section></div>`,
    true,
  );
}

let afterLogin = "",
  // 가맹점이 배포한 쿠폰·추천 링크(?store=…&coupon|invite|ref=…)로 바로 들어오면 그 가맹점에 바로 소속시킨다.
  linkStore = params.get("store") && ["coupon", "invite", "ref"].some((k) => params.has(k)) ? params.get("store") : "",
  freshAt = 0;
function openStores(favorite = false) {
  const ops = ["admin", "owner"].includes(data.user?.role);
  const list = ops ? data.stores : enteredStores();
  modal(
    favorite ? "단골 점포 설정" : "내 픽업점 선택",
    `${list.length ? "" : '<p class="meta">가맹점에서 받은 링크나 QR로 들어오면 그 점포에서 장볼 수 있어요. 초대 코드가 있다면 마이페이지에서 등록해 주세요.</p>'}${list.length && !ops ? '<p class="meta">링크·QR·초대 코드로 들어온 가맹점만 표시됩니다.</p>' : ""}${list.map((s) => `<button class="choice ${s.id === (favorite ? data.user?.favoriteStore : data.storeId) ? "active" : ""}" data-shop="select-store" data-id="${esc(s.id)}" data-favorite="${favorite ? "1" : "0"}"><strong>${esc(s.name)}</strong><span class="meta">${esc(s.region)} · ${esc(s.type)}<br>${esc(s.address)} · ${esc(s.hours)}</span></button>`).join("")}${btn("현재 점포 초대 QR", "store-qr")}`,
  );
}
function openTicket(el) {
  if (!data.user) {
    askLogin();
    return;
  }
  const orderId = el.dataset.order || "",
    sid = el.dataset.store || data.storeId;
  modal(
    "문의하기",
    `<form data-shop-form="ticket" class="stack"><label class="field">문의 대상<select name="target"><option value="hq">본사 문의</option><option value="store" ${!orderId ? "selected" : ""}>${esc(data.stores.find((s) => s.id === sid)?.name || store().name)} 문의</option>${orderId ? `<option selected value="order">주문 문의 · ${esc(orderNo(orderId))}</option>` : data.orders.map((o) => `<option value="order|${esc(o.id)}">주문 문의 · ${esc(orderNo(o.id))}</option>`).join("")}</select></label><input type="hidden" name="orderId" value="${esc(orderId)}"><input type="hidden" name="storeId" value="${esc(sid)}"><label class="field">제목<input required name="subject" maxlength="80"></label><label class="field">문의 내용<textarea name="body" required rows="4" maxlength="1000"></textarea></label><button class="btn primary">문의 등록</button></form>`,
  );
}
function openProfile() {
  modal(
    "프로필 변경",
    `<div class="stack"><h3>캐릭터 선택</h3><div class="avatar-grid">${Array.from({ length: 30 }, (_, n) => `<button class="${data.user.avatar === n + 1 ? "current" : ""}" data-shop="avatar" data-value="${n + 1}" aria-label="${n + 1}번 캐릭터 선택"><img src="/media/avatar-${n + 1}.webp" alt=""></button>`).join("")}</div><label class="field">내 사진 선택<input type="file" accept="image/jpeg,image/png,image/webp" data-profile-upload></label>${data.demo ? `<h3>소셜 프로필 시연</h3><div class="actions">${btn("카카오 연결 시연", "social", 'data-provider="kakao"')}${btn("네이버 연결 시연", "social", 'data-provider="naver"')}</div>` : ""}</div>`,
  );
}
async function photoData(file) {
  if (!file || !["image/jpeg", "image/png", "image/webp"].includes(file.type))
    throw Error("JPG, PNG 또는 WebP 사진을 선택해 주세요.");
  if (file.size > 8 * 1024 * 1024)
    throw Error("8MB 이하 사진을 선택해 주세요.");
  const source = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 288;
    const side = Math.min(source.width, source.height);
    canvas
      .getContext("2d")
      .drawImage(
        source,
        (source.width - side) / 2,
        (source.height - side) / 2,
        side,
        side,
        0,
        0,
        288,
        288,
      );
    return canvas.toDataURL("image/jpeg", 0.83);
  } finally {
    source.close();
  }
}
function loginOrigin(el) {
  const sheet = el?.closest("[data-bl-sheet]");
  const broadcast = sheet?.dataset.broadcastId;
  if (broadcast && sheet.closest(".brio-floor, .bl-dock")) return route + "~watch/" + encodeURIComponent(broadcast);
  return broadcast ? "entry/watch/" + encodeURIComponent(broadcast) : route || "home";
}
const resumesLive = (destination) => destination.startsWith("entry/watch/") || destination.includes("~watch/");
function askLogin(el) {
  afterLogin = loginOrigin(el);
  go("login");
}
function joinUrl(hash = route, invite = false) {
  const url = new URL(
    "/",
    document.querySelector('meta[property="og:url"]')?.content ||
      location.origin,
  );
  url.searchParams.set("store", data.storeId);
  if (data.mall) url.searchParams.set("mall", data.mall.storeId);
  url.searchParams.set("source", invite ? "referral" : "kakao");
  if (invite && data.user?.referral)
    url.searchParams.set("invite", data.user.referral);
  const [part, id] = String(hash || "").split("/");
  if (id && ["product", "live"].includes(part))
    url.searchParams.set(
      part === "live" ? "broadcast" : "product",
      decodeURIComponent(id),
    );
  url.hash = hash || "home";
  return url.href;
}
async function share(isInvite = false) {
  const href = joinUrl(isInvite ? "home" : route, isInvite),
    title = `${data.brand.name} · ${store().name}`,
    description = data.brand.slogan;
  if (navigator.share) {
    try {
      await navigator.share({ title, text: description, url: href });
      return;
    } catch (e) {
      if (e.name === "AbortError") return;
    }
  }
  modal(
    "링크 공유",
    `<img src="/media/share.jpg" style="width:100%;aspect-ratio:1200/630;object-fit:cover;border-radius:10px" alt="${esc(data.brand.slogan || "함께 담고, 동네에서 만나요.")}"><p>카카오톡이나 메시지에 아래 링크를 붙여 넣으세요.</p><input aria-label="공유 링크" data-share-url readonly value="${esc(href)}">${btn("링크 복사", "copy", "", true)}`,
  );
}
async function selectStore(sid, favorite = false) {
  if (!data.stores.some((s) => s.id === sid)) return;
  if (favorite) {
    if (!data.user) {
      askLogin();
      return;
    }
    await action("favorite", { storeId: sid });
  }
  if (mallId && sid !== data.storeId) {
    const query = new URLSearchParams({ [data.mallStores.includes(sid) ? "mall" : "store"]: sid });
    location.assign("/?" + query);
    return;
  }
  selectedStore = sid;
  save("pickup", sid);
  const url = new URL(location.href);
  url.searchParams.set("store", sid);
  history.replaceState(null, "", url);
  closeModal();
  await refresh();
  toast(favorite ? "단골 점포를 저장했습니다." : "픽업점을 변경했습니다.");
}
function mergeGuest(guest, previousStore) {
  if (!guest?.length || previousStore !== data.storeId || !data.user) return;
  const items = cart();
  for (const line of guest) {
    const p = findProduct(line.productId);
    if (!p || !p.dates.includes(line.date) || !isOpen(p)) continue;
    const existing = items.find(
      (i) => i.productId === line.productId && i.date === line.date,
    );
    if (existing)
      existing.quantity = Math.min(
        stockFor(p, line.date),
        existing.quantity + line.quantity,
      );
    else
      items.push({
        ...line,
        quantity: Math.min(stockFor(p, line.date), line.quantity),
      });
  }
  writeCart(items);
  save(cartKey("guest", previousStore), []);
}
async function loginDone(guest, sid) {
  closeModal();
  await loadState();
  if (!data.user) throw Error("로그인 정보를 유지할 수 없습니다. 브라우저의 쿠키 설정을 확인해 주세요.");
  mergeGuest(guest, sid);
  if (data.user.role !== "customer" && !resumesLive(afterLogin)) return go("ops");
  return continueBuyer();
}
// 간편로그인 첫 진입 시트(이용 동의 → 프로필 설정). 뒤에는 보던 화면이 그대로 보인다.
function onboardStep() {
  const u = data.user;
  if (u?.role !== "customer") return "";
  return u.needsConsent ? "consent" : u.needsProfile ? "profile" : "";
}
function openOnboard(step) {
  const linked = mallId || linkStore || ((data.entryStores || []).length === 1 ? data.entryStores[0] : "");
  const s = (linked && data.stores.find((x) => x.id === linked)) || (data.user.needsPickup ? null : store());
  showOnboard(step, {
    user: data.user,
    esc,
    storeName: s?.name || "",
    linked: !!linked,
    action,
    done: async () => {
      await loadState();
      await continueBuyer();
    },
    logout: () => {
      const el = document.createElement("button");
      el.dataset.shop = "logout";
      return guarded(() => handleClick(el), el);
    },
  });
}
function enforceConsent() {
  if (data.user?.needsConsent && !["terms", "privacy"].includes(pagePart())) openOnboard("consent");
  else if (document.querySelector('[data-onb="consent"]')) closeOnboard();
}
async function continueBuyer() {
  const step = onboardStep();
  if (step) {
    // 시트 뒤에 보일 화면을 먼저 그린다.
    if (!["mall", "live", "home", "shop", "entry"].includes(pagePart())) go(mallId ? "mall" : linkStore ? "home" : afterLogin || "home");
    return openOnboard(step);
  }
  if (data.user.needsPickup) {
    const allowed = data.entryStores || [];
    // 링크·QR로 들어온 가맹점이 하나뿐이면 고를 필요 없이 그 가맹점에 소속시킨다.
    const linked = mallId && data.mall ? mallId : linkStore && allowed.includes(linkStore) ? linkStore : allowed.length === 1 ? allowed[0] : "";
    if (!linked && !mallId && params.get("catalog")==="mall-stores") return go("mall-stores");
    // 메인화면 플레이어에서 로그인했으면 가맹점 선택으로 보내지 않고 보던 방송으로 돌아간다.
    if (!linked && !resumesLive(afterLogin)) return go("choose-store");
    if (linked) {
      await action("choosePickup",{storeId:linked});
      await loadState();
    }
  }
  const next=afterLogin || (mallId ? "mall" : params.get("catalog")==="mall-stores" ? "mall-stores" : "my");
  afterLogin="";
  go(next);
}
function reconcile() {
  const keep = [];
  for (const i of cart()) {
    const p = findProduct(i.productId);
    if (!p || !isOpen(p) || !p.dates.includes(i.date)) continue;
    const qty = Math.min(i.quantity, stockFor(p, i.date));
    if (qty > 0) keep.push({ ...i, quantity: qty, price: p.price });
  }
  writeCart(keep);
}
function cartPayload(items = cart()) {
  return {
    storeId: data.storeId,
    ...(mallId ? { mallId, accessCode: mallCode } : {}),
    items: items.map(({ productId, quantity, date, price }) => ({
      productId,
      quantity,
      date,
      price,
    })),
  };
}
async function refreshAfter(name, body, message) {
  await action(name, body);
  closeModal();
  await refresh();
  toast(message);
}
async function handleClick(el) {
  const { shop: cmd, id, value } = el.dataset;
  switch (cmd) {
    case "drawer": {
      const homeLink = '<a class="drawer-home" href="#entry">메인으로</a>';
      if (matchMedia("(max-width:830px)").matches || root.querySelector(".brio-house,.brio-floor")) {
        const account = data.user
          ? '<a href="#my">마이페이지</a><button type="button" data-shop="logout">로그아웃</button>'
          : '<a href="#login">로그인</a><a href="#login/register">회원가입</a>';
        modal("층별 안내", `<nav class="brio-drawer-links" aria-label="층별 안내">${buildingNav()}</nav>
          <div class="brio-drawer-footer"><nav class="brio-drawer-account" aria-label="계정">${account}</nav>${homeLink}</div>`);
        dialog.classList.add("nav-drawer","brio-drawer");
        el.setAttribute("aria-expanded","true");
        return;
      }
      const links = root.querySelector(".brio-house") ? buildingNav() : root.querySelector(".partner-site")
          ? franchiseNav() +
            '<a href="#partner-inquiry">가맹 문의</a><a href="#login/owner">가맹점 로그인</a><a href="#home">구매자 홈</a>'
        : nav(pagePart()) +
          '<a href="#my">마이페이지</a><a href="#inbox">알림함</a><a href="#wish">찜한 상품</a><a href="#help">고객센터</a><a href="#franchise">가맹점 안내</a>';
      modal(
        "전체 메뉴",
        '<nav class="drawer-links">' +
          links +
          homeLink + "</nav>",
      );
      dialog.classList.add("nav-drawer");
      el.setAttribute("aria-expanded", "true");
      return;
    }
    case "partner-next":
      return openChapter(id, "smooth");
    case "next-chapter":
      document.getElementById("market-chapter")?.scrollIntoView({
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
      return;
    case "stores":
      if (el.dataset.favorite === "1" && data.user?.role === "customer") return go("choose-store");
      return openStores(el.dataset.favorite === "1");
    case "select-store":
      if (data.user?.role === "customer" && el.dataset.favorite !== "1" && id !== data.storeId) {
        await action("choosePickup", { storeId: id });
        closeModal();
        const destination = new URL("/", location.origin);
        destination.searchParams.set("store", id);
        destination.hash = route || "home";
        location.replace(destination.href);
        return;
      }
      return selectStore(id, el.dataset.favorite === "1");
    case "choose-pickup": {
      await action("choosePickup",{storeId:id});
      selectedStore=id;
      save("pickup",id);
      const next=afterLogin || "shop";
      afterLogin="";
      const destination = new URL("/", location.origin);
      destination.searchParams.set("store",id);
      destination.hash=next;
      location.replace(destination.href);
      return;
    }
    case "search":
      modal(
        "상품 검색",
        '<form data-shop-form="search" class="search-form"><input name="query" aria-label="상품명 검색" placeholder="어떤 상품을 찾으세요?" autofocus><button class="btn primary">검색</button></form>',
      );
      return;
    case "filter":
      currentFilter = value;
      return go("shop/" + value);
    case "quick": {
      const p = findProduct(id);
      if (p) {
        detailQty = 1;
        modal("수령일과 수량 선택", buyForm(p, true));
      }
      return;
    }
    case "dqty": {
      const form = el.closest("form"),
        p = findProduct(form.dataset.id);
      detailQty = Math.max(
        1,
        Math.min(
          stockFor(p, form.elements.date.value),
          detailQty + Number(el.dataset.delta),
        ),
      );
      form.querySelector("[data-qty]").textContent = detailQty;
      form.querySelector("[data-product-sum]").textContent = money(
        detailQty * p.price,
      );
      return;
    }
    case "cart-step":
    case "remove": {
      const items = cart(),
        index = items.findIndex((item) => itemKey(item) === el.dataset.item),
        row = items[index],
        p = findProduct(row?.productId);
      if (!row) return render();
      if (cmd === "remove") items.splice(index, 1);
      else {
        const n = row.quantity + Number(el.dataset.delta);
        if (n < 1) return;
        if (p && n > stockFor(p, row.date)) {
          toast("남은 수량을 초과합니다.");
          return;
        }
        row.quantity = n;
      }
      writeCart(items);
      render();
      return;
    }
    case "reprice":
      await loadState();
      reconcile();
      render();
      toast("현재 판매 조건으로 갱신했습니다. 결제 금액을 다시 확인해 주세요.");
      return;
    case "checkout": {
      if (!data.user) return askLogin();
      const cacheKey = cartKey();
      const payload = cartPayload();
      const quote = read(cacheKey + ":quote", null);
      if (!quote || quote.basket !== JSON.stringify(payload)) {
        render();
        toast("장바구니가 변경되었습니다. 결제 금액을 다시 확인해 주세요.");
        return;
      }
      const couponInput = document.querySelector(
        "form[data-shop-form=quote] input",
      );
      if ((couponInput?.value.trim() || "") !== quote.coupon) {
        save(cartKey() + ":quote", null);
        render();
        toast("변경한 쿠폰을 적용하려면 결제 금액을 다시 확인해 주세요.");
        return;
      }
      let key = read(cartKey() + ":attempt", null);
      if (!key) {
        key = requestKey();
        save(cartKey() + ":attempt", key);
      }
      try {
        const result = await action("checkout", {
          ...payload,
          key,
          coupon: quote.coupon,
          expectedTotal: quote.total,
        });
        const purchased = new Map(payload.items.map((i) => [itemKey(i), i]));
        const remaining = read(cacheKey, []).flatMap((item) => {
          const paid = purchased.get(itemKey(item));
          const quantity = item.quantity - (paid?.price === item.price ? paid.quantity : 0);
          return quantity > 0 ? [{ ...item, quantity }] : [];
        });
        save(cacheKey, remaining);
        save(cacheKey + ":quote", null);
        save(cacheKey + ":attempt", null);
        syncBag();
        toast(
          `${money(result.total ?? quote.total)} 시연 결제를 완료했습니다.`,
        );
        go("orders");
      } catch (err) {
        if (err.status === 409 || err.status === 400) {
          save(cartKey() + ":quote", null);
          await refresh();
        }
        throw err;
      }
      return;
    }
    case "account-fields": {
      const title=root.querySelector("#login-title");
      title?.focus({preventScroll:true});
      title?.scrollIntoView({block:"start",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth"});
      return;
    }
    case "login-needed":
      return askLogin(el);
    case "register-needed":
      afterLogin = loginOrigin(el);
      return go("login/register");
    case "login": {
      const guest = cart(),
        sid = data.storeId;
      const feedback = root.querySelector(".account-feedback");
      if (feedback) feedback.textContent = el.textContent.trim()+" 계정으로 로그인 중입니다.";
      try {
        await action("login", { role: el.dataset.role });
        return await loginDone(guest, sid);
      } catch (error) {
        if (feedback) feedback.textContent = error.message;
        throw error;
      }
    }
    case "logout":
      await action("logout");
      closeModal();
      afterLogin = "";
      if (pagePart() === "entry") await refresh();
      else go("entry");
      return;
    case "profile":
      return openProfile();
    case "social-login": {
      const liveSheet = el.closest("[data-bl-sheet]");
      if (liveSheet) {
        afterLogin = loginOrigin(el);
        liveSheet.close();
      }
      if (data.socialLogin?.[el.dataset.provider]) {
        sessionStorage.setItem("conbrio:social-return",JSON.stringify({ next:afterLogin||route,storeId:data.storeId,mall:mallId,coupon:mallCode,link:linkStore,directory:params.get("catalog")==="mall-stores" }));
        location.assign("/auth/"+el.dataset.provider+"/start");
        return;
      }
      const provider = el.dataset.provider === "kakao" ? "카카오" : "네이버";
      // 시연 환경: 앱 연결 키가 없어도 같은 흐름을 체험한다(서버 socialDemo, 시연 환경에서만 열림).
      if (data.demo)
        return modal(provider + " 간편로그인", `<p>시연 환경이라 실제 ${provider} 대신 시연 계정으로 간편로그인합니다. 실제 운영에서는 ${provider} 로그인 화면으로 넘어갑니다.</p><div class="actions"><button type="button" class="btn primary" data-shop="social-demo" data-provider="${esc(el.dataset.provider)}">시연 ${provider} 간편로그인으로 계속</button></div>`);
      modal(provider + " 간편로그인", '<p>이 사이트에는 아직 '+provider+' 앱 연결 설정이 없습니다.</p><div class="actions">'+link("아이디로 로그인","login")+link("회원가입","login/register")+'</div>');
      return;
    }
    case "social-demo": {
      await action("socialDemo", { provider: el.dataset.provider });
      closeModal();
      toast((el.dataset.provider === "naver" ? "네이버" : "카카오") + " 간편로그인으로 들어왔어요.");
      afterLogin = afterLogin || (pagePart() === "login" ? "" : route);
      await loadState();
      return continueBuyer();
    }
    case "partner-contact":
      modal("어떤 도움이 필요하세요?", `<div class="contact-choices">
        <a href="#partner-inquiry"><strong>창업·가맹 상담</strong><span>매장 후보지, 운영 형태와 예상 비용</span></a>
        <a href="#contact"><strong>콘브리오 이용 문의</strong><span>주문, 픽업, 점포 운영과 서비스 이용</span></a>
        <a href="#help"><strong>자주 묻는 질문</strong><span>구매와 픽업 안내</span></a>
      </div>`);
      return;
    case "avatar":
      return refreshAfter(
        "profile",
        { avatar: Number(value) },
        "캐릭터를 저장했습니다.",
      );
    case "social":
      return refreshAfter(
        "demoSocial",
        { provider: el.dataset.provider },
        "시연 소셜 계정을 연결했습니다.",
      );
    case "subscribe":
      if (!data.user) return askLogin();
      return refreshAfter(
        "subscribe",
        { broadcastId: id },
        "회차 알림 설정을 변경했습니다.",
      );
    case "restock":
      if (!data.user) return askLogin();
      return refreshAfter(
        "restock",
        { productId: id, storeId: data.storeId },
        "재공구 신청을 기록했습니다.",
      );
    case "ticket":
      return openTicket(el);
    case "refund":
      modal(
        "부분 취소·환불 요청",
        `<form data-shop-form="refund" data-id="${esc(id)}" data-order="${esc(el.dataset.order)}" class="stack"><label class="field">환불 요청 수량<input type="number" required name="quantity" min="1" max="${Number(el.dataset.max)}" value="1"></label><label class="field">요청 사유<select name="reason"><option>상품 파손·품질 이상</option><option>구성·수량 누락</option><option>단순 변심</option><option>수령일 방문 불가</option><option>기타</option></select></label><button class="btn primary">환불 요청 등록</button></form>`,
      );
      return;
    case "qr":
      modal(
        "픽업 수령 QR",
        `<div class="stack" style="text-align:center"><img src="/api/qr?code=${encodeURIComponent(el.dataset.code)}" width="190" height="190" style="margin:auto" alt="수령 확인 QR"><p>대체 수령번호 <strong>${esc(el.dataset.code)}</strong></p></div>`,
      );
      return;
    case "store-qr":
      modal(
        "점포 초대 QR",
        `<div class="stack" style="text-align:center"><img src="/api/qr?store=${encodeURIComponent(data.storeId)}&amp;source=storeqr" width="205" height="205" style="margin:auto" alt="${esc(store().name)} 초대 QR"><strong>${esc(store().name)}</strong></div>`,
      );
      return;
    case "extra":
      return openPickupShopping(el.dataset.store, el.dataset.date);
    case "share":
    case "share-invite":
      return share(cmd === "share-invite");
    case "copy": {
      const input = dialog.querySelector("[data-share-url]");
      try {
        await navigator.clipboard.writeText(input.value);
        toast("링크를 복사했습니다.");
      } catch {
        input.focus();
        input.select();
        toast("선택된 링크를 복사해 주세요.");
      }
      return;
    }
    case "continue":
      closeModal();
      return;
    case "wish": {
      if (!data.user) return askLogin();
      const result = await action("wish", { productId: id });
      data.wishes = result.wished
        ? [id, ...data.wishes]
        : data.wishes.filter((x) => x !== id);
      for (const b of root.querySelectorAll(`[data-shop="wish"][data-id="${CSS.escape(id)}"]`)) {
        const p = findProduct(id);
        if (p) b.outerHTML = wishButton(p, b.classList.contains("btn"));
      }
      if (pagePart() === "wish") render();
      toast(result.wished ? "찜한 상품에 담았어요." : "찜을 해제했어요.");
      return;
    }
    case "notices-read":
      await action("noticesRead");
      return refresh();
    case "cancel-order":
      modal(
        "주문 전체 취소 요청",
        `<form data-shop-form="cancel-order" data-order="${esc(el.dataset.order)}" class="stack"><p>입고 전 주문의 남은 상품을 모두 환불 요청합니다. 본사 확인 후 결제 금액이 환불되고 알림함으로 알려드려요.</p><label class="field">취소 사유<select name="reason"><option>단순 변심</option><option>수령일 방문 불가</option><option>다른 상품으로 다시 주문</option><option>기타</option></select></label><button class="btn primary">전체 취소 요청</button></form>`,
      );
      return;
  }
}
async function handleForm(form) {
  const fd = new FormData(form),
    get = (k) => String(fd.get(k) ?? "").trim();
  switch (form.dataset.shopForm) {
    case "buyer-profile":
      await action("buyerProfile",{name:get("name"),phone:get("phone"),address:get("address"),kakao:fd.has("kakao")});
      await loadState();
      return continueBuyer();
    case "mall-access": {
      const url = new URL(location.href);
      url.searchParams.delete("invite");
      url.searchParams.delete("ref");
      url.searchParams.set("coupon", get("accessCode").toUpperCase());
      url.hash = "mall";
      location.assign(url);
      return;
    }
    case "search":
      return go("search/" + encodeURIComponent(get("query")));
    case "signup":
    case "signin": {
      const guest = cart(),
        sid = data.storeId,
        kind = form.dataset.shopForm;
      const credentials = {
        username: get("username"),
        password: String(fd.get("password") ?? ""),
      };
      await action(
        kind,
        kind === "signup"
          ? {
              ...credentials,
              name: get("name"),
              code: get("code"),
              storeId: sid,
            }
          : credentials,
      );
      return loginDone(guest, sid);
    }
    case "invite":
      return refreshAfter(
        "invite",
        { code: get("code") },
        "초대 회원 자격을 등록했습니다.",
      );
    case "preferences":
      return refreshAfter(
        "preferences",
        Object.fromEntries(
          ["marketing", "kakao", "push", "device"].map((k) => [k, fd.has(k)]),
        ),
        "알림 설정을 저장했습니다.",
      );
    case "partner-inquiry":
      await action("lead", {
        name: get("name"),
        phone: get("phone"),
        region: get("region"),
        storeType: get("storeType"),
        body: get("body"),
        agree: fd.has("agree"),
      });
      form.reset();
      toast("본사에 가맹 상담을 접수했습니다.");
      modal(
        "가맹 상담이 접수됐어요.",
        `<p>본사 가맹 담당자가 영업일 기준 2일 안에 연락드릴게요.</p><div class="actions">${link("가맹 안내 다시 보기", "franchise")}${link("구매자 홈", "home", true)}</div>`,
      );
      return;
    case "chat": {
      const input = form.elements.body;
      await action("chat", { broadcastId: form.dataset.id, body: get("body") });
      input.value = "";
      await pollChat();
      input.focus();
      return;
    }
    case "ticket": {
      const target = get("target");
      const orderId =
        target === "order"
          ? get("orderId")
          : target.startsWith("order|")
            ? target.slice(6)
            : "";
      const sid = orderId
        ? data.orders.find((x) => x.id === orderId)?.storeId
        : get("storeId");
      return refreshAfter(
        "ticket",
        {
          subject: get("subject"),
          body: get("body"),
          ...(target !== "hq" ? { storeId: sid } : {}),
          ...(orderId ? { orderId } : {}),
        },
        "문의를 등록했습니다.",
      );
    }
    case "cancel-order":
      return refreshAfter(
        "cancelOrder",
        { orderId: form.dataset.order, reason: get("reason") },
        "전체 취소를 요청했습니다.",
      );
    case "refund":
      return refreshAfter(
        "refundRequest",
        {
          orderId: form.dataset.order,
          productId: form.dataset.id,
          quantity: Number(get("quantity")),
          reason: get("reason"),
        },
        "환불 요청을 접수했습니다.",
      );
    case "add": {
      const p = findProduct(form.dataset.id),
        date = get("date"),
        items = cart();
      if (!p || !isOpen(p) || !p.dates.includes(date))
        throw Error("이 회차의 수령 일정을 다시 선택해 주세요.");
      const count = items
        .filter((i) => i.productId === p.id && i.date === date)
        .reduce((sum, i) => sum + i.quantity, 0);
      if (count + detailQty > stockFor(p, date))
        throw Error(
          `남은 수량은 ${stockFor(p, date)}개입니다. 장바구니에 ${count}개가 담겨 있습니다.`,
        );
      const row = items.find((i) => i.productId === p.id && i.date === date);
      if (row) row.quantity += detailQty;
      else
        items.push({
          productId: p.id,
          name: p.name,
          price: p.price,
          quantity: detailQty,
          date,
        });
      writeCart(items);
      modal(
        "장바구니에 담았어요.",
        `<p>${esc(p.name)} · ${dateLabel(date)} · ${esc(store().name)}</p><div class="actions">${btn(pagePart() === "live" ? "방송으로 돌아가기" : "계속 장보기", "continue")}${link("장바구니 보기", "cart", true)}</div>`,
      );
      return;
    }
    case "quote": {
      if (!data.user) return askLogin();
      const coupon = get("coupon");
      const cacheKey = cartKey();
      const payload = cartPayload();
      const basket = JSON.stringify(payload);
      try {
        const q = await action("quote", { ...payload, coupon });
        if (cacheKey !== cartKey() || basket !== JSON.stringify(cartPayload())) {
          toast("장바구니가 변경되었습니다. 결제 금액을 다시 확인해 주세요.");
          return;
        }
        save(cacheKey + ":quote", { ...q, coupon, basket });
        save(cacheKey + ":attempt", null);
        render();
      } catch (err) {
        save(cartKey() + ":quote", null);
        await refresh();
        throw err;
      }
      return;
    }
  }
}
function listen(target, name, callback) {
  target.addEventListener(name, (e) => {
    const run = callback(e);
    if (run)
      run.catch?.((err) => toast(err.message || "잠시 후 다시 시도해 주세요."));
  });
}
async function guarded(fn, el) {
  if (busy) return;
  busy = true;
  const button = el?.matches("button") ? el : null;
  if (button) button.disabled = true;
  try {
    await fn();
  } finally {
    busy = false;
    if (button?.isConnected) button.disabled = false;
    if (cartChanged) {
      cartChanged = false;
      if (pagePart() === "cart") await render();
    }
  }
}
for (const target of [root, dialog]) {
  listen(target, "click", (e) => {
    const el = e.target.closest("[data-shop]");
    if (el) {
      e.preventDefault();
      return guarded(() => handleClick(el), el);
    }
    const chapter = e.target.closest('a[href^="#franchise/"]');
    if (chapter && chapter.hash === location.hash)
      openChapter(chapter.hash.split("/")[1], "smooth");
    if (target === dialog && e.target.closest('a[href^="#"]')) closeModal();
  });
  target.addEventListener("change", (e) => {
    const select = e.target.closest(
      'form[data-shop-form="add"] select[name="date"]',
    );
    if (!select) return;
    const form = select.form,
      p = findProduct(form.dataset.id);
    detailQty = Math.min(detailQty, stockFor(p, select.value));
    form.querySelector("[data-qty]").textContent = detailQty;
    form.querySelector("[data-product-sum]").textContent = money(
      detailQty * p.price,
    );
  });
  listen(target, "submit", (e) => {
    const form = e.target.closest("[data-shop-form]");
    if (form) {
      e.preventDefault();
      return guarded(() => handleForm(form), e.submitter);
    }
  });
}
listen(dialog, "change", (e) => {
  if (e.target.matches("[data-profile-upload]"))
    return guarded(async () =>
      refreshAfter(
        "profile",
        { photo: await photoData(e.target.files[0]) },
        "프로필 사진을 저장했습니다.",
      ),
    );
});
root.addEventListener(
  "error",
  (e) => {
    const img = e.target;
    if (img.matches?.("img[data-fallback]")) {
      const n = Number(img.dataset.fallback) || 1;
      delete img.dataset.fallback;
      img.src = `/media/avatar-${n}.webp`;
    }
  },
  true,
);
root.addEventListener("change", (event) => {
  if (event.target.matches("[data-sale-date]") && event.target.value)
    go("shop/day/" + event.target.value + (event.target.dataset.kindSuffix || ""));
});
async function fetchState() {
  const query = new URLSearchParams();
  if (selectedStore) query.set("store", selectedStore);
  if (source) query.set("source", source);
  if (initialInvite) query.set("invite", initialInvite);
  if (mallId) {
    query.set("mall", mallId);
    if (params.get("preview") === "1") query.set("preview", "1");
    if (mallCode) query.set("coupon", mallCode);
  }
  return api("/api/state?" + query.toString());
}
function applyState(response) {
  data = response;
  document.documentElement.dataset.buildingStyle = data.appearance?.buildingStyle || "classic";
  document.documentElement.dataset.appFont = data.appearance?.font || "gowunbatang";
  selectedStore = data.storeId;
  save("pickup", selectedStore);
  freshAt = Date.now();
}
async function loadState() {
  applyState(await fetchState());
}
let entryPlayer;
let disconnectFloorMotion;
let dockState = {};
let paintedHash = "",
  liveKey = "";
/** 영상을 다시 불러와야 하는 값만 모은다. 이 값이 같으면 라이브 화면을 새로 그리지 않는다. */
function liveSignature() {
  const [part, arg, view] = route.split("/");
  const b = part === "live" && (findBroadcast(decodeURIComponent(arg || "")) || bestBroadcast());
  return b ? JSON.stringify([b.id, view, b.state, b.watch, b.title, b.start, Date.parse(b.start) <= Date.now(), b.image, b.provider, b.video, b.playbackUrl, b.vodUrl,
    data.user?.id, onboardStep(), data.storeId, data.gate, data.mall?.preview, data.mallStores]) : "";
}
/** 보고 있는 라이브 화면을 영상·채팅은 두고 바뀐 내용만 고친다. 새로 그려야 하면 false. */
function keepLive() {
  const live = root.querySelector(".watch,.lobby");
  if (!live || paintedHash !== location.hash || !liveKey || liveKey !== liveSignature()) return false;
  const [, arg, view] = route.split("/");
  return patchLive(live, livePage(decodeURIComponent(arg || ""), view || ""));
}
/** 배경 갱신으로 화면을 다시 그려도 고른 카테고리와 쓰던 채팅은 남긴다. */
function rememberView() {
  if (paintedHash !== location.hash) return () => {};
  const chips = [...root.querySelectorAll('[data-kind-chip][aria-pressed="true"],[data-mall-kind][aria-pressed="true"]')]
    .map((b) => (b.hasAttribute("data-kind-chip") ? ["data-kind-chip", b.dataset.kindChip] : ["data-mall-kind", b.dataset.mallKind]))
    .filter(([, kind]) => kind && kind !== "전체");
  const chat = root.querySelector(".watch .chat-form [name=body]");
  const draft = chat?.value, typing = chat && chat === document.activeElement;
  return () => {
    for (const [attr, kind] of chips) {
      const chip = root.querySelector(`[${attr}="${CSS.escape(kind)}"]`);
      chip?.closest("[data-kind-scope]")?.setAttribute("data-kind-ready", "1");
      chip?.click();
    }
    const box = draft && root.querySelector(".watch .chat-form [name=body]");
    if (box) {
      box.value = draft;
      if (typing) box.focus();
    }
  };
}
async function render() {
  if (keepLive()) return;
  const restore = rememberView();
  liveKey = "";
  await paint();
  paintedHash = location.hash;
  liveKey = liveSignature();
  restore();
  mountDock();
  // 오래된 LIVE 미니 플레이어(live-dock)는 새 버튼이 붙은 화면에서 숨긴다.
  syncLiveDock();
}
// 서브 페이지 오른쪽 아래 라이브 버튼·미니 플레이어: 층 화면과 같은 플레이어(brio-live)를 문의하기 버튼 위에 단다.
// 열어 둔 미니 플레이어는 다른 서브 페이지로 옮겨도 다시 열어 둔다.
function mountDock() {
  const float = root.querySelector(".float-actions");
  if (entryPlayer || !float || float.closest(".bl-dock")) return;
  // 콘브리오몰은 방송이 없으면 건물 층으로 보내지 않고 버튼을 숨긴다.
  if (float.classList.contains("mall-float") && !data.showcase) return float.remove();
  const host = float.closest(".shop, .partner-site") || root.firstElementChild;
  host.classList.add("bl-dock");
  float.querySelector(".live-shortcut")?.remove();
  const { open, watch } = dockState;
  const matching = watch && [data.showcase, ...data.broadcasts].find(b => b && encodeURIComponent(b.id) === watch);
  const resume = !!(watch && data.user && !onboardStep());
  if (resume) {
    history.replaceState(null, "", location.pathname + location.search + "#" + route);
    if (!matching || !["live","vod"].includes(matching.state)) toast("선택한 방송은 현재 시청할 수 없습니다.");
  }
  entryPlayer = mountBrioLive(root, {data, esc, money, imageUrl, timeLabel, streamMarkup, mountStream, disposeStream,
    broadcast: matching || data.showcase, resume: resume && !!matching,
    reopen: !watch && open && {...open, playing:open.playing && open.id === data.showcase?.id}});
}
async function paint() {
  const previousRoute = route;
  const openPlayer = entryPlayer?.snapshot();
  entryPlayer?.dispose();
  entryPlayer = undefined;
  disconnectFloorMotion?.();
  disconnectFloorMotion = undefined;
  disposeStream();
  route =
    location.hash.slice(1) ||
    (params.get("broadcast")
      ? "live/" + encodeURIComponent(params.get("broadcast"))
      : params.get("product")
        ? "product/" + encodeURIComponent(params.get("product"))
        : params.get("catalog")==="mall-stores" && !mallId
          ? "mall-stores"
        : mallId
          ? "mall"
          : ["store", "invite", "source"].some((key) => params.has(key))
          ? "home"
          : "entry");
  const [baseRoute, floorWatch] = route.split("~watch/");
  route = baseRoute;
  dockState = { open: openPlayer, watch: floorWatch };
  const [part, arg, third, fourth] = route.split("/");
  const pickupDate = extraPickupDate();
  const pickupStore = pickupDate && (part === "extra" ? third : fourth);
  if (pickupStore && pickupStore !== encodeURIComponent(data.storeId)) {
    const target = data.stores.find((s) => encodeURIComponent(s.id) === pickupStore);
    root.innerHTML = shell(page(
      "픽업점을 다시 확인해 주세요.",
      "현재 픽업점이 선택한 주문의 픽업점과 다릅니다.",
      target ? btn(target.name + "에서 더 담기", "extra", `data-store="${esc(target.id)}" data-date="${pickupDate}"`) : link("픽업·주문 보기", "orders"),
    ));
    return;
  }
  if (part === "auth-complete") {
    const saved = sessionStorage.getItem("conbrio:social-return");
    const context = saved ? JSON.parse(saved) : {};
    if (context.mall && mallId !== context.mall) {
      const query=new URLSearchParams({mall:context.mall,source:"kakao"});
      if (context.coupon) query.set("coupon",context.coupon);
      location.replace("/?"+query+"#auth-complete");
      return;
    }
    if (!context.mall && context.directory && params.get("catalog")!=="mall-stores") {
      location.replace("/?source=kakao&catalog=mall-stores#auth-complete");
      return;
    }
    sessionStorage.removeItem("conbrio:social-return");
    if (!data.user) return go("login/retry");
    afterLogin = context.next || "";
    if (context.link) linkStore = context.link;
    if (context.storeId) mergeGuest(read(cartKey("guest",context.storeId),[]),context.storeId);
    return continueBuyer();
  }
  if (part==="mall" && data.mall && data.user?.role==="customer" && (data.user.needsPickup || data.user.needsProfile) && !document.querySelector("[data-onb]"))
    return continueBuyer();
  if (part === "entry") {
    if (mallId) return location.replace("/");
    root.innerHTML = buildingHome(data.appearance.buildingStyle,esc(data.appearance.slogan),!!data.user,data.appearance.marginStyle,data.user ? bagLink("brio-head-cart") : "");
    const requested = arg === "watch" ? route.split("/")[2] : "";
    const matching = requested && [data.showcase, ...data.broadcasts].find(b => b && encodeURIComponent(b.id) === requested);
    const resume = !!(requested && data.user && !onboardStep());
    if (resume) {
      history.replaceState(null, "", location.pathname + location.search + "#entry");
      route = "entry";
      if (!matching || !["live","vod"].includes(matching.state)) toast("선택한 방송은 현재 시청할 수 없습니다.");
    }
    entryPlayer = mountBrioLive(root, { data, esc, money, imageUrl, timeLabel, streamMarkup, mountStream, disposeStream,
      broadcast: matching || data.showcase, resume: resume && !!matching });
    return;
  }
  const marketFloor = part === "shop" && !mallId && !["regular","live","all","daily"].includes(arg);
  if (part === "floor" || marketFloor) {
    const id = marketFloor ? "market" : arg;
    let content = "";
    if (id === "market") content = data.gate && arg === "past" ? floorAccess(id) : dailyPage(arg, true);
    if (id === "studio") content = studioListings();
    if (id === "pickup") content = pickupDesk();
    root.innerHTML = buildingFloor(id,content,data.appearance.buildingStyle) || shell(page("페이지를 찾을 수 없습니다.","",link("건물 전체 보기","entry")));
    disconnectFloorMotion = bindFloorMotion(root.querySelector(".brio-floor"));
    const matching = floorWatch && [data.showcase, ...data.broadcasts].find(b => b && encodeURIComponent(b.id) === floorWatch);
    const resume = !!(floorWatch && data.user && !onboardStep());
    if (resume) {
      history.replaceState(null, "", location.pathname + location.search + "#" + route);
      if (!matching || !["live","vod"].includes(matching.state)) toast("선택한 방송은 현재 시청할 수 없습니다.");
    }
    const reopen = !floorWatch && previousRoute === route && openPlayer;
    entryPlayer = mountBrioLive(root, {data, esc, money, imageUrl, timeLabel, streamMarkup, mountStream, disposeStream,
      broadcast: matching || data.showcase, resume: resume && !!matching,
      reopen: reopen && {...reopen, playing:reopen.playing && reopen.id === data.showcase?.id}});
    return;
  }
  if (part === "franchise") {
    if (!root.querySelector(".partner-scroll")) {
      root.innerHTML = franchise(data.appearance);
      bindPageDots(root);
    }
    openChapter(arg || "live");
    return;
  }
  if (part === "partner-inquiry") {
    root.innerHTML = inquiryPage(data.user);
    return;
  }
  if (part === "ops") {
    if (!data.user || !["owner", "admin"].includes(data.user.role)) {
      root.innerHTML = shell(requireLogin("운영 대시보드"));
      return;
    }
    const { renderOps } = await import("/ops.js");
    await renderOps(root, data, {
      api,
      post,
      toast,
      refresh,
      esc,
      money,
      icon,
      modal,
      closeModal,
      go,
      storeId: data.storeId,
    });
    return;
  }
  let body;
  // 폐쇄몰·라이브커머스는 가맹점 링크·QR·초대로 들어온 고객만 보고 산다.
  const gated =
    data.gate &&
    ["mall", "home", "regular", "shop", "search", "extra", "product", "live", "cart", "wish"].includes(part);
  switch (gated ? "gate" : part) {
    case "gate":
      body = gatePage(part);
      break;
    case "mall":
    case "home":
      body = mallId || part === "mall"
        ? mallPage(data, { esc, grid, day: koreaDay, dateLabel, isOpen, icon, accessAttempted: !!mallCode, imageUrl, timeLabel })
        : home();
      break;
    case "stores":
      if (mallId) return go("mall");
      body = storesPage();
      break;
    case "choose-store":
      if (mallId) return go("mall");
      body=data.user?.role==="customer" ? nearbyPage() : requireLogin("내 동네 가맹점 선택");
      break;
    case "mall-stores":
      if (mallId) return go("mall");
      {
        const style=data.appearance.buildingStyle;
        const market="/media/building/"+(style==="classic"?"":encodeURIComponent(style)+"/")+"market";
        root.innerHTML=`<div class="shop mall-directory"><header class="mall-directory-head">${brand()}<a href="#${data.user?"my":"login"}">${data.user?"마이페이지":"로그인"}</a></header>
          <picture class="mall-directory-image"><source media="(max-width:720px)" srcset="${market}-mobile.webp"><img src="${market}.webp" alt="콘브리오 공동구매 마켓"></picture>
          ${nearbyPage(true)}</div>`;
        bindNearby(root,data.stores.filter(s=>data.mallStores.includes(s.id)),esc,data.demo,true);
        return;
      }
    case "buyer-profile": {
      const u=data.user;
      body=u?.role==="customer" ? page("구매자 프로필","픽업 때 사용할 이름과 연락처를 등록해 주세요.",
        `<form class="panel stack buyer-details" data-shop-form="buyer-profile">
        <label class="field">픽업 닉네임<input name="name" required maxlength="35" autocomplete="nickname" value="${esc(u.name)}"></label>
        <label class="field">휴대전화<input name="phone" required type="tel" autocomplete="tel-national" placeholder="010-1234-5678" value="${esc(u.phone||"")}"></label>
        <label class="field">주소<input name="address" required maxlength="180" autocomplete="street-address" placeholder="도로명 또는 지번 주소" value="${esc(u.address||"")}"></label>
        <label class="check"><input type="checkbox" name="kakao" ${u.kakao&&u.marketing?"checked":""}>우리 매장 공동구매 소식을 카카오톡으로 받기 (선택)</label>
        <button class="btn primary">${u.needsPickup ? (mallId ? esc(store().name)+"에서 장보기" : "저장하고 지점 선택") : "저장"}</button></form>`,true) : requireLogin("구매자 프로필");
      break;
    }
    case "story":
      body = storyPage();
      break;
    case "regular":
      body = page(
        "상시 상품",
        store().name + "에서 받을 수 있는 상시 장보기 상품입니다.",
        grid(data.products.filter((p) => p.category === "regular")),
      );
      break;
    case "shop":
      body = ["regular", "live", "all", "daily"].includes(arg)
        ? listing(part)
        : dailyPage(arg);
      break;
    case "search":
      body = listing(part);
      break;
    case "extra": {
      const extraDate = extraPickupDate();
      body = page(
        "이번 픽업에 더 담기",
        `${store().name} · ${dateLabel(extraDate)}`,
        grid(
          data.products.filter(
            (p) => isOpen(p) && (!extraDate || p.dates.includes(extraDate)),
          ).map((p) => extraDate ? { ...p, date: extraDate, stock: stockFor(p, extraDate) } : p),
        ),
      );
      break;
    }
    case "product":
      body = productDetail(decodeURIComponent(arg || ""));
      break;
    case "live":
      body = livePage(decodeURIComponent(arg || ""), route.split("/")[2] || "");
      break;
    case "cart":
      body = cartScreen();
      break;
    case "orders":
      body = ordersPage();
      break;
    case "login":
      body = loginPage(arg);
      break;
    case "my":
      body = myPage();
      break;
    case "inbox":
      body = inboxPage();
      break;
    case "wish":
      body = wishPage();
      break;
    case "help":
      body = helpPage();
      break;
    case "contact":
      body = page("문의하기", "문의할 내용에 맞는 창구를 고르면 더 빨리 답을 받을 수 있어요.", `${infoCards("어떤 문의인가요?", [
        ["주문·결제", "결제 금액, 주문 내역, 같은 날 여러 번 주문한 묶음처럼 주문 자체에 관한 문의는 본사로 남겨 주세요."],
        ["픽업·수령 일정", "매장 운영 시간, 수령일 방문이 어려운 경우처럼 수령에 관한 내용은 내 픽업점으로 남기면 점주님이 바로 확인해요."],
        ["상품 이상·환불", "받은 상품에 문제가 있으면 픽업·주문 메뉴에서 상품별 환불을 요청하거나, 상품 상태를 적어 본사에 문의해 주세요."],
        ["라이브·계정", "방송 시청, 로그인, 닉네임과 알림 설정에 관한 문의도 본사가 확인해 알림함으로 답해 드려요."],
      ])}<div class="panel stack"><h2>장보기·픽업·점포 운영</h2><p>본사나 픽업점에 문의를 남기고 마이페이지에서 답변을 확인하세요. 주문 날짜, 상품명, 수령번호를 함께 적어 주시면 확인이 빨라요.</p><div class="actions">${btn("이용 문의 남기기", "ticket", "", true)}${link("자주 묻는 질문", "help")}${link("주문·수령번호 확인", "orders")}</div></div><div class="panel stack"><h2>매장을 열고 싶으신가요?</h2><p>희망 지역과 매장 보유 여부, 보관 공간과 운영 가능 시간을 남겨 주시면 본사 가맹 담당자가 연락드려요.</p><div class="actions">${link("창업·가맹 상담", "partner-inquiry", true)}${link("가맹 운영 살펴보기", "franchise")}</div></div>`, true);
      break;
    case "terms":
    case "privacy":
      body = policyPage(part);
      break;
    default:
      body = page(
        "페이지를 찾을 수 없습니다.",
        "",
        link("홈으로 돌아가기", "home"),
      );
      break;
  }
  root.innerHTML = shell(body);
  bindMall(root);
  const deals=root.querySelector("[data-mall-deals]");
  if (deals) deals.addEventListener("click",event=>{
    const filter=event.target.closest("[data-mall-kind]");
    if (!filter) return;
    for (const button of deals.querySelectorAll("[data-mall-kind]")) button.setAttribute("aria-pressed",String(button===filter));
    for (const product of deals.querySelectorAll("article.product")) product.hidden=filter.dataset.mallKind!=="전체" && product.dataset.kind!==filter.dataset.mallKind;
  });
  if (root.querySelector(".brio-nearby")) bindNearby(root,enteredStores(),esc,data.demo);
  if (part === "login") bindLoginGallery(root);
  if (part === "live") mountStream(root.querySelector(".player video"));
  pollChat(true);
  if (part === "inbox" && unread()) {
    action("noticesRead")
      .then(() => {
        for (const n of data.notices) n.read = 1;
        const bell = root.querySelector('.head-acts a[href="#inbox"]');
        if (bell) bell.innerHTML = icon("bell");
      })
      .catch(() => {});
  }
}
async function refresh() {
  const rev = ++serial;
  try {
    const response = await fetchState();
    if (rev !== serial) return;
    applyState(response);
    await render();
    enforceConsent();
  } catch (e) {
    if (rev !== serial) return;
    if (root.childElementCount) {
      toast(e.message);
      return;
    }
    root.innerHTML = `<div class="shop"><div class="wrap main-area"><div class="panel stack"><h2>콘브리오를 불러오지 못했습니다.</h2><p>${esc(e.message)}</p><button class="btn" id="retry-shop">다시 시도</button></div></div></div>`;
    document.querySelector("#retry-shop").onclick = () => {
      root.innerHTML = "";
      refresh();
    };
  }
}
window.addEventListener("hashchange", () => {
  closeModal();
  window.scrollTo(0, 0);
  refresh();
});
// 코드나 검색어를 쓰는 중에는 배경 갱신으로 화면을 다시 그리지 않는다. 시청 화면은 제자리에서 바뀌므로 괜찮다.
function typing() {
  const el = document.activeElement;
  return !!el && root.contains(el) && !el.closest(".watch") && el.matches("input:not([type=checkbox],[type=radio],[type=date]),textarea") && !!el.value.trim();
}
document.addEventListener("visibilitychange", () => {
  if (
    document.visibilityState === "visible" &&
    !dialog.open &&
    !typing() &&
    Date.now() - freshAt > 45000 &&
    ["home", "mall", "live", "shop", "cart","floor"].includes(pagePart())
  )
    refresh();
});
// A viewer can keep the same link open while headquarters starts or ends the show.
setInterval(async () => {
  const playingMini = root.querySelector(".bl-mute")?.closest("[data-bl-card]");
  if (
    !data ||
    document.hidden ||
    busy ||
    dialog.open || root.querySelector(".bl-sheet[open]") ||
    (!playingMini && !["home", "mall", "live", "shop","floor"].includes(pagePart()))
  )
    return;
  const previous = data,
    hash = location.hash,
    revision = serial;
  try {
    const next = await fetchState();
    if (
      data !== previous ||
      hash !== location.hash ||
      revision !== serial ||
      busy ||
      dialog.open || root.querySelector(".bl-sheet[open]")
    )
      return;
    if (playingMini) {
      if (!playingMini.isConnected) return;
      const id = playingMini.dataset.blCard;
      const show = [next.showcase, ...next.broadcasts].find(b => b?.id === id);
      const previousShow = [previous.showcase, ...previous.broadcasts].find(b => b?.id === id);
      applyState(next);
      if (show?.watch && show.state === previousShow?.state && previous.gate === next.gate && previous.user?.id === next.user?.id) {
        entryPlayer?.updateProducts(show, next);
      } else {
        await render();
      }
      return;
    }
    const changed = ["products", "broadcasts", "showcase", "stores", "user", "mall", "appearance"].some(
      (key) => JSON.stringify(previous[key]) !== JSON.stringify(next[key]),
    );
    if (changed && !typing()) {
      applyState(next);
      await render();
    }
  } catch {
    /* Keep the current page readable during a temporary network interruption. */
  }
}, 15000);
bindGroupbuy();
// 오른쪽 아래 LIVE 버튼·미니 플레이어(#app 밖에 두어 화면을 옮겨도 재생이 이어진다).
startLiveDock({
  data: () => data,
  part: () => (location.hash.slice(1) ? pagePart() : mallId ? "mall" : pagePart()),
  esc,
  money,
  imageUrl,
  quick: (id) => {
    const el = document.createElement("button");
    el.dataset.shop = "quick";
    el.dataset.id = id;
    return guarded(() => handleClick(el), el);
  },
  socialLogin: (provider) => {
    const el = document.createElement("button");
    el.dataset.shop = "social-login";
    el.dataset.provider = provider;
    return guarded(() => handleClick(el), el);
  },
});
refresh();
