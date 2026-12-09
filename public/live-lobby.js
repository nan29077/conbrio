// 라이브 대문 화면 — 구매자가 라이브 링크로 처음 들어왔을 때 보는 화면.
// 셀러브릭스 라이브 대문 구성(채널 머리 · 미리보기 · 오른쪽 아이콘 메뉴 · 방송 소개 · 예약 라이브 · 몰 바로가기)을
// 콘브리오 디자인과 말로 옮겼다.
// #live/<id>        → 대문
// #live/<id>/watch  → 송출 화면(live-watch.js). 영상 자격이 없으면(b.watch === false) 대문 위에 간편로그인 시트를 연다.
// 로그인 시트: 카카오·네이버 간편로그인을 먼저 두고, '또는' 아래에 회원가입·일반 로그인을 둔다(로그인 회원이면 누구나 시청).

const svg = (d, size = 20) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ico = {
  back: '<path d="M15 18 9 12l6-6"/>',
  bell: '<path d="M6 16c1.5-1.6 1.5-3.4 1.5-6.5a4.5 4.5 0 0 1 9 0c0 3.1 0 4.9 1.5 6.5H6Z"/><path d="M10 19a2 2 0 0 0 4 0"/>',
  notice: '<path d="M4 10v4h3l6 4V6L7 10H4Z"/><path d="M17 9a4 4 0 0 1 0 6"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z"/><path d="M9 8h6M9 12h6"/>',
  cart: '<circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M3 4h2l2.4 11.2a1 1 0 0 0 1 .8h9.2a1 1 0 0 0 1-.8L20 8H6.2"/>',
  gift: '<rect x="3" y="8" width="18" height="5" rx="1"/><path d="M5 13v8h14v-8M12 8v13M12 8S10.5 3 8 4.5 9 8 12 8Zm0 0s1.5-5 4-3.5S15 8 12 8Z"/>',
  share: '<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="m8.2 10.8 7.6-4.4M8.2 13.2l7.6 4.4"/>',
  play: '<path d="M7 4.5v15l12-7.5-12-7.5Z"/>',
  mute: '<path d="M4 9h4l5-4v14l-5-4H4V9Z"/><path d="m17 9 4 6M21 9l-4 6"/>',
  sound: '<path d="M4 9h4l5-4v14l-5-4H4V9Z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  pin: '<path d="M12 21s-6-5.4-6-11a6 6 0 0 1 12 0c0 5.6-6 11-6 11Z"/><circle cx="12" cy="10" r="2.2"/>',
  store: '<path d="M4 9 5.5 4h13L20 9M4 9h16v11H4V9Z"/><path d="M9 20v-5h6v5"/>',
  tag: '<path d="M3 12V4h8l10 10-8 8L3 12Z"/><circle cx="7.5" cy="8" r="1.2"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  chevron: '<path d="m9 5 7 7-7 7"/>',
};

const liveHref = (b, watch) => `#live/${encodeURIComponent(b.id)}${watch ? "/watch" : ""}`;

export function lobbyMarkup(c) {
  const { b, data, esc, money, imageUrl, timeLabel, dateLabel, stateName, store, streamMarkup, cartCount = 0, sheet = false } = c;
  const isLive = b.state === "live";
  const onAir = ["live", "paused"].includes(b.state);
  const canWatch = b.watch !== false;
  const products = b.productIds.map((id) => data.products.find((p) => p.id === id)).filter(Boolean);
  const subscribed = data.subscriptions.includes(b.id);
  const shop = store();
  // 점포가 콘브리오몰을 공개했으면 몰로, 아니면 그 점포의 공구 홈으로 보낸다.
  const mallOpen = !!shop.id && (data.mallStores || []).includes(shop.id);
  const upcoming = data.broadcasts.filter((r) => r.id !== b.id && ["scheduled", "rehearsal"].includes(r.state));
  const playable = canWatch && ["live", "vod"].includes(b.state);

  // 미리보기: 자격이 있으면 소리 끈 영상, 없으면 방송 사진만 보인다(서버가 재생 주소를 보내지 않는다).
  const poster = imageUrl(b.image, "/media/live.webp");
  const screen = playable
    ? `<div class="lb-player player">${streamMarkup(b, esc, imageUrl).replace("<video controls", "<video autoplay muted loop")}</div>`
    : `<img class="lb-poster" src="${poster}" alt="${esc(b.title)} 방송 화면">`;
  const stateChip = isLive
    ? '<span class="lb-live"><i></i>LIVE</span>'
    : `<span class="lb-tag">${esc(["scheduled", "rehearsal"].includes(b.state) && Date.parse(b.start) <= Date.now() ? "곧 시작" : stateName[b.state] || "")}</span>`;
  const watchLabel = isLive ? "지금 시청하기" : b.state === "paused" ? "방송 화면 보기" : b.state === "vod" ? "다시보기" : "방송 화면 보기";
  const alarm = (r, cls = "lb-alarm") => {
    const on = data.subscriptions.includes(r.id);
    return `<button type="button" class="${cls}${on ? " on" : ""}" data-shop="subscribe" data-id="${esc(r.id)}" aria-pressed="${on}">${svg(ico.bell, 14)}${on ? "알림 받는 중" : "알림 받기"}</button>`;
  };
  const menu = [
    ["#inbox", "공지사항", "notice"],
    ["#my", "마이페이지", "user"],
    ["#orders", "주문내역", "receipt"],
    ["#cart", "장바구니", "cart", cartCount],
  ]
    .map(
      ([href, label, i, n]) =>
        `<a href="${href}" aria-label="${label}">${svg(ico[i], 19)}${n ? `<em>${n > 9 ? "9+" : n}</em>` : ""}<small>${label}</small></a>`,
    )
    .join("");

  const strip = products.length
    ? `<section class="lb-card"><h2>${svg(ico.tag, 15)} 이번 방송 상품 <b>${products.length}</b></h2><div class="lb-strip">${products
        .map(
          (p, n) =>
            `<a href="#product/${encodeURIComponent(p.id)}"><span class="lb-thumb"><img src="${imageUrl(p.image)}" alt="" loading="lazy" width="96" height="96"><i>#${n + 1}</i></span><span class="lb-pname">${esc(p.name)}</span><b>${money(p.price)}</b></a>`,
        )
        .join("")}</div></section>`
    : "";

  const intro = `<section class="lb-card"><h2>${svg(ico.notice, 15)} 방송 소개</h2><p>콘브리오 본사가 고른 제철 상품을 번호 순서대로 소개해요. 방송 중에는 회차별 <strong>라이브 특가</strong>로 살 수 있고, 주문한 상품은 <strong>${esc(shop.name || "내 픽업점")}</strong>에서 고른 날짜에 받아요.</p><dl class="lb-facts"><div><dt>${svg(ico.clock, 14)} 방송 시간</dt><dd>${esc(timeLabel(b.start))}</dd></div><div><dt>${svg(ico.pin, 14)} 픽업</dt><dd>${esc(shop.name || "")}${shop.hours ? ` · ${esc(shop.hours)}` : ""}</dd></div></dl></section>`;

  const schedule = `<section class="lb-card"><h2>${svg(ico.clock, 15)} 예약된 라이브</h2>${
    upcoming.length
      ? upcoming
          .map(
            (r) =>
              `<div class="lb-next"><a href="${liveHref(r)}"><img src="${imageUrl(r.image, "/media/live.webp")}" alt="" loading="lazy" width="64" height="64"><span><small>${esc(timeLabel(r.start))}</small><strong>${esc(r.title)}</strong><small>상품 ${r.productIds.length}개</small></span></a>${alarm(r, "lb-alarm sm")}</div>`,
          )
          .join("")
      : '<p class="lb-empty">아직 예약된 다음 방송이 없어요. 알림을 받으면 편성되는 대로 알려드려요.</p>'
  }</section>`;

  const benefits = `<div class="lb-sheet lb-benefits" data-lobby-sheet="benefits" hidden><div class="lb-sheet-box" role="dialog" aria-modal="true" aria-label="라이브 혜택"><button type="button" class="lb-x" data-lobby-close aria-label="닫기">×</button><h2>라이브 혜택</h2>${[
    ["tag", "라이브 특가", "방송이 진행되는 동안 로그인한 회원 누구나 회차별 특가로 살 수 있어요."],
    ["gift", "쿠폰·추천 링크 회원가", "가맹점에서 받은 쿠폰이나 추천 링크로 들어오면 회원 공구가가 열려요."],
    ["pin", "택배 대신 동네 픽업", "고른 날짜에 가까운 가맹점에서 바로 받아요."],
    ["bell", "방송 알림", "알림을 받으면 방송 시작 소식을 먼저 알려드려요."],
  ]
    .map(([i, t, d]) => `<div class="lb-benefit">${svg(ico[i], 18)}<div><strong>${t}</strong><small>${d}</small></div></div>`)
    .join("")}</div></div>`;

  // 간편로그인 시트(셀러브릭스 첫 접속 로그인 구성): 카카오·네이버만 둔다.
  const login = `<div class="lb-sheet lb-login" data-lobby-sheet="login"${sheet && !canWatch ? "" : " hidden"}><a class="lb-sheet-dim" href="${liveHref(b)}" aria-label="닫기"></a><div class="lb-sheet-box" role="dialog" aria-modal="true" aria-labelledby="lb-login-title">
    <a class="lb-x" href="${liveHref(b)}" aria-label="닫기">×</a>
    <span class="lb-badge"><img src="/media/mark.svg" alt="" width="40" height="40"><i>${svg(ico.lock, 13)}</i></span>
    <h2 id="lb-login-title">로그인하고 라이브 보기</h2>
    <p>카카오·네이버 계정이면 3초면 끝나요.<br>로그인하면 라이브 특가와 채팅도 바로 이용할 수 있어요.</p>
    <span class="lb-store">${svg(ico.store, 14)} ${esc(shop.name || "콘브리오")} 픽업</span>
    <div class="lb-social">
      <button type="button" class="social-login kakao" data-shop="social-login" data-provider="kakao"><b aria-hidden="true">●</b> 카카오로 3초 만에 시작하기</button>
      <button type="button" class="social-login naver" data-shop="social-login" data-provider="naver"><b aria-hidden="true">N</b> 네이버로 3초 만에 시작하기</button>
    </div>
    <div class="lb-or"><span>또는</span></div>
    <div class="lb-plain"><button type="button" data-shop="register-needed">회원가입</button><button type="button" data-shop="login-needed">일반 로그인</button></div>
    <small class="lb-note">콘브리오 회원이면 누구나 라이브를 볼 수 있어요. 로그인하면 보던 방송으로 바로 돌아와요.</small>
  </div></div>`;

  return `<div class="lobby" data-lobby="${esc(b.id)}">
  <div class="lb-col">
    <header class="lb-head">
      <a class="lb-round" href="#home" data-lobby-back aria-label="뒤로 가기">${svg(ico.back, 18)}</a>
      <span class="lb-channel"><img src="/media/mark.svg" alt="" width="38" height="38"><span><strong>콘브리오 본사 LIVE</strong><small>${esc(shop.name || "")} 픽업</small></span></span>
      ${stateChip}
      ${alarm(b)}
    </header>
    <p class="lb-title"><span>${esc(timeLabel(b.start))}</span>${esc(b.title)}</p>
    <section class="lb-stage${playable ? " is-playing" : ""}">
      ${screen}
      <div class="lb-shade"></div>
      <div class="lb-top">${stateChip}${onAir ? `<span class="lb-count">${svg(ico.tag, 12)} 상품 ${products.length}개</span>` : ""}</div>
      <nav class="lb-menu" aria-label="라이브 메뉴">${menu}<button type="button" data-lobby-open="benefits" aria-label="혜택">${svg(ico.gift, 19)}<small>혜택</small></button><button type="button" data-shop="share" aria-label="공유">${svg(ico.share, 19)}<small>공유</small></button></nav>
      ${playable ? `<button type="button" class="lb-mute" data-lobby-mute aria-label="소리 켜기">${svg(ico.mute, 18)}</button>` : ""}
      <div class="lb-cta">
        <strong>${esc(b.title)}</strong>
        <a class="lb-watch" href="${liveHref(b, true)}">${canWatch ? svg(ico.play, 18) : svg(ico.lock, 17)}<span>${watchLabel}</span></a>
        ${canWatch ? "" : '<small>로그인하면 바로 볼 수 있어요 · 카카오·네이버 3초 간편로그인</small>'}
      </div>
    </section>
    ${strip}
    ${intro}
    ${schedule}
    <div class="lb-foot-space"></div>
    <a class="lb-mall" href="${mallOpen ? `/?mall=${encodeURIComponent(shop.id)}` : "#home"}">${svg(ico.store, 18)}<span>(${esc(shop.name || "가맹점")}) ${mallOpen ? "콘브리오몰" : "공구 홈"} 바로가기</span>${svg(ico.chevron, 16)}</a>
  </div>
  ${benefits}
  ${login}
</div>`;
}

if (typeof document !== "undefined" && !window.__liveLobby) {
  window.__liveLobby = true;
  document.addEventListener("click", (event) => {
    const lobby = event.target.closest?.(".lobby");
    if (!lobby) return;
    const open = event.target.closest("[data-lobby-open]");
    if (open) {
      const sheet = lobby.querySelector(`[data-lobby-sheet="${open.dataset.lobbyOpen}"]`);
      if (sheet) sheet.hidden = false;
      return;
    }
    const sheet = event.target.closest("[data-lobby-sheet]");
    if (sheet && sheet.dataset.lobbySheet !== "login" && (event.target.closest("[data-lobby-close]") || !event.target.closest(".lb-sheet-box"))) {
      sheet.hidden = true;
      return;
    }
    if (event.target.closest("[data-lobby-mute]")) {
      const video = lobby.querySelector("video");
      if (!video) return;
      video.muted = !video.muted;
      const btn = event.target.closest("[data-lobby-mute]");
      btn.innerHTML = svg(video.muted ? ico.mute : ico.sound, 18);
      btn.setAttribute("aria-label", video.muted ? "소리 켜기" : "소리 끄기");
      return;
    }
    const back = event.target.closest("[data-lobby-back]");
    if (back && history.length > 1) {
      event.preventDefault();
      history.back();
    }
  });
}
