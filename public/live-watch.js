// 라이브 송출(시청) 화면 — 셀러브릭스 라이브 화면 구성을 콘브리오 디자인으로 옮겼다.
// PC: 왼쪽 아이콘 레일 · 가운데 9:16 방송 · 오른쪽 360px 패널(탭 + 채팅)
// 모바일: 전체 화면 방송 위에 상단 바 · 오른쪽 세로 아이콘 · 채팅 오버레이, 아래에 소개 상품 바와 입력줄
// 채팅 폴링(shop.js pollChat)은 [data-chat] 안의 [data-chat-list]·[data-chat-pin]·채팅 폼을 그대로 쓴다.

const svg = (d, size = 20) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ico = {
  back: '<path d="M15 18 9 12l6-6"/>',
  bag: '<path d="M5 7h14l1 14H4L5 7Z"/><path d="M9 7a3 3 0 0 1 6 0"/>',
  cart: '<circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M3 4h2l2.4 11.2a1 1 0 0 0 1 .8h9.2a1 1 0 0 0 1-.8L20 8H6.2"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
  gift: '<rect x="3" y="8" width="18" height="5" rx="1"/><path d="M5 13v8h14v-8M12 8v13M12 8S10.5 3 8 4.5 9 8 12 8Zm0 0s1.5-5 4-3.5S15 8 12 8Z"/>',
  bell: '<path d="M6 16c1.5-1.6 1.5-3.4 1.5-6.5a4.5 4.5 0 0 1 9 0c0 3.1 0 4.9 1.5 6.5H6Z"/><path d="M10 19a2 2 0 0 0 4 0"/>',
  share: '<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="m8.2 10.8 7.6-4.4M8.2 13.2l7.6 4.4"/>',
  home: '<path d="M4 11 12 4l8 7v9H4v-9Z"/><path d="M10 20v-5h4v5"/>',
  sound: '<path d="M4 9h4l5-4v14l-5-4H4V9Z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/>',
  mute: '<path d="M4 9h4l5-4v14l-5-4H4V9Z"/><path d="m17 9 4 6M21 9l-4 6"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3 3.9M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7a9.6 9.6 0 0 0 4.3-1"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  play: '<path d="M7 4.5v15l12-7.5-12-7.5Z"/>',
  send: '<path d="M4 12 20 4l-6 16-3-7-7-1Z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  pin: '<path d="M12 21s-6-5.4-6-11a6 6 0 0 1 12 0c0 5.6-6 11-6 11Z"/><circle cx="12" cy="10" r="2.2"/>',
  tag: '<path d="M3 12V4h8l10 10-8 8L3 12Z"/><circle cx="7.5" cy="8" r="1.2"/>',
  refund: '<path d="M4 4v6h6"/><path d="M5 15a8 8 0 1 0 1.5-8.5L4 10"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a5 5 0 0 1 3.5 6"/>',
};

const tabs = [
  ["products", "상품", "bag"],
  ["schedule", "편성", "calendar"],
  ["intro", "라이브 소개", "info"],
  ["benefits", "혜택", "gift"],
];

export function watchMarkup(c) {
  const { b, data, esc, money, imageUrl, productPriceLabel, isOpen, timeLabel, dateLabel, stateName, store, streamMarkup } = c;
  const products = b.productIds.map((id) => data.products.find((p) => p.id === id)).filter(Boolean);
  const onAir = ["live", "paused"].includes(b.state);
  const isLive = b.state === "live";
  const featured = onAir ? products.find((p) => p.id === b.featuredProduct) : null;
  const subscribed = data.subscriptions.includes(b.id);
  const cartCount = c.cartCount || 0;
  const preview = !!data.mall?.preview;
  const off = (p) => (p.regular > p.price ? Math.round(((p.regular - p.price) / p.regular) * 100) : 0);
  const priceLine = (p) =>
    `${off(p) ? `<b class="w-off">${off(p)}%</b>` : ""}<b class="w-price">${money(p.price)}</b>`;
  const buyable = (p) => isOpen(p) && !preview;

  const bar = (p) =>
    `<div class="w-bar"><img src="${imageUrl(p.image)}" alt="" width="48" height="48"><div class="w-bar-text"><p>${esc(p.name)}</p><div>${priceLine(p)}<small>${esc(productPriceLabel(p))}</small></div></div>${
      buyable(p)
        ? `<button type="button" class="w-bar-cart" data-shop="quick" data-id="${esc(p.id)}" aria-label="${esc(p.name)} 장바구니 담기">${svg(ico.cart, 18)}</button><button type="button" class="w-bar-buy" data-shop="quick" data-id="${esc(p.id)}">구매하기</button>`
        : '<span class="w-bar-closed">마감</span>'
    }</div>`;

  const row = (p, n) =>
    `<div class="w-row${featured?.id === p.id ? " is-featured" : ""}" data-live-product="${esc(p.id)}"><a class="w-thumb" href="#product/${encodeURIComponent(p.id)}"><img src="${imageUrl(p.image)}" alt="" loading="lazy" width="68" height="68"><span class="w-no">#${n + 1}</span><span class="w-onair">LIVE</span></a><div class="w-row-text"><a href="#product/${encodeURIComponent(p.id)}">${esc(p.name)}</a><div>${priceLine(p)}</div>${off(p) ? `<s>${money(p.regular)}</s>` : ""}<span class="w-chip">${svg(ico.pin, 11)} ${dateLabel(p.date)} 동네 픽업</span></div>${
      buyable(p)
        ? `<button type="button" class="w-row-cart" data-shop="quick" data-id="${esc(p.id)}" aria-label="${esc(p.name)} 담기">${svg(ico.cart, 15)}</button>`
        : '<span class="w-bar-closed">마감</span>'
    }</div>`;

  const panes = {
    products: products.length
      ? products.map(row).join("")
      : `<p class="w-empty">${svg(ico.bag, 32)}<br>이 가맹점에 배정된 방송 상품이 아직 없습니다</p>`,
    schedule: data.broadcasts
      .map(
        (r) =>
          `<a class="w-sched${r.id === b.id ? " on" : ""}" href="#live/${encodeURIComponent(r.id)}/watch"><span class="w-sched-state${r.state === "live" ? " live" : ""}">${esc(["scheduled", "rehearsal"].includes(r.state) && Date.parse(r.start) <= Date.now() ? "곧 시작" : stateName[r.state] || "")}</span><strong>${esc(r.title)}</strong><small>${timeLabel(r.start)} · 상품 ${r.productIds.length}개</small></a>`,
      )
      .join(""),
    intro: `<h3>${svg(ico.info, 13)} 라이브 소개</h3><div class="w-card"><p>콘브리오 본사가 직접 고른 제철 상품을 번호 순서대로 소개합니다. 모든 가맹점 콘브리오몰에서 함께 보는 방송이고, 주문한 상품은 <strong>${esc(store().name)}</strong>에서 받습니다.</p></div>
      <h3>${svg(ico.pin, 13)} 내 픽업점</h3><a class="w-card w-store" href="#stores"><strong>${esc(store().name)}</strong><small>${esc(store().address || "")}</small><small>${esc(store().hours ? "픽업 " + store().hours : "")}</small></a>
      <h3>${svg(ico.eye, 13)} 방송 정보</h3><div class="w-stats"><div><b data-live-watching-stat>-</b><small>지금 시청</small></div><div><b>${products.length}</b><small>방송 상품</small></div><div><b data-live-talkers>-</b><small>채팅 참여</small></div></div>`,
    benefits: [
      ["tag", "라이브 특가", "방송이 진행되는 동안에만 적용되는 회차별 가격이에요."],
      ["pin", "택배 대신 동네 픽업", "주문한 상품은 고른 날짜에 가까운 가맹점에서 받아요."],
      ["gift", "초대 회원가", "가맹점에서 받은 초대 코드를 등록하면 회원 공구가가 열려요."],
      ["bell", "방송·픽업 알림", "알림을 받으면 방송 시작과 픽업 준비 소식을 알려드려요."],
      ["refund", "문제가 있으면 환불 요청", "받은 상품에 문제가 있으면 주문 내역에서 사유와 함께 요청해요."],
    ]
      .map(([i, t, d]) => `<div class="w-benefit">${svg(ico[i], 18)}<div><strong>${t}</strong><small>${d}</small></div></div>`)
      .join(""),
  };

  const stateBox = !onAir
    ? `<div class="w-state">${b.state === "scheduled" || b.state === "rehearsal" ? `${svg(ico.clock, 36)}<strong>방송 예정</strong><small>${Date.parse(b.start) <= Date.now() ? "곧 시작해요. 잠시만 기다려 주세요" : `${timeLabel(b.start)}에 시작해요`}</small>` : `<strong>${b.state === "vod" ? "다시보기" : "방송 종료"}</strong><small>${b.state === "vod" ? "지난 방송을 다시 볼 수 있어요" : "다시보기를 준비하고 있어요"}</small>`}</div>`
    : "";
  const liveTag = isLive
    ? `<span class="w-live"><i></i>LIVE</span><span class="w-viewers" data-live-watching hidden>${svg(ico.eye, 11)}<b>0</b></span>`
    : `<span class="w-tag">${esc(["scheduled", "rehearsal"].includes(b.state) && Date.parse(b.start) <= Date.now() ? "곧 시작" : stateName[b.state] || "")}</span>`;
  const alarm = `<button type="button" class="w-alarm${subscribed ? " on" : ""}" data-shop="subscribe" data-id="${esc(b.id)}" aria-pressed="${subscribed}">${svg(ico.bell, 13)}${subscribed ? "알림 받는 중" : "알림 받기"}</button>`;
  const cartLink = (cls) =>
    `<a class="${cls}" href="#cart" aria-label="장바구니">${svg(ico.cart, 18)}${cartCount ? `<em>${cartCount > 9 ? "9+" : cartCount}</em>` : ""}</a>`;
  const host = `<span class="w-host"><img src="/media/mark.svg" alt="" width="32" height="32"><span><strong>콘브리오 본사 LIVE</strong><small>${esc(store().name)} 픽업</small></span></span>`;

  return `<div class="watch" data-live-stage="${esc(b.id)}" data-chat="${esc(b.id)}" data-tab="products">
  <nav class="w-rail" aria-label="라이브 메뉴">
    <a class="w-icon" href="#live/${encodeURIComponent(b.id)}" data-watch-back aria-label="뒤로">${svg(ico.back, 18)}</a>
    ${isLive ? '<span class="w-rail-live"><i></i>LIVE</span>' : ""}
    <div class="w-rail-tabs">${tabs.map(([k, label, i]) => `<button type="button" class="w-icon" data-watch-tab="${k}" title="${label}" aria-label="${label}"${k === "products" ? ' aria-pressed="true"' : ""}>${svg(ico[i], 20)}</button>`).join("")}</div>
    <div class="w-rail-foot">${cartLink("w-icon")}<button type="button" class="w-icon" data-shop="share" title="공유" aria-label="공유">${svg(ico.share, 20)}</button><a class="w-icon" href="#home" title="콘브리오몰" aria-label="콘브리오몰 홈">${svg(ico.home, 20)}</a></div>
  </nav>
  <section class="w-stage">
    <div class="w-video player">
      ${streamMarkup(b, esc, imageUrl).replace("<video controls", "<video autoplay muted")}
      <div class="w-shade"></div>
      ${stateBox}
      <header class="w-top">
        <div class="w-top-row"><a class="w-round" href="#live/${encodeURIComponent(b.id)}" data-watch-back aria-label="뒤로 가기">${svg(ico.back, 17)}</a>${host}${alarm}</div>
        <div class="w-top-row w-top-sub">${liveTag}<button type="button" class="w-round" data-watch-clean aria-label="화면 정리" title="화면 정리">${svg(ico.eyeOff, 16)}</button>${cartLink("w-round")}</div>
      </header>
      <p class="w-title">${esc(b.title)}</p>
      <button type="button" class="w-unclean" data-watch-clean aria-label="메뉴 보기">${svg(ico.eye, 18)}<small>메뉴 보기</small></button>
      <div class="w-side">${[
        ["products", "상품", "bag"],
        ["intro", "소개", "info"],
        ["benefits", "혜택", "gift"],
        ["schedule", "편성", "calendar"],
      ].map(([k, label, i]) => `<button type="button" data-watch-sheet="${k}">${svg(ico[i], 18)}<small>${label}</small></button>`).join("")}<button type="button" data-watch-mute>${svg(ico.mute, 18)}<small>소리끔</small></button><button type="button" data-shop="share">${svg(ico.share, 18)}<small>공유</small></button></div>
      <div class="w-controls"><button type="button" class="w-round" data-watch-mute aria-label="소리 켜기/끄기">${svg(ico.mute, 18)}</button><button type="button" class="w-round" data-watch-play aria-label="재생/일시정지">${svg(ico.pause, 18)}</button></div>
      <div class="w-feature w-feature-pc" data-live-featured>${featured ? bar(featured) : ""}</div>
    </div>
  </section>
  <aside class="w-panel">
    <div class="w-panel-head">${host}${isLive ? '<span class="w-onair-tag"><i></i>ON AIR</span>' : ""}${alarm}</div>
    <p class="w-panel-title">${esc(b.title)}</p>
    <div class="w-tabs" role="tablist">${tabs.map(([k, label]) => `<button type="button" role="tab" data-watch-tab="${k}" aria-selected="${k === "products"}">${label}</button>`).join("")}</div>
    <div class="w-panes"><div class="w-sheet-head"><strong data-watch-sheet-title>방송 상품</strong><button type="button" data-watch-sheet="" aria-label="닫기">×</button></div>${Object.entries(panes)
      .map(([k, html]) => `<div class="w-pane w-pane-${k}" data-pane="${k}">${html}</div>`)
      .join("")}</div>
    <div class="w-chat"><span class="w-chat-count" data-chat-count></span>
      <div class="chat-pin w-pin" data-chat-pin hidden></div>
      <ol class="chat-list w-chat-list" data-chat-list aria-live="polite" aria-label="채팅 메시지"><li class="meta">채팅을 불러오는 중입니다.</li></ol>
    </div>
    <div class="w-bottom">
      <div class="w-feature w-feature-m" data-live-featured>${featured ? bar(featured) : ""}</div>
      <div class="w-inputrow">
        <button type="button" class="w-products-btn" data-watch-sheet="products">${svg(ico.bag, 16)}<span>라이브상품</span>${products.length ? `<em>${products.length}</em>` : ""}</button>
        ${c.composer}
      </div>
    </div>
  </aside>
  ${products.map((p) => `<template data-live-card="${esc(p.id)}">${bar(p)}</template>`).join("")}
</div>`;
}

/**
 * 같은 방송을 보는 동안 재고·가격·알림·장바구니만 제자리에서 바꾼다.
 * 영상, 열어 둔 탭, 쓰던 채팅은 그대로 둔다. 구성이 달라 맞출 수 없으면 false를 돌려준다.
 */
export function patchLive(live, html) {
  const box = document.createElement("template");
  box.innerHTML = html;
  const next = box.content.querySelector(live.matches(".watch") ? ".watch" : ".lobby");
  if (!next) return false;
  const pairs = [];
  for (const sel of [
    ".w-pane-products", ".w-pane-schedule", ".w-store", ".w-stats > div:nth-child(2)", ".w-alarm", ".w-products-btn",
    "template[data-live-card]", ".lb-card", ".lb-head > .lb-alarm", ".lb-count", 'a[href="#cart"]',
  ]) {
    const from = [...live.querySelectorAll(sel)], to = [...next.querySelectorAll(sel)];
    if (from.length !== to.length) return false;
    from.forEach((el, i) => pairs.push([el, to[i]]));
  }
  for (const [el, fresh] of pairs) {
    for (const { name, value } of fresh.attributes) if (el.getAttribute(name) !== value) el.setAttribute(name, value);
    if (el.innerHTML !== fresh.innerHTML) el.innerHTML = fresh.innerHTML;
  }
  // 소개 상품 칸은 다음 채팅 조회 때 새 가격으로 다시 채운다.
  delete live.dataset.featured;
  return true;
}

const sheetTitles = { products: "방송 상품", schedule: "방송 편성", intro: "라이브 소개", benefits: "라이브 혜택" };

if (typeof document !== "undefined" && !window.__liveWatch) {
  window.__liveWatch = true;
  // 버튼 그림은 영상의 실제 상태를 따른다(자동재생이 막히거나 영상이 끝난 때도 맞는다).
  const syncControls = ({ target: video }) => {
    const watch = video.matches?.("video") && video.closest(".watch");
    if (!watch) return;
    for (const m of watch.querySelectorAll("[data-watch-play]")) m.querySelector("svg").outerHTML = svg(video.paused ? ico.play : ico.pause, 18);
    for (const m of watch.querySelectorAll("[data-watch-mute]")) {
      m.querySelector("svg").outerHTML = svg(video.muted ? ico.mute : ico.sound, 18);
      const label = m.querySelector("small");
      if (label) label.textContent = video.muted ? "소리끔" : "소리";
    }
  };
  for (const type of ["play", "pause", "volumechange", "loadeddata"]) document.addEventListener(type, syncControls, true);
  document.addEventListener("click", (event) => {
    const watch = event.target.closest?.(".watch");
    if (!watch) return;
    const tab = event.target.closest("[data-watch-tab]");
    if (tab) {
      const k = tab.dataset.watchTab;
      watch.dataset.tab = k;
      for (const t of watch.querySelectorAll("[data-watch-tab]")) {
        const on = t.dataset.watchTab === k;
        t.setAttribute(t.getAttribute("role") === "tab" ? "aria-selected" : "aria-pressed", String(on));
      }
      return;
    }
    const sheet = event.target.closest("[data-watch-sheet]");
    if (sheet) {
      const k = sheet.dataset.watchSheet;
      if (k) {
        watch.dataset.sheet = k;
        watch.dataset.tab = k;
        const title = watch.querySelector("[data-watch-sheet-title]");
        if (title) title.textContent = sheetTitles[k] || "";
      } else delete watch.dataset.sheet;
      return;
    }
    // 시트 바깥(방송 화면)을 누르면 시트를 닫는다.
    if (watch.dataset.sheet && !event.target.closest(".w-panes")) delete watch.dataset.sheet;
    if (event.target.closest("[data-watch-clean]")) {
      watch.classList.toggle("is-clean");
      return;
    }
    if (event.target.closest("[data-watch-mute]")) {
      const video = watch.querySelector("video");
      if (!video) return;
      video.muted = !video.muted;
      return;
    }
    if (event.target.closest("[data-watch-play]")) {
      const video = watch.querySelector("video");
      if (!video) return;
      if (video.paused) video.play().catch(() => {});
      else video.pause();
      return;
    }
    // 뒤로: 라이브 대문(#live/<id>)으로 간다(링크 그대로).
  });
}
