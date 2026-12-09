// 메인화면(콘브리오 빌딩) 라이브 플레이어.
// PC는 슬로건 위에 플레이어를, 모바일은 헤더에 방송 버튼을 표시한다.
// 방송 중이면 라이브, 없으면 지난 방송(VOD)을 보여 주고, 두 경우 모두 방송 상품을 담을 수 있다.
// 영상은 로그인 회원에게만 열린다(서버가 data.showcase.watch=false면 재생 주소를 보내지 않음).
// 이 때 플레이어를 누르면 로그인 시트(카카오·네이버 · 또는 · 회원가입·일반 로그인)가 뜬다.
// 색은 건물 디자인 변수(--brio-*)를 그대로 써서 건물 스타일이 바뀌면 함께 바뀐다.

import { miniPlayerProduct } from "./live-product.js";

const svg = (d, size = 18) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ico = {
  play: '<path d="M7 4.5v15l12-7.5-12-7.5Z" fill="currentColor"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  mute: '<path d="M4 9h4l5-4v14l-5-4H4V9Z"/><path d="m17 9 4 6M21 9l-4 6"/>',
  sound: '<path d="M4 9h4l5-4v14l-5-4H4V9Z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/>',
  expand: '<path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  cart: '<circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M3 4h2l2.4 11.2a1 1 0 0 0 1 .8h9.2a1 1 0 0 0 1-.8L20 8H6.2"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  signal: '<path d="M5.5 5a10 10 0 0 0 0 14m13-14a10 10 0 0 1 0 14M8 8a5.5 5.5 0 0 0 0 8m8-8a5.5 5.5 0 0 1 0 8"/><path d="m10.5 9.5 4 2.5-4 2.5Z" fill="currentColor" stroke-width="1.3"/>',
};

// 예정 시각이 지났는데 아직 시작 전이면 "방송 예정" 대신 곧 시작한다고 알린다.
const late = (b) => ["scheduled", "rehearsal"].includes(b.state) && Date.parse(b.start) <= Date.now();
const label = (b) => (b.state === "live" ? "LIVE" : b.state === "paused" ? "잠시 멈춤" : b.state === "vod" ? "다시보기" : late(b) ? "곧 시작" : "방송 예정");
const openLabel = (b) => ({live:"라이브 보기", paused:"방송 확인", vod:"다시보기", scheduled:"방송 예정"}[b.state] || "방송 보기");

function screen(b, c, playNow) {
  const { esc, imageUrl, streamMarkup } = c;
  const poster = imageUrl(b.image, "/media/live.webp");
  const canPlay = b.watch !== false && ["live", "vod"].includes(b.state);
  const playing = canPlay && playNow;
  const preview = !playing && ["live", "vod"].includes(b.state) && b.provider === "demo"
    ? "/media/showcase-preview.webp" : poster;
  const media = playing
    ? `<img class="bl-ambient" src="${poster}" alt="" aria-hidden="true">` + streamMarkup(b, esc, imageUrl).replace("<video controls", "<video autoplay muted loop")
    : `<img src="${preview}" alt="${esc(b.title)} 방송 미리보기" loading="lazy">`;
  let controls = "";
  if (!playing && ["live", "vod"].includes(b.state)) {
    const guest = b.watch === false;
    controls = `<button type="button" class="bl-gate" data-bl="${guest ? "login" : "play"}"><span>${svg(ico.play, 15)}지금 시청하기</span></button>`;
  } else if (playing) {
    controls = `<button type="button" class="bl-mute" data-bl="mute" aria-label="소리 켜기">${svg(ico.mute, 17)}</button>`;
  } else if (["scheduled", "rehearsal"].includes(b.state)) {
    controls = `<div class="bl-wait">${svg(ico.clock, 16)}<span>${late(b) ? "곧 시작해요" : esc(c.timeLabel(b.start)) + " 방송 예정"}</span></div>`;
  }
  return `<div class="bl-screen${!playing && ["live", "vod"].includes(b.state) ? " is-preview" : ""}">${media}<span class="bl-shade"></span><span class="bl-state${b.state === "live" ? " on" : ""}">${label(b)}</span>${controls}</div>`;
}

function products(b, c) {
  const { data, esc, money, imageUrl } = c;
  if (!["live", "paused", "vod"].includes(b.state)) return "";
  if (data.gate)
    return `<div class="bl-note">${svg(ico.cart, 17)}<div><strong>방송 상품 ${b.productIds?.length || 0}개</strong><p>가맹점 링크·QR로 입장하면 담을 수 있어요.</p></div></div>`;
  const p = miniPlayerProduct(b, data.products);
  if (!p) return "";
  const open = p.stock > 0 && !(Date.parse(p.deadline) <= Date.now()) && !data.mall?.preview;
  return `<div class="bl-items"><div class="bl-item"><a href="#product/${encodeURIComponent(p.id)}"><img src="${imageUrl(p.image)}" alt="" loading="lazy" width="46" height="46"><span><b>${esc(p.name)}</b><small>${p.regular > p.price ? `<em>${Math.round(((p.regular - p.price) / p.regular) * 100)}%</em>` : ""}${money(p.price)}</small></span></a>${
    open ? `<button type="button" class="bl-buy" data-shop="quick" data-id="${esc(p.id)}">${svg(ico.cart, 15)}구매</button>` : '<span class="bl-closed">마감</span>'
  }</div></div>`;
}

function productBody(items) {
  if (!items) return "";
  const body = `<div class="bl-body">${items}</div>`;
  return matchMedia("(max-height:520px)").matches
    ? `<details class="bl-extras"><summary>방송 상품</summary>${body}</details>` : body;
}

function card(b, c, playNow, kind) {
  const { esc } = c;
  const inListing = !c.data.gate && c.data.broadcasts.some((x) => x.id === b.id);
  const big = playNow && inListing;
  const items = playNow ? products(b, c) : "";
  const more = big ? `<a class="bl-more" href="#live/${encodeURIComponent(b.id)}/watch" aria-label="크게 보고 채팅하기" title="크게 보고 채팅하기">${svg(ico.expand, 15)}</a>`
    : inListing && !["live", "vod"].includes(b.state) ? `<a class="bl-more" href="#live/${encodeURIComponent(b.id)}" aria-label="방송 안내 보기" title="방송 안내 보기">${svg(ico.expand, 15)}</a>` : "";
  return `<section class="bl-card bl-${kind}" aria-label="본사 방송" data-bl-card="${esc(b.id)}">
    ${screen(b, c, playNow)}
    ${kind === "panel" ? `<button type="button" class="bl-x bl-panel-close" data-bl="close" aria-label="미니 플레이어 닫기">${svg(ico.close, 16)}</button>` : ""}
    <div class="bl-head"><strong class="bl-title">${esc(b.title)}</strong>${more}</div>
    ${productBody(items)}
  </section>`;
}

function loginSheet(b, c) {
  return `<dialog class="bl-sheet" data-bl-sheet data-broadcast-id="${c.esc(b.id)}" aria-labelledby="bl-login-title"><div class="bl-dim" data-bl="close-sheet"></div><div class="bl-sheet-box">
    <button type="button" class="bl-x" data-bl="close-sheet" aria-label="닫기">${svg(ico.close, 16)}</button>
    <span class="bl-badge"><img src="/media/mark.svg" alt="" width="38" height="38"><i>${svg(ico.lock, 12)}</i></span>
    <h2 id="bl-login-title">로그인하고 ${b.state === "vod" ? "다시보기" : "라이브"} 보기</h2>
    <p>${c.esc(b.title)}</p>
    <div class="bl-social"><button type="button" class="social-login kakao" data-shop="social-login" data-provider="kakao"><b aria-hidden="true">●</b> 카카오로 3초 만에 시작하기</button><button type="button" class="social-login naver" data-shop="social-login" data-provider="naver"><b aria-hidden="true">N</b> 네이버로 3초 만에 시작하기</button></div>
    <div class="bl-or"><span>또는</span></div>
    <div class="bl-plain"><button type="button" data-shop="register-needed">회원가입</button><button type="button" data-shop="login-needed">일반 로그인</button></div>
    <small class="bl-small">콘브리오 회원이면 누구나 볼 수 있어요. 로그인하면 이 화면으로 돌아와요.</small>
  </div></dialog>`;
}

/** 메인화면을 그린 뒤 호출한다. c = { data, esc, money, imageUrl, timeLabel, streamMarkup, mountStream } */
export function mountBrioLive(root, c) {
  // 서브 페이지(.bl-dock)는 층 화면처럼 오른쪽 아래 버튼과 미니 플레이어만 쓴다. 버튼·플레이어는 문의하기 버튼 묶음 안에 둔다.
  const house = root.querySelector(".brio-house, .brio-floor, .bl-dock");
  let b = c.broadcast;
  if (!house) return;
  const dock = house.classList.contains("bl-dock");
  const floor = dock || house.classList.contains("brio-floor");
  const mount = dock ? house.querySelector(".float-actions") : floor ? house : house.querySelector(".brio-mast");
  const account = floor ? mount : mount.querySelector(".brio-head-account");
  const buttonClass = floor ? "bl-fab bl-floor-fab" : "bl-fab";
  if (!b) {
    if (!floor || !house.classList.contains("room-studio")) {
      account.insertAdjacentHTML("afterbegin", `<a class="${buttonClass}" href="#floor/studio" aria-label="라이브 방송 안내">${svg(ico.signal, 18)}</a>`);
    }
    return;
  }
  const intro = house.querySelector(".brio-intro");
  if (intro) intro.insertAdjacentHTML("afterbegin", card(b, c, false, "pc"));
  account.insertAdjacentHTML("afterbegin", `<button type="button" class="${buttonClass}${floor && b.state === "live" ? " is-live" : ""}" data-bl="toggle" aria-label="${openLabel(b)}" aria-controls="brio-mini-player" aria-expanded="false" title="${openLabel(b)}">${svg(ico.signal, 18)}</button>`);
  mount.insertAdjacentHTML("beforeend", `<div class="bl-pop${floor ? " bl-floor-pop" : ""}" id="brio-mini-player" data-bl-pop hidden></div>`);
  house.insertAdjacentHTML("beforeend", loginSheet(b, c));
  let pc = house.querySelector(".bl-pc");
  const pop = house.querySelector("[data-bl-pop]");
  const fab = house.querySelector(".bl-fab");
  const sheet = house.querySelector("[data-bl-sheet]");
  const canPlay = () => b.watch && ["live", "vod"].includes(b.state);
  let frameTimer;
  function refreshFrames(scope) {
    clearInterval(frameTimer);
    const image = scope?.querySelector(".is-preview > img");
    const source = b.previewUrl || (b.watch && b.provider === "ivs" ? b.playbackUrl : "");
    if (!image || !source || b.state !== "live") return;
    if (/\.(mp4|m3u8)$/i.test(source)) {
      const clip = document.createElement("video");
      clip.defaultMuted = true;
      clip.muted = true;
      clip.autoplay = true;
      clip.playsInline = true;
      clip.loop = /\.mp4$/i.test(source);
      clip.poster = image.src;
      clip.setAttribute("aria-hidden", "true");
      clip.addEventListener("error", () => {
        if (clip.isConnected) clip.replaceWith(image);
      }, { once:true });
      if (clip.loop) clip.src = source;
      else clip.dataset.hls = source;
      const feedback = document.createElement("p");
      feedback.className = "stream-feedback";
      feedback.hidden = true;
      image.replaceWith(clip, feedback);
      c.mountStream(clip);
      return;
    }
    const nextFrame = () => {
      if (!image.isConnected) return clearInterval(frameTimer);
      if (document.hidden) return;
      const url = new URL(source);
      url.searchParams.set("frame", String(Date.now()));
      const frame = new Image();
      frame.onload = () => { if (image.isConnected) image.src = frame.src; };
      frame.src = url.href;
    };
    nextFrame();
    frameTimer = setInterval(nextFrame, 15000);
  }
  function start(scope, focus = true) {
    if (!canPlay()) return;
    clearInterval(frameTimer);
    c.disposeStream();
    const kind = scope === pop ? "panel" : "pc";
    const markup = card(b, c, true, kind);
    if (scope === pop) pop.innerHTML = markup;
    else pc.outerHTML = markup;
    const current = house.querySelector(".bl-" + kind);
    if (kind === "pc") pc = current;
    c.mountStream(current.querySelector("video"));
    if (focus) current.querySelector(".bl-mute")?.focus({ preventScroll:true });
  }
  const desktop = matchMedia("(min-width: 831px)");
  const inline = () => !floor && desktop.matches;
  function changeLayout() {
    const watching = !!(desktop.matches ? pop : pc)?.querySelector(".bl-mute");
    setOpen(false, false);
    c.disposeStream();
    pc.outerHTML = card(b, c, false, "pc");
    pc = house.querySelector(".bl-pc");
    if (desktop.matches) {
      if (watching) start(pc);
      else refreshFrames(pc);
    } else if (watching) {
      setOpen(true);
      start(pop);
    }
  }
  if (!floor) desktop.addEventListener("change", changeLayout);
  function setOpen(open, returnFocus = true) {
    fab.setAttribute("aria-expanded", String(open));
    fab.setAttribute("aria-label", open ? "방송 닫기" : openLabel(b));
    if (open) {
      pop.innerHTML = card(b, c, false, "panel");
      pop.hidden = false;
      refreshFrames(pop);
      if (returnFocus) pop.querySelector(".bl-gate, .bl-panel-close")?.focus({preventScroll:true});
    } else {
      clearInterval(frameTimer);
      if (pop.querySelector("video")) c.disposeStream();
      pop.hidden = true;
      pop.innerHTML = "";
      if (returnFocus) fab.focus({ preventScroll: true });
    }
  }
  if (c.resume && canPlay()) {
    if (!inline()) setOpen(true, false);
    start(inline() ? pc : pop);
  } else if (floor && c.reopen) {
    setOpen(true, false);
    if (c.reopen.playing) {
      start(pop, false);
      const mute = pop.querySelector(".bl-mute");
      if (mute && !c.reopen.muted) mute.click();
    }
  } else if (inline()) {
    refreshFrames(pc);
  }
  house.addEventListener("keydown", event => {
    if (event.key === "Escape" && !pop.hidden && !sheet.open) setOpen(false);
  });
  house.addEventListener("click", (event) => {
    if (!pop.hidden && !event.target.closest('.bl-pop,.bl-fab,.bl-sheet,[data-bl="toggle"]')) setOpen(false, false);
    const el = event.target.closest("[data-bl]");
    if (!el) return;
    const act = el.dataset.bl;
    if (act === "toggle") setOpen(pop.hidden);
    else if (act === "close") setOpen(false);
    else if (act === "login") sheet.showModal();
    else if (act === "close-sheet") sheet.close();
    else if (act === "play") start(el.closest(".bl-pc") || pop);
    else if (act === "mute") {
      const v = el.closest(".bl-screen").querySelector("video");
      if (!v) return;
      v.muted = !v.muted;
      el.innerHTML = svg(v.muted ? ico.mute : ico.sound, 17);
      el.setAttribute("aria-label", v.muted ? "소리 켜기" : "소리 끄기");
    }
  });
  return {
    snapshot() {
      if (!floor || pop.hidden) return null;
      return { id:b.id, playing:!!pop.querySelector(".bl-mute"), muted:pop.querySelector("video")?.muted };
    },
    updateProducts(show, data) {
      const previous = products(b, c);
      b = show;
      c.data = data;
      const next = products(b, c);
      const active = house.querySelector(".bl-mute")?.closest(".bl-card");
      if (!active || next === previous) return;
      const prior = active.querySelector(":scope > .bl-extras,:scope > .bl-body");
      const expanded = prior?.open;
      prior?.remove();
      active.insertAdjacentHTML("beforeend", productBody(next));
      const details = active.querySelector(".bl-extras");
      if (expanded && details) details.open = true;
    },
    dispose() {
      desktop.removeEventListener("change", changeLayout);
      clearInterval(frameTimer);
    }
  };
}
