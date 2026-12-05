const chapters = [
  {
    id: "live",
    label: "본사 라이브",
    title: "방송은 본사에서,\n픽업은 우리 동네에서.",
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
    label: "가맹 안내",
    title: "우리 가게에 맞는\n픽업 운영을 찾아보세요.",
    photo: "partner-desktop",
    alt: "동네 가게에서 하루를 시작하는 점주",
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
export function entrance() {
  const choices = [
    {
      name: "partner",
      href: "franchise",
      title: "본사 라이브와 함께,\n우리 동네 픽업점.",
      button: "가맹점 바로가기",
      alt: "콘브리오 동네 픽업점을 운영하는 점주",
    },
    {
      name: "buyer",
      href: "home",
      title: "제철을 함께 담는\n우리 동네 장보기.",
      button: "구매자 바로가기",
      alt: "제철 과일로 채우는 구매자의 장바구니",
    },
  ];
  const tiles = choices.map(
    (
      c,
    ) => `<a class="entry-tile tile-${c.name}" href="#${c.href}" aria-label="${c.button}">
    <picture><source media="(max-width: 830px)" srcset="/media/${c.name}-mobile.webp"><img src="/media/${c.name}-desktop.webp" alt="${c.alt}" fetchpriority="high"></picture>
    <div class="entry-copy"><h2>${c.title.replace("\n", "<br>")}</h2><span class="entry-button">${c.button}<span aria-hidden="true">↗</span></span></div></a>`,
  );
  return `<div class="gateway"><header class="portal-head">${menuButton()}<h1>${logo}</h1></header><div class="entry-panels">${tiles.join('<div class="entry-divider" aria-hidden="true"><span>OR</span></div>')}</div></div>`;
}
export function franchiseNav() {
  return chapters
    .map((c) => `<a href="#franchise/${c.id}">${c.label}</a>`)
    .join("");
}
function header() {
  return `<header class="partner-head">${menuButton()}<a href="#entry" aria-label="서비스 선택">${logo}</a><nav aria-label="가맹점 안내 목차">${franchiseNav()}</nav><a class="partner-contact" href="#partner-inquiry">가맹 상담</a></header>`;
}
export function franchise() {
  return `<div class="partner-site">${header()}<div class="partner-scroll" tabindex="0" aria-label="가맹 소개 슬라이드">${chapters
    .map((c, i) => {
      const h = i === 0 ? "h1" : "h2",
        next = chapters[i + 1];
      return `<section class="partner-slide slide-${c.id}" id="partner-${c.id}" style="--scene: url(/media/${c.photo}.webp)" aria-labelledby="partner-title-${c.id}"><img class="slide-photo" src="/media/${c.photo}.webp" alt="${c.alt}" ${i === 0 ? 'fetchpriority="high"' : 'loading="lazy"'}><div class="slide-copy"><p class="slide-label">${i === 0 ? "본사 LIVE · 동네 공동구매" : c.label}</p><${h} id="partner-title-${c.id}">${c.title.replace("\n", "<br>")}</${h}><p class="slide-lead">${c.lead}</p><dl>${c.details.map(([label, desc]) => `<div><dt>${label}</dt><dd>${desc}</dd></div>`).join("")}</dl><div class="slide-actions">${next ? `<button data-shop="partner-next" data-id="${next.id}">${next.label} 보기 ↓</button>` : '<a href="#partner-inquiry">본사에 가맹 상담하기</a>'}${i === 0 ? '<a href="#live">구매자 방송 화면 보기</a>' : i === chapters.length - 1 ? '<a href="#entry">처음으로</a>' : ""}</div></div></section>`;
    })
    .join("")}</div></div>`;
}
export function openChapter(id, behavior = "instant") {
  if (!chapters.some((c) => c.id === id)) return;
  document.getElementById("partner-" + id)?.scrollIntoView({
    block: "start",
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
export function inquiryPage(user) {
  const types = [
    "유인점",
    "시간대 유인점",
    "무인점",
    "기존 매장 병행형",
    "아직 정하지 않음",
  ];
  return `<div class="partner-site">${header()}<section class="partner-inquiry"><a href="#franchise/join">가맹 안내로 돌아가기</a><h1>가맹 상담</h1><p>운영을 희망하는 지역과 매장 상황을 남겨주세요. 본사 가맹 담당자가 남겨주신 연락처로 연락드립니다.${user ? " 진행 단계는 알림함에서도 확인할 수 있어요." : ""}</p><form data-shop-form="partner-inquiry"><div class="inquiry-row"><label>이름<input name="name" required maxlength="35" autocomplete="name" value="${esc(user?.name || "")}"></label><label>연락처<input name="phone" required maxlength="20" inputmode="tel" autocomplete="tel" placeholder="010-0000-0000" pattern="0\\d{1,2}-?\\d{3,4}-?\\d{4}"></label></div><div class="inquiry-row"><label>희망 지역<input name="region" required maxlength="50" placeholder="예: 파주 운정"></label><label>희망 운영 형태<select name="storeType">${types.map((t) => `<option>${t}</option>`).join("")}</select></label></div><label>매장 상황과 궁금한 점<textarea name="body" rows="5" required maxlength="1000" placeholder="현재 운영 중인 매장, 보관 공간, 픽업 가능 시간 등을 알려주세요."></textarea></label><label class="inquiry-agree"><input type="checkbox" name="agree" required> 상담 연락을 위한 이름·연락처·지역 수집에 동의합니다. <a href="#privacy">개인정보처리방침</a></label><button>본사에 상담 신청</button></form></section></div>`;
}
