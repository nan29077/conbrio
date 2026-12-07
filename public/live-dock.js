// 오른쪽 아래 LIVE 버튼과 미니 플레이어.
// 페이지를 다시 그려도(#app 교체) 재생이 끊기지 않도록 #app 밖(body)에 따로 둔다.
// 화면 전환 뒤 상태는 #app 변경을 지켜보며 맞춘다. 가맹점 경유 고객이 아니면(data.gate) 띄우지 않는다.
const SHOW_ON = new Set(["home", "mall", "shop", "floor", "product", "regular", "search", "extra", "cart", "wish", "stores", "orders", "my", "inbox", "help", "contact", "choose-store", "mall-stores"]);
import { watchGate } from "./live-gate.js";
const POS_KEY = "conbrio:live-dock-pos";
const STATE = { live: "LIVE", paused: "잠시 멈춤", scheduled: "방송 예정", rehearsal: "방송 준비", vod: "다시보기", ended: "방송 종료", processing: "다시보기 준비" };

let ctx;
let host;
let current = null; // 열려 있는 방송 id
let muted = true;
let tick;

const pad = (n) => String(n).padStart(2, "0");
function until(start) {
  const left = Date.parse(start) - Date.now();
  if (!Number.isFinite(left) || left <= 0) return "곧 시작";
  const s = Math.floor(left / 1000), d = Math.floor(s / 86400);
  if (d >= 1) return `${d}일 ${pad(Math.floor((s % 86400) / 3600))}시간 뒤`;
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}

/** 띄울 방송: 생방송 > 가장 가까운 예정 방송 > 최근 다시보기. */
function pick(data) {
  const list = data?.broadcasts || [];
  return (
    list.find((b) => b.state === "live") ||
    list.find((b) => b.state === "paused") ||
    list.filter((b) => ["scheduled", "rehearsal"].includes(b.state)).sort((a, b) => Date.parse(a.start) - Date.parse(b.start))[0] ||
    list.filter((b) => b.state === "vod").sort((a, b) => Date.parse(b.start) - Date.parse(a.start))[0] ||
    null
  );
}

function source(b) {
  if (!["live", "vod"].includes(b.state)) return "";
  if (b.provider === "ivs") return (b.state === "vod" ? b.vodUrl : b.playbackUrl) || "";
  return ctx.imageUrl(b.video, "/media/sample.mp4");
}

function videoMarkup(b) {
  const { esc, imageUrl } = ctx;
  // 간편로그인 회원이 아니면 재생 주소가 없다. 로그인 안내를 보여준다.
  if (b.watch === false) return watchGate(b, { esc, imageUrl, user: ctx.data().user }, "data-ld");
  const poster = imageUrl(b.image, "/media/live.webp");
  const url = source(b);
  const hls = url.toLowerCase().endsWith(".m3u8");
  // HLS는 기본 지원 브라우저(사파리 등)에서만 미니 재생하고, 그 밖에는 크게 보기로 안내한다.
  const playable = url && (!hls || document.createElement("video").canPlayType("application/vnd.apple.mpegurl"));
  if (!playable)
    return `<img class="ld-poster" src="${poster}" alt="${esc(b.title)} 방송 화면">${["scheduled", "rehearsal"].includes(b.state) ? `<div class="ld-wait"><span>방송 시작까지</span><strong data-ld-until="${esc(b.start)}">${esc(until(b.start))}</strong></div>` : url ? `<div class="ld-wait"><span>크게 보기에서 재생돼요</span></div>` : ""}`;
  return `<video playsinline autoplay loop ${muted ? "muted" : ""} preload="metadata" poster="${poster}" src="${esc(url)}"></video><button type="button" class="ld-mute" data-ld="mute" aria-pressed="${!muted}" aria-label="${muted ? "소리 켜기" : "소리 끄기"}">${muted ? "🔇" : "🔊"}</button>`;
}

function productRow(b) {
  const { esc, money, imageUrl } = ctx;
  const products = ctx.data().products || [];
  const ids = b.featuredProduct ? [b.featuredProduct] : (b.productIds || []).slice(0, 3);
  const items = ids.map((id) => products.find((p) => p.id === id)).filter(Boolean);
  if (!items.length) return "";
  return `<div class="ld-products">${b.featuredProduct ? '<p class="ld-now">지금 소개 중</p>' : '<p class="ld-now">방송 상품</p>'}${items
    .map(
      (p) =>
        `<div class="ld-product"><a href="#product/${encodeURIComponent(p.id)}"><img src="${imageUrl(p.image)}" alt="" loading="lazy"><span><b>${esc(p.name)}</b><small>${p.priceType === "live" ? "라이브 특가 " : ""}${money(p.price)}</small></span></a>${p.stock > 0 && !(Date.parse(p.deadline) <= Date.now()) ? `<button type="button" data-ld="quick" data-id="${esc(p.id)}">담기</button>` : ""}</div>`,
    )
    .join("")}</div>`;
}

function panelMarkup(b) {
  const { esc } = ctx;
  const on = b.state === "live";
  return `<div class="ld-panel" role="dialog" aria-label="라이브 미니 플레이어" data-state="${esc(b.state)}" data-watch="${b.watch === false ? "no" : "yes"}">
    <header class="ld-head" data-ld-drag><span class="ld-state ${on ? "on" : ""}">${on ? "● " : ""}${esc(STATE[b.state] || b.state)}</span><strong>${esc(b.title)}</strong>
      <a class="ld-icon" href="#live/${encodeURIComponent(b.id)}${b.watch === false ? "" : "/watch"}" data-ld="expand" aria-label="라이브 크게 보기" title="크게 보기">⤢</a><button type="button" class="ld-icon" data-ld="close" aria-label="미니 플레이어 닫기" title="닫기">✕</button></header>
    <div class="ld-screen">${videoMarkup(b)}</div>
    ${productRow(b)}
    <a class="ld-watch" href="#live/${encodeURIComponent(b.id)}${b.watch === false ? "" : "/watch"}" data-ld="expand">${on ? "라이브 크게 보고 채팅하기" : ["vod"].includes(b.state) ? "다시보기 크게 보기" : "방송 안내·알림 신청"}</a>
  </div>`;
}

function buttonMarkup(b) {
  const on = b.state === "live";
  return `<button type="button" class="ld-fab ${on ? "on" : ""}" data-ld="toggle" aria-expanded="${!!current}" aria-label="본사 라이브 미니 플레이어 ${current ? "닫기" : "열기"}"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="m10 9 5 3-5 3z"/></svg><span>LIVE</span>${on ? '<i aria-hidden="true"></i>' : ""}</button>`;
}

/** 버튼 위치: 문의하기 버튼 바로 위, 없으면 모바일 하단 메뉴 위, 그 밖에는 오른쪽 아래. */
function place() {
  if (!host || host.hidden) return;
  const contact = document.querySelector("#app .float-actions .contact");
  const nav = document.querySelector("#app .bottom-nav");
  const navVisible = nav && nav.getBoundingClientRect().height > 0 && getComputedStyle(nav).display !== "none";
  let bottom = 24;
  if (contact && contact.getBoundingClientRect().height) bottom = window.innerHeight - contact.getBoundingClientRect().top + 8;
  else if (navVisible && nav.closest(".mall-navigation")) bottom = window.innerHeight - nav.querySelector("a").getBoundingClientRect().bottom;
  else if (navVisible) bottom = window.innerHeight - nav.getBoundingClientRect().top + 13;
  host.style.setProperty("--ld-bottom", Math.round(bottom) + "px");
  const contactRight = contact?.getBoundingClientRect();
  if (contactRight?.width) host.style.setProperty("--ld-right", Math.round(window.innerWidth - contactRight.right) + "px");
  else host.style.removeProperty("--ld-right");
}

function restorePos(panel) {
  try {
    const pos = JSON.parse(sessionStorage.getItem(POS_KEY) || "null");
    if (pos && window.innerWidth > 720) panel.style.transform = `translate(${pos.x}px, ${pos.y}px)`;
  } catch {}
}

function open(b) {
  current = b.id;
  render(b);
  const video = host.querySelector("video");
  if (video) {
    video.addEventListener("loadedmetadata", () => {
      if (video.videoWidth && video.videoHeight)
        host.querySelector(".ld-screen").style.aspectRatio = video.videoWidth + " / " + video.videoHeight;
    });
    video.play?.().catch(() => {});
  }
}

function close() {
  current = null;
  const b = pick(ctx.data());
  if (b) render(b);
}

function render(b) {
  host.innerHTML = (current ? panelMarkup(b) : "") + buttonMarkup(b);
  const panel = host.querySelector(".ld-panel");
  if (panel) restorePos(panel);
  document.body.classList.add("live-dock-on");
  place();
}

/** 방송 상태·소개 상품만 바뀌었으면 영상은 두고 머리와 상품 줄만 고친다. */
function refreshPanel(b) {
  const panel = host.querySelector(".ld-panel");
  if (!panel) return render(b);
  const screenState = panel.dataset.state;
  if ((screenState && screenState !== b.state) || panel.dataset.watch !== (b.watch === false ? "no" : "yes")) {
    open(b);
    return;
  }
  panel.dataset.state = b.state;
  const head = panel.querySelector(".ld-state");
  if (head) {
    head.className = "ld-state" + (b.state === "live" ? " on" : "");
    head.textContent = (b.state === "live" ? "● " : "") + (STATE[b.state] || b.state);
  }
  const row = panel.querySelector(".ld-products");
  const fresh = productRow(b);
  if (row) row.outerHTML = fresh || "";
  else if (fresh) panel.querySelector(".ld-screen").insertAdjacentHTML("afterend", fresh);
  const fab = host.querySelector(".ld-fab");
  if (fab) fab.outerHTML = buttonMarkup(b);
}

export function syncLiveDock() {
  if (!ctx) return;
  const data = ctx.data();
  const part = ctx.part();
  const b = pick(data);
  const allowed = b && data && !data.gate && SHOW_ON.has(part) && !(data.user && ["owner", "admin"].includes(data.user.role) && part === "ops");
  if (!allowed) {
    if (host && !host.hidden) {
      host.hidden = true;
      host.querySelector("video")?.pause();
      document.body.classList.remove("live-dock-on");
    }
    // 크게 보기로 가면 미니 플레이어는 닫는다(영상 두 개가 함께 재생되지 않도록).
    if (part === "live" && current) {
      current = null;
      if (host) host.innerHTML = "";
    }
    return;
  }
  host.hidden = false;
  if (current && current !== b.id) current = b.id;
  if (current) {
    const panel = host.querySelector(".ld-panel");
    if (panel && panel.querySelector("strong")?.textContent === b.title) refreshPanel(b);
    else open(b);
    host.querySelector("video")?.play?.().catch(() => {});
  } else render(b);
}

function drag(event) {
  const handle = event.target.closest("[data-ld-drag]");
  if (!handle || event.target.closest("a,button") || window.innerWidth <= 720) return;
  const panel = handle.closest(".ld-panel");
  const m = /translate\((-?[\d.]+)px, (-?[\d.]+)px\)/.exec(panel.style.transform) || [0, 0, 0];
  const start = { x: event.clientX, y: event.clientY, ox: Number(m[1]), oy: Number(m[2]) };
  handle.setPointerCapture(event.pointerId);
  const move = (e) => {
    const x = Math.min(0, start.ox + e.clientX - start.x);
    const y = Math.max(-(window.innerHeight - 200), Math.min(0, start.oy + e.clientY - start.y));
    panel.style.transform = `translate(${x}px, ${y}px)`;
  };
  const up = () => {
    handle.removeEventListener("pointermove", move);
    handle.removeEventListener("pointerup", up);
    const n = /translate\((-?[\d.]+)px, (-?[\d.]+)px\)/.exec(panel.style.transform);
    if (n) sessionStorage.setItem(POS_KEY, JSON.stringify({ x: Number(n[1]), y: Number(n[2]) }));
  };
  handle.addEventListener("pointermove", move);
  handle.addEventListener("pointerup", up);
}

/** 한 번만 호출: c = { data(), part(), esc, money, imageUrl, quick(id) } */
export function startLiveDock(c) {
  if (ctx) return;
  ctx = c;
  host = document.createElement("aside");
  host.className = "live-dock";
  host.hidden = true;
  host.setAttribute("aria-label", "본사 라이브");
  document.body.append(host);
  host.addEventListener("pointerdown", drag);
  host.addEventListener("click", (event) => {
    const el = event.target.closest("[data-ld]");
    if (!el) return;
    const act = el.dataset.ld;
    const b = pick(ctx.data());
    if (act === "toggle") {
      if (!b) return;
      if (current) close();
      else open(b);
    } else if (act === "close") close();
    else if (act === "mute") {
      const video = host.querySelector("video");
      muted = !muted;
      if (video) {
        video.muted = muted;
        if (!muted) video.play?.().catch(() => {});
      }
      el.setAttribute("aria-pressed", String(!muted));
      el.setAttribute("aria-label", muted ? "소리 켜기" : "소리 끄기");
      el.textContent = muted ? "🔇" : "🔊";
    } else if (act === "quick") ctx.quick(el.dataset.id);
    else if (act === "social-login") ctx.socialLogin(el.dataset.provider);
    // expand: 링크 그대로 #live/id로 이동한다. 이동 뒤 sync가 미니 플레이어를 닫는다.
  });
  const app = document.getElementById("app");
  new MutationObserver(() => syncLiveDock()).observe(app, { childList: true });
  addEventListener("resize", place);
  clearInterval(tick);
  tick = setInterval(() => {
    for (const el of host.querySelectorAll("[data-ld-until]")) el.textContent = until(el.dataset.ldUntil);
  }, 1000);
  syncLiveDock();
}
