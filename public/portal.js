import { insertAppeal, appealSlide, bindAppeal } from "./appeal.js";
const chapters = [
  {
    id: "live",
    label: "본사 라이브",
    title: "본사 라이브가\n동네 가게로 이어집니다.",
    photo: "hq-studio",
    alt: "본사 진행자가 카메라 앞에서 설향 딸기의 단면을 보여주는 모습",
    lead: "콘브리오 본사가 상품을 고르고 직접 생방송을 진행합니다. 고객은 방송에서 구성과 가격을 확인하고, 받을 점포와 날짜를 골라 공동구매에 참여합니다.",
    details: [
      ["방송 중", "본사가 회차별 상품과 특가를 소개합니다."],
      ["방송 후", "고객은 다시보기를 보고 현재 판매가로 주문할 수 있습니다."],
    ],
  },
  {
    id: "buying",
    label: "공동구매",
    title: "한 번의 방송에서\n동네별 주문으로.",
    photo: "hero",
    alt: "공동구매에서 소개하는 제철 딸기",
    lead: "고객에게 점포 전용 공구 링크나 QR을 건네세요. 같은 본사 방송을 보더라도 선택한 점포에 배정된 상품·잔량·수령일에 맞춰 주문합니다.",
    details: [
      ["초대 회원몰", "초대 자격에 따라 회원가가 적용됩니다."],
      ["추가 장보기", "같은 점포와 날짜의 추가 주문은 한 수령번호로 모입니다."],
    ],
  },
  {
    id: "supply",
    label: "발주·입고",
    title: "주문을 모은 뒤,\n필요한 수량을 준비해요.",
    photo: "order-packing",
    alt: "픽업용 상자에 담을 농산물을 검수하는 모습",
    lead: "신청이 마감되면 본사가 주문을 공급사별로 합산합니다. 점주는 내 점포의 입고 예정 수량과 실제 도착한 상품을 나란히 확인합니다.",
    details: [
      ["본사 발주", "회차와 점포별 주문 수량을 기준으로 발주를 확정합니다."],
      [
        "점포 검수",
        "양품·파손·누락을 구분해 기록하고 준비된 주문에 픽업을 안내합니다.",
      ],
    ],
  },
  {
    id: "pickup",
    label: "픽업·정산",
    title: "가게에서 만나는 순간,\n한 건의 수령이 됩니다.",
    photo: "neighborhood-pickup",
    alt: "점주가 고객에게 식재료 장바구니를 건네는 모습",
    lead: "고객이 보여주는 QR이나 수령번호로 주문을 찾고, 준비한 상품을 건네세요. 점주 화면에서 미수령과 완료 건을 구분하고 정산 근거까지 확인할 수 있습니다.",
    details: [
      [
        "수령 확인",
        "같은 번호가 두 번 처리되지 않도록 수령 상태를 확인합니다.",
      ],
      ["정산 내역", "수령 묶음과 추가 취급비, 환불 조정 금액을 확인합니다."],
    ],
  },
  {
    id: "join",
    label: "창업·가맹 안내",
    title: "우리 동네에서\n공동구매 매장을 시작하세요.",
    photo: "franchise-join",
    alt: "농산물 상자를 정리한 동네 가게의 문을 여는 점주",
    lead: "운영할 지역, 매장 형태, 픽업 가능 시간을 알려주세요. 기존 매장과 함께 운영할지, 정해진 시간에 고객을 맞이할지 본사에 문의할 수 있습니다.",
    details: [
      [
        "상담 준비",
        "희망 지역과 냉장·상온 보관 공간, 수령 가능 시간을 정리하세요.",
      ],
      [
        "확인할 내용",
        "상품 배정, 입고 일정, 보상 단가와 정산 주기는 상담에서 확인하세요.",
      ],
    ],
  },
];
const logo =
  '<img src="/media/wordmark.webp" alt="콘브리오" width="132" height="40">';
export function menuButton() {
  return '<button type="button" class="menu-toggle" data-shop="drawer" aria-label="메뉴 열기" aria-haspopup="dialog" aria-controls="dialog" aria-expanded="false"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18"/></svg></button>';
}
insertAppeal(chapters);
export function franchiseNav() {
  return chapters
    .filter((c) => c.nav !== false)
    .map((c) => `<a href="#franchise/${c.id}">${c.label}</a>`)
    .join("");
}
function header() {
  return `<header class="partner-head">${menuButton()}<a href="/" aria-label="콘브리오 홈">${logo}</a><nav aria-label="가맹점 안내 목차">${franchiseNav()}</nav><div class="partner-head-actions"><a class="partner-owner-login" href="#login/owner">가맹점 로그인</a><a class="partner-contact" href="#partner-inquiry">가맹 문의</a></div></header>`;
}
export function floatingActions(partner = false) {
  return `<aside class="float-actions ${partner ? "partner-float" : "shop-float"}" aria-label="라이브와 문의">
    <a class="float-action live-shortcut" href="#live" aria-label="본사 라이브 바로가기"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="m10 9 5 3-5 3z"/></svg><span>LIVE</span></a>
    <button class="float-action contact" type="button" data-shop="${partner ? "partner-contact" : "ticket"}" aria-label="문의하기"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 11.5a8.5 8.5 0 0 1-8.5 8.5 8.6 8.6 0 0 1-3.65-.82L4 20.5l1.33-4.35A8.5 8.5 0 1 1 20.5 11.5Z"/><path stroke-linecap="round" d="M8.5 11.5h.1m3.4 0h.1m3.4 0h.1"/></svg><span>문의하기</span></button>
  </aside>`;
}
export function franchise(appearance = {}) {
  return `<div class="partner-site">${header()}<div class="partner-scroll" tabindex="0" aria-label="가맹 소개 슬라이드">${chapters
    .map((c, i) => {
      const h = i === 0 ? "h1" : "h2",
        next = chapters[i + 1];
      if (c.kind) return appealSlide(c, next);
      const selectedPhoto =
        appearance["franchise" + c.id[0].toUpperCase() + c.id.slice(1)];
      const title =
        i === 0 && appearance.franchiseHeadline
          ? esc(appearance.franchiseHeadline)
          : c.title.replace("\n", "<br>");
      const intro =
        i === 0 && appearance.franchiseIntro
          ? esc(appearance.franchiseIntro)
          : c.lead;
      return `<section class="partner-slide slide-${c.id}" id="partner-${c.id}" aria-labelledby="partner-title-${c.id}">
        <img class="slide-photo" width="1440" height="960" src="${esc(selectedPhoto || `/media/${c.photo}.webp`)}" alt="${selectedPhoto ? `콘브리오 ${c.label}` : c.alt}" ${i === 0 ? 'fetchpriority="high"' : 'loading="lazy"'}>
        <div class="slide-copy">
          <p class="slide-label">${i === 0 ? "본사 LIVE · 동네 공동구매" : c.label}</p>
          <${h} id="partner-title-${c.id}">${title}</${h}>
          <p class="slide-lead">${intro}</p>
          <dl>${c.details.map(([label, desc]) => `<div><dt>${label}</dt><dd>${desc}</dd></div>`).join("")}</dl>
          <div class="slide-actions">
            ${i === 0 ? '<a href="#partner-inquiry">창업·가맹 문의 ↗</a>' : ""}
            ${next ? `<button type="button" data-shop="partner-next" data-id="${next.id}">${next.label} 보기 ↓</button>` : '<a href="#partner-inquiry">본사에 가맹 상담하기</a><a href="#entry">건물 전체 보기</a>'}
          </div>
        </div>
      </section>`;
    })
    .join("")}</div>${pageDots()}${floatingActions(true)}</div>`;
}
// 오른쪽 세로 점 표시: 지금 보고 있는 가맹 안내 페이지를 알려주고 누르면 그 페이지로 이동한다.
function pageDots() {
  return `<nav class="page-dots" aria-label="가맹 안내 페이지 이동">${chapters
    .map(
      (c, i) =>
        `<button type="button" data-shop="partner-next" data-id="${c.id}" aria-label="${i + 1}. ${c.label}"${i === 0 ? ' aria-current="true"' : ""}><span></span></button>`,
    )
    .join("")}</nav>`;
}
export function bindPageDots(root) {
  const scroller = root.querySelector(".partner-scroll");
  const dots = root.querySelectorAll(".page-dots button");
  bindAppeal(root);
  if (!scroller || !dots.length || !("IntersectionObserver" in window)) return;
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        // 화면보다 긴 장(모바일)도 잡히도록 보이는 높이가 화면 절반을 넘으면 현재 장으로 본다.
        if (
          !entry.isIntersecting ||
          entry.intersectionRect.height < scroller.clientHeight * 0.5
        )
          continue;
        const id = entry.target.id.replace("partner-", "");
        for (const dot of dots)
          dot.toggleAttribute("aria-current", dot.dataset.id === id);
      }
    },
    { root: scroller, threshold: [0, 0.2, 0.4, 0.5, 0.6, 0.8, 1] },
  );
  for (const slide of scroller.querySelectorAll(".partner-slide"))
    observer.observe(slide);
}
export function openChapter(id, behavior = "instant") {
  if (!chapters.some((c) => c.id === id)) return;
  const slide = document.getElementById("partner-" + id);
  const scroller = slide?.closest(".partner-scroll");
  if (!scroller) return;
  scroller.scrollTo({
    top: scroller.scrollTop + slide.getBoundingClientRect().top - scroller.getBoundingClientRect().top,
    behavior: matchMedia("(prefers-reduced-motion:reduce)").matches
      ? "instant"
      : behavior,
  });
}
const esc = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export function inquiryPage(user, floorLink = "") {
  const types = [
    "유인점",
    "시간대 유인점",
    "무인점",
    "기존 매장 병행형",
    "아직 정하지 않음",
  ];
  return `<div class="partner-site">${header()}<section class="partner-inquiry">${floorLink}<h1>가맹 상담</h1><p>운영을 희망하는 지역과 매장 상황을 남겨주세요. 본사 가맹 담당자가 남겨주신 연락처로 연락드립니다.${user ? " 진행 단계는 알림함에서도 확인할 수 있어요." : ""}</p><form data-shop-form="partner-inquiry"><div class="inquiry-row"><label>이름<input name="name" required maxlength="35" autocomplete="name" value="${esc(user?.name || "")}"></label><label>연락처<input name="phone" required maxlength="20" inputmode="tel" autocomplete="tel" placeholder="010-0000-0000" pattern="0\\d{1,2}-?\\d{3,4}-?\\d{4}"></label></div><div class="inquiry-row"><label>희망 지역<input name="region" required maxlength="50" placeholder="예: 파주 운정"></label><label>희망 운영 형태<select name="storeType">${types.map((t) => `<option>${t}</option>`).join("")}</select></label></div><label>매장 상황과 궁금한 점<textarea name="body" rows="5" required maxlength="1000" placeholder="현재 운영 중인 매장, 보관 공간, 픽업 가능 시간 등을 알려주세요."></textarea></label><label class="inquiry-agree"><input type="checkbox" name="agree" required> 상담 연락을 위한 이름·연락처·지역 수집에 동의합니다. <a href="#privacy">개인정보처리방침</a></label><button>본사에 상담 신청</button></form></section>${floatingActions(true)}</div>`;
}
