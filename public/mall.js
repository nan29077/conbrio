// 가맹점 콘브리오몰: 가맹점 링크·QR로 들어온 고객의 공동구매 전단.
// 레이아웃은 셀렉트숍형(히어로+혜택 카드, 카테고리, 혜택 띠, 상품, 배너, 안내)이고 내용은 공동구매(마감·참여·픽업)다.
import { gbToolbar } from "./groupbuy.js";

const FAQ = [
  ["할인가는 어떻게 받나요?", "가맹점에서 받은 쿠폰·추천 링크로 들어오거나 위의 혜택 칸에 코드를 넣으면 이 점포의 공동구매 할인가가 열립니다. 링크 없이 들어오면 정가로 보여요."],
  ["언제, 어디서 받나요?", "상품마다 픽업일이 정해져 있어요. 결제한 가맹점에서 픽업일에 수령번호나 QR을 보여주고 찾아가세요."],
  ["공동구매가 마감되면요?", "마감 시각이 지나거나 준비 수량이 모두 팔리면 신청이 끝납니다. 지난 공구 전단에서 재공구를 요청할 수 있어요."],
  ["결제 후 취소할 수 있나요?", "입고 전에는 주문 내역에서 전체 취소를 요청할 수 있어요. 검수가 시작된 뒤에는 상품별 환불을 요청해 주세요. 본사가 확인한 결과는 알림함에서 볼 수 있어요."],
];

export function mallPage(
  data,
  { esc, grid, day, dateLabel, isOpen, icon, accessAttempted, imageUrl, timeLabel },
) {
  const mall = data.mall;
  if (!mall)
    return `<section class="panel stack"><h1>공개된 콘브리오몰이 없습니다</h1><p>픽업점에서 받은 링크를 확인해 주세요.</p><a class="btn" href="/#home">콘브리오 홈</a></section>`;
  const store = data.stores.find((row) => row.id === mall.storeId) || {};
  const today = day();
  const posted = data.products.filter((p) => p.saleStart <= today);
  const deals = posted.filter((p) => p.category === "daily" && isOpen(p));
  const regular = posted.filter((p) => p.category === "regular" && isOpen(p));
  const archive = posted
    .filter((p) => p.category === "daily" && Date.parse(p.deadline) <= Date.now())
    .sort((a, b) => Date.parse(b.deadline) - Date.parse(a.deadline));
  const days = new Map();
  for (const product of archive) {
    const date = day(product.deadline);
    if (!days.has(date)) days.set(date, []);
    days.get(date).push(product);
  }
  const live = data.broadcasts.find((b) => b.state === "live");
  const next =
    live ||
    data.broadcasts
      .filter((b) => ["scheduled", "rehearsal"].includes(b.state))
      .sort((a, b) => Date.parse(a.start) - Date.parse(b.start))[0];
  const vod = data.broadcasts.find((b) => b.state === "vod");

  // 카테고리: 오늘 신청할 수 있는 상품이 있는 분류만, 대표 상품 사진과 개수.
  const kinds = new Map();
  for (const p of deals) {
    const k = p.kind || "기타";
    if (!kinds.has(k)) kinds.set(k, { image: p.image, count: 0 });
    kinds.get(k).count++;
  }
  const order = data.kinds || [];
  const kindList = [...kinds].sort(
    (a, b) => (order.indexOf(a[0]) + 1 || 99) - (order.indexOf(b[0]) + 1 || 99),
  );
  const saving = deals.filter((p) => p.price < p.regular);
  const bestRate = saving.length
    ? Math.max(...saving.map((p) => Math.round((1 - p.price / p.regular) * 100)))
    : 0;
  const closing = [...deals].sort((a, b) => Date.parse(a.deadline) - Date.parse(b.deadline)).slice(0, 4);
  const participants = deals.reduce((n, p) => n + Number(p.buyers || 0), 0);

  const access = mall.preview
    ? `<p class="mall-perk-note">점주 미리보기에서는 고객이 보는 가격과 다를 수 있어요.</p><a class="btn" href="/#ops/malls">콘브리오몰 관리</a>`
    : mall.eligible
      ? `<p class="mall-perk-on">${icon("check", 18)} 할인가 적용 중</p><p class="mall-perk-note">본사 라이브가 진행 중인 상품은 라이브 특가가 먼저 적용돼요.</p>`
      : `<form data-shop-form="mall-access" class="mall-perk-form"><label><span>쿠폰·추천 코드</span><input name="accessCode" required maxlength="32" autocomplete="off" autocapitalize="characters" placeholder="받은 코드 입력"></label><button class="btn primary">할인가 적용</button></form>${accessAttempted ? '<p class="mall-perk-error" role="status">만료됐거나 이 점포에 적용할 수 없는 코드입니다.</p>' : '<p class="mall-perk-note">링크 없이 들어오면 정가로 보여요.</p>'}`;

  const hero = `<section class="mall-hero" aria-labelledby="mall-title">
    <div class="mall-hero-main"><img src="${imageUrl(mall.banner, "/media/hero.webp")}" alt="" fetchpriority="high">
      <div class="mall-hero-copy"><p class="mall-eyebrow">TODAY'S GROUPBUY · ${esc(dateLabel(today))}</p><h1 id="mall-title">${esc(mall.title)}</h1><p>${esc(mall.description)}</p>
        <div class="actions"><button type="button" class="btn primary" data-mall-jump="mall-deals">오늘의 공동구매 ${deals.length}개</button>${next ? `<a class="btn ${live ? "mall-live" : ""}" href="#live/${encodeURIComponent(next.id)}">${icon("live", 17)}${live ? "지금 본사 LIVE" : "다음 LIVE " + esc(timeLabel(next.start))}</a>` : ""}</div>
      </div>
    </div>
    <aside class="mall-perk" aria-label="할인가 안내"><p class="mall-eyebrow">CONBRIO MEMBERS PRICE</p><h2>이웃과 함께 사면<br>공동구매 할인가</h2>${bestRate && mall.eligible ? `<p class="mall-perk-rate">최대 <strong>${bestRate}</strong>% 할인</p>` : `<p class="mall-perk-rate small">쿠폰·추천 링크로 들어온 고객에게만 열리는 가격</p>`}${access}
      <p class="mall-perk-foot">${icon("pin", 15)} ${esc(store.name || "")} 픽업 · ${esc(store.hours || "")}</p></aside>
  </section>`;

  const categories = kindList.length
    ? `<nav class="mall-cats" aria-label="카테고리 바로가기">${kindList
        .map(
          ([k, v]) =>
            `<button type="button" data-mall-cat="${esc(k)}" data-mall-jump="mall-deals"><span class="mall-cat-pic"><img src="${imageUrl(v.image)}" alt="" loading="lazy"></span><span>${esc(k)}</span><small>${v.count}개</small></button>`,
        )
        .join("")}</nav>`
    : "";

  const strip = `<ul class="mall-strip"><li>${icon("pin", 20)}<div><strong>동네 픽업 · 배송비 없음</strong><span>${esc(store.name || "가맹점")}에서 픽업일에 찾아가요</span></div></li><li>${icon("heart", 20)}<div><strong>쿠폰·추천 링크 할인가</strong><span>가맹점이 보낸 링크로 열리는 가격</span></div></li><li>${icon("live", 20)}<div><strong>본사 LIVE 특가</strong><span>방송 중에만 열리는 회차 특가</span></div></li></ul>`;

  const ranked =
    deals.length > 4
      ? `<section class="mall-sec mall-rank"><header class="mall-sec-head"><div><p class="mall-eyebrow">CLOSING SOON</p><h2>마감 임박 공동구매</h2><p>곧 신청이 끝나는 상품부터 모았어요.</p></div></header>${grid(closing)}</section>`
      : "";

  const bannerShow = next || vod;
  const banners = `<section class="mall-banners">
    <a class="mall-banner-card live" href="#live${bannerShow ? "/" + encodeURIComponent(bannerShow.id) : ""}"><div><p class="mall-eyebrow">CONBRIO LIVE</p><h3>${live ? "지금 방송 중,<br>보면서 바로 담아요" : next ? "다음 본사 라이브<br>" + esc(next.title) : "지난 방송<br>다시 보기"}</h3><p>${live ? "방송에서 소개하는 상품을 라이브 특가로" : next ? esc(timeLabel(next.start)) + " 시작" : "진행자가 직접 소개한 상품을 다시 확인해요"}</p><span class="mall-banner-link">${live ? "LIVE 보기" : "방송 보기"} →</span></div><img src="${imageUrl(bannerShow?.image, "/media/live.webp")}" alt="" loading="lazy"></a>
    <a class="mall-banner-card pickup" href="#orders"><div><p class="mall-eyebrow">NEIGHBORHOOD PICKUP</p><h3>택배 대신<br>우리 동네에서 찾아요</h3><p>${esc(store.address || "")}</p><span class="mall-banner-link">내 주문·수령번호 →</span></div><img src="/media/neighborhood-pickup-720.webp" alt="" loading="lazy"></a>
  </section>`;

  const chips =
    kindList.length > 1
      ? `<div class="mall-chips" role="group" aria-label="상품 카테고리">${[["전체", deals.length], ...kindList.map(([k, v]) => [k, v.count])]
          .map(([k, n], i) => `<button type="button" data-mall-kind="${esc(k)}" aria-pressed="${i === 0}">${esc(k)} <small>${n}</small></button>`)
          .join("")}</div>`
      : "";
  const dealsSec = `<section class="mall-sec mall-products" id="mall-deals" data-mall-deals><header class="mall-sec-head"><div><p class="mall-eyebrow">TODAY'S GROUPBUY</p><h2>오늘의 공동구매</h2><p>${esc(dateLabel(today))} · ${esc(store.name || "")}에서 신청할 수 있는 상품${participants ? ` · 지금까지 ${participants.toLocaleString("ko-KR")}명 참여` : ""}</p></div></header>
      ${deals.length ? chips + gbToolbar(deals.length) + grid(deals) : '<p class="mall-empty">지금 신청할 수 있는 공동구매가 없습니다. 다음 공구 소식은 본사 라이브에서 먼저 알려드려요.</p>'}
    </section>`;

  const regularSec = regular.length
    ? `<section class="mall-sec"><header class="mall-sec-head"><div><p class="mall-eyebrow">EVERYDAY</p><h2>언제나 만나는 상시 상품</h2><p>공동구매와 함께 담아 같은 날 찾아가세요.</p></div></header>${grid(regular)}</section>`
    : "";

  const guide = `<section class="mall-sec mall-guide"><div class="mall-steps"><p class="mall-eyebrow">HOW IT WORKS</p><h2>공동구매는 이렇게</h2><ol><li><strong>링크로 들어와 고르고</strong><span>가맹점이 보낸 쿠폰·추천 링크로 들어오면 할인가로 보여요.</span></li><li><strong>마감 전에 결제하고</strong><span>신청 마감 시각과 남은 수량을 확인하고 결제하세요.</span></li><li><strong>픽업일에 찾아가요</strong><span>준비 알림이 오면 ${esc(store.name || "가맹점")}에서 수령번호로 받으세요.</span></li></ol></div>
    <div class="mall-faq"><p class="mall-eyebrow">FAQ</p><h2>자주 묻는 질문</h2>${FAQ.map(([q, a], i) => `<details${i === 0 ? " open" : ""}><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join("")}<a class="btn" href="#help">고객센터 전체 보기</a></div></section>`;

  const cta = `<section class="mall-cta"><div><p class="mall-eyebrow">GOOD THINGS, BETTER TOGETHER</p><h2>좋은 장보기는, 이웃과 함께할수록 더 좋아요.</h2><p>이 콘브리오몰을 이웃에게 알려 주세요. 함께 모일수록 다음 공구가 더 풍성해져요.</p></div><button type="button" class="btn" data-shop="share">콘브리오몰 공유하기</button></section>`;

  const past = `<section class="mall-sec mall-past"><header class="mall-sec-head"><div><p class="mall-eyebrow">ARCHIVE</p><h2>지난 공구 전단</h2><p>마감된 상품은 상세에서 재공구를 요청할 수 있습니다.</p></div></header>
      ${days.size ? Array.from(days, ([date, items]) => `<details><summary>${dateLabel(date)} 마감 · ${items.length}개 상품</summary>${grid(items)}</details>`).join("") : '<p class="mall-empty">등록된 지난 공구가 없습니다.</p>'}
    </section>`;

  return `<div class="mall-flyer mall-shop theme-${esc(mall.theme)}">
    ${mall.preview ? `<section class="mall-preview" aria-label="미리보기 상태"><h2>점주 전용 미리보기</h2><span>저장한 전단이나 기본 구성을 확인할 수 있습니다.</span><a class="btn" href="/#ops/malls">콘브리오몰 관리</a></section>` : ""}
    ${hero}${categories}${strip}${ranked}${dealsSec}${banners}${regularSec}${guide}${cta}${past}
  </div>`;
}

/** 히어로 버튼·카테고리 바로가기: 상품 영역으로 내려가고, 카테고리를 고르면 그 분류만 보여준다. */
export function bindMall(root) {
  const flyer = root.querySelector(".mall-shop");
  if (!flyer) return;
  flyer.addEventListener("click", (event) => {
    const jump = event.target.closest("[data-mall-jump]");
    if (!jump) return;
    const target = root.querySelector("#" + jump.dataset.mallJump);
    if (!target) return;
    const kind = jump.dataset.mallCat;
    if (kind) {
      const chip = [...target.querySelectorAll(".mall-chips [data-mall-kind]")].find((b) => b.dataset.mallKind === kind);
      if (chip) chip.click();
    }
    target.scrollIntoView({ behavior: "smooth", block: "start" });
  });
}
