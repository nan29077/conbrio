// 가맹 안내(예비 점주)와 구매자 홈에 들어가는 어필 콘텐츠.
// 금액·실적 같은 수치는 확정되지 않았으므로 적지 않는다. 계산기는 방문자가 직접 숫자를 넣는다.
const esc = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
const lines = (v) => esc(v).replace("\n", "<br>");

export const appealChapters = {
  why: {
    id: "why",
    label: "가맹 혜택",
    kind: "points",
    title: "방송은 본사가,\n단골은 우리 가게가.",
    lead: "콘브리오 점주는 상품을 찾고 방송을 만드는 일 대신, 동네 고객을 만나는 일에 집중합니다. 예비 점주님이 가장 많이 묻는 여섯 가지를 먼저 정리했어요.",
    points: [
      ["본사가 고르고 방송해요", "산지 소싱부터 촬영·진행까지 본사가 맡습니다. 점주가 카메라 앞에 설 필요가 없어요."],
      ["먼저 주문, 그다음 발주", "신청이 마감된 수량만큼 들여오는 선주문 구조라 미리 사 두는 재고 부담이 적습니다."],
      ["손님이 가게로 와요", "픽업 고객이 정해진 날 매장을 찾아옵니다. 기존 상품을 함께 둘러볼 기회가 생겨요."],
      ["단골을 내 손으로", "점포 전용 초대 링크와 쿠폰으로 우리 가게 회원을 직접 모으고 다시 부를 수 있습니다."],
      ["운영 형태를 고르세요", "유인점, 시간대 유인점, 무인점, 기존 매장 병행형 중 상황에 맞는 방식을 상담합니다."],
      ["화면 하나로 운영", "주문·입고 검수·픽업·정산을 점주 센터 한곳에서 확인합니다. 따로 장부를 쓸 필요가 없어요."],
    ],
  },
  tools: {
    id: "tools",
    label: "점주 센터",
    kind: "points",
    nav: false,
    title: "가게 운영에 필요한 도구,\n처음부터 들어 있어요.",
    lead: "콘브리오 점주 센터는 매장에서 실제로 쓰는 기능만 모았습니다. 시연 계정으로 로그인해 화면을 직접 눌러볼 수 있어요.",
    points: [
      ["점포 전용 공구 링크·QR", "가게 앞 안내판이나 단골 단톡방에 올리면 우리 점포로 바로 주문이 들어옵니다."],
      ["폐쇄몰 초대·쿠폰 발급", "초대 링크로 가입한 고객은 회원가로 구매하고, 점주가 할인 쿠폰을 직접 만들 수 있어요."],
      ["입고 예정과 검수 기록", "회차별 입고 예정 수량 옆에 양품·파손·누락을 기록해 본사와 바로 맞춰 봅니다."],
      ["QR·수령번호 픽업 확인", "고객 화면의 QR이나 번호로 주문을 찾고, 같은 주문이 두 번 처리되지 않게 막아 줍니다."],
      ["취소·환불 처리", "고객의 취소·환불 요청과 사유를 한 목록에서 보고, 처리 결과는 고객 알림함으로 전해집니다."],
      ["정산 내역과 CSV", "수령 묶음, 추가 취급비, 환불 조정 금액을 기간별로 보고 엑셀용 파일로 내려받습니다."],
    ],
    action: '<a href="#login/owner">시연 계정으로 점주 센터 보기 ↗</a>',
  },
  revenue: {
    id: "revenue",
    label: "수익 구조",
    kind: "revenue",
    title: "픽업 한 건이\n가게의 수익이 됩니다.",
    lead: "점주 수익은 픽업 취급 보상을 기본으로, 매장을 찾은 고객의 추가 구매가 더해지는 구조입니다. 보상 단가와 정산 주기는 지역과 운영 형태에 따라 상담에서 확정합니다.",
    points: [
      ["픽업 취급 보상", "고객에게 건넨 수령 건을 기준으로 본사가 정산합니다."],
      ["추가 취급비", "부피가 크거나 보관이 까다로운 상품은 별도 취급비가 붙을 수 있습니다."],
      ["매장 방문 효과", "픽업하러 온 고객이 기존 매장 상품을 함께 사면 그대로 가게 매출이 됩니다."],
    ],
  },
  process: {
    id: "process",
    label: "가맹 절차",
    kind: "process",
    nav: false,
    title: "상담부터 첫 공구까지,\n본사가 함께 준비합니다.",
    lead: "기간은 지역과 매장 상황에 따라 달라질 수 있습니다. 아래 순서로 하나씩 함께 확인해요.",
    points: [
      ["상담 신청", "희망 지역, 매장 형태, 픽업 가능 시간을 남겨주세요."],
      ["지역·상권 확인", "주변 점포 배치와 예상 수요를 본사가 검토합니다."],
      ["매장 점검", "냉장·상온 보관 공간과 고객 동선을 함께 확인합니다."],
      ["계약과 점포 등록", "운영 형태와 보상 조건을 확정하고 점포를 등록합니다."],
      ["점주 센터 교육", "검수·픽업·정산 화면 사용법을 안내합니다."],
      ["첫 공구 시작", "본사 방송에 우리 점포가 수령지로 열립니다."],
    ],
  },
  faq: {
    id: "faq",
    label: "자주 묻는 질문",
    kind: "faq",
    nav: false,
    title: "예비 점주님이\n자주 묻는 질문.",
    lead: "더 궁금한 점은 가맹 상담에서 편하게 물어보세요. 남겨주신 연락처로 본사 담당자가 연락드립니다.",
    points: [
      ["방송을 점주가 직접 해야 하나요?", "아니요. 방송은 본사가 기획하고 진행합니다. 점주는 점포 링크를 알리고 픽업을 맡습니다."],
      ["팔리지 않은 재고는 어떻게 되나요?", "신청이 마감된 주문 수량을 기준으로 발주하기 때문에 미리 사 두는 재고가 없습니다. 파손·누락은 검수 기록으로 본사와 조정합니다."],
      ["지금 운영하는 가게와 함께 할 수 있나요?", "네. 기존 매장 병행형으로 상담할 수 있고, 업종과 공간에 맞춰 취급 상품을 정합니다."],
      ["냉장 설비가 꼭 있어야 하나요?", "취급할 상품에 따라 다릅니다. 매장 점검에서 보관 공간을 보고 배정 상품을 정합니다."],
      ["무인으로도 운영할 수 있나요?", "무인점과 시간대 유인점 형태도 상담할 수 있습니다. 보관 설비와 수령 확인 방식을 함께 정합니다."],
      ["가맹비와 보상 단가는 얼마인가요?", "지역과 운영 형태에 따라 달라 상담에서 안내합니다. 확정되지 않은 금액은 이 페이지에 적지 않았습니다."],
    ],
  },
};

// 기존 장 사이에 끼워 넣을 위치: [앞에 올 장 id, 넣을 장]
export const appealOrder = [
  ["live", "why"],
  ["pickup", "tools"],
  ["tools", "revenue"],
  ["revenue", "process"],
  ["process", "faq"],
];

export function insertAppeal(chapters) {
  for (const [after, id] of appealOrder) {
    if (chapters.some((c) => c.id === id)) continue;
    const at = chapters.findIndex((c) => c.id === after);
    if (at >= 0) chapters.splice(at + 1, 0, appealChapters[id]);
  }
  return chapters;
}

function nextButton(next) {
  return next
    ? `<button type="button" data-shop="partner-next" data-id="${next.id}">${esc(next.label)} 보기 ↓</button>`
    : "";
}

function body(c) {
  if (c.kind === "points")
    return `<div class="appeal-grid">${c.points
      .map(([t, d], i) => `<article><span>${String(i + 1).padStart(2, "0")}</span><h3>${esc(t)}</h3><p>${esc(d)}</p></article>`)
      .join("")}</div>`;
  if (c.kind === "process")
    return `<ol class="appeal-steps">${c.points
      .map(([t, d]) => `<li><strong>${esc(t)}</strong><span>${esc(d)}</span></li>`)
      .join("")}</ol>`;
  if (c.kind === "faq")
    return `<div class="appeal-faq">${c.points
      .map(([q, a], i) => `<details${i === 0 ? " open" : ""}><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`)
      .join("")}</div>`;
  // revenue: 수익 구성과 직접 입력하는 계산기
  return `<div class="appeal-revenue"><ul>${c.points
    .map(([t, d]) => `<li><strong>${esc(t)}</strong><span>${esc(d)}</span></li>`)
    .join("")}</ul>
    <form class="appeal-calc" data-appeal-calc onsubmit="return false">
      <h3>우리 가게 예상 계산기</h3>
      <p>숫자를 직접 넣어 보는 참고용 계산입니다. 실제 보상 조건은 상담에서 확정됩니다.</p>
      <div class="appeal-calc-row">
        <label>하루 픽업 건수<input name="count" type="number" inputmode="numeric" min="0" max="9999" placeholder="예: 30"></label>
        <label>건당 보상(원)<input name="rate" type="number" inputmode="numeric" min="0" max="1000000" placeholder="상담 금액"></label>
        <label>한 달 운영일<input name="days" type="number" inputmode="numeric" min="0" max="31" placeholder="예: 25"></label>
      </div>
      <output aria-live="polite"><span>월 예상 픽업 보상</span><strong data-appeal-total>세 칸을 채워 주세요</strong></output>
      <small>매장 방문 고객의 추가 구매 매출과 세금·수수료는 포함하지 않았습니다.</small>
    </form></div>`;
}

export function appealSlide(c, next) {
  return `<section class="partner-slide appeal-slide appeal-${c.kind} slide-${c.id}" id="partner-${c.id}" aria-labelledby="partner-title-${c.id}">
    <div class="slide-copy">
      <p class="slide-label">${esc(c.label)}</p>
      <h2 id="partner-title-${c.id}">${lines(c.title)}</h2>
      <p class="slide-lead">${esc(c.lead)}</p>
      <div class="slide-actions">${c.action || ""}${c.kind === "faq" ? '<a href="#partner-inquiry">가맹 상담 신청 ↗</a>' : ""}${nextButton(next)}</div>
    </div>
    ${body(c)}
  </section>`;
}

export function bindAppeal(root) {
  const form = root.querySelector("[data-appeal-calc]");
  if (!form || form.dataset.bound) return;
  form.dataset.bound = "1";
  form.addEventListener("input", () => {
    const n = (k) => Number(form.elements[k].value);
    const filled = ["count", "rate", "days"].every((k) => form.elements[k].value !== "");
    const total = n("count") * n("rate") * n("days");
    form.querySelector("[data-appeal-total]").textContent =
      filled && Number.isFinite(total) ? `약 ${Math.round(total).toLocaleString("ko-KR")}원` : "세 칸을 채워 주세요";
  });
}

// ── 구매자 홈 ───────────────────────────────────────────────
const buyerPoints = [
  ["보고 고르는 장보기", "본사 라이브에서 진행자가 상품을 직접 자르고 상태를 보여줍니다. 궁금한 건 채팅으로 바로 물어보세요."],
  ["제철을 아는 본사", "그 계절에 맛이 오른 상품을 본사가 골라 회차별로 소개합니다. 고민 없이 오늘의 공구부터 보세요."],
  ["함께 사서 더 가볍게", "이웃과 함께 모아 주문하는 공동구매라 회차별 공구가와 라이브 특가로 만날 수 있어요."],
  ["택배 대신 동네 픽업", "가까운 픽업점에서 원하는 날 찾아가세요. 상자 쓰레기도, 부재중 배송 걱정도 없습니다."],
  ["필요한 만큼만 들여와요", "마감된 주문만큼 들여오는 구조라 오래 쌓아 둔 재고가 아닌, 이번 회차 상품을 받습니다."],
  ["문제가 있으면 앱에서", "받은 상품에 문제가 있으면 주문 내역에서 사유를 골라 환불을 요청하고, 결과는 알림함으로 받아요."],
];
const buyerPerks = [
  ["초대 회원가", "점포에서 받은 초대 코드를 등록하면 회원 공구가가 열립니다."],
  ["라이브 특가", "본사 생방송이 진행되는 동안에만 적용되는 회차별 가격이 있어요."],
  ["우리 점포 쿠폰", "단골 픽업점이 발급한 할인 쿠폰을 결제할 때 바로 쓸 수 있어요."],
  ["방송·픽업 알림", "찜한 상품과 방송 시작, 픽업 준비 소식을 알림함으로 알려드려요."],
];
const buyerFaq = [
  ["언제 받을 수 있나요?", "상품마다 픽업일이 정해져 있고, 결제할 때 고른 픽업점과 날짜에 찾으시면 됩니다. 준비가 끝나면 알림을 보내드려요."],
  ["정해진 날 못 가면 어떻게 하나요?", "픽업점 운영 시간 안에 방문하기 어렵다면 문의하기로 알려주세요. 점포와 함께 방법을 안내해 드립니다."],
  ["결제 후 취소할 수 있나요?", "주문 내역에서 픽업 준비 전 주문은 전체 취소를 요청할 수 있어요. 처리 결과는 알림함에서 확인합니다."],
];

export function buyerAppeal() {
  return `<section class="chapter buyer-appeal" aria-labelledby="buyer-appeal-title"><div class="chapter-inner">
    <div class="appeal-head"><p class="overline">콘브리오 장보기</p><h2 id="buyer-appeal-title">이웃과 함께 담으면<br>장보기가 달라져요.</h2><p>라이브로 보고, 함께 사고, 동네에서 받는 장보기. 콘브리오가 약속하는 여섯 가지예요.</p></div>
    <div class="buyer-appeal-grid">${buyerPoints
      .map(([t, d], i) => `<article><span>${String(i + 1).padStart(2, "0")}</span><h3>${esc(t)}</h3><p>${esc(d)}</p></article>`)
      .join("")}</div>
  </div></section>`;
}
export function buyerExtras(user) {
  const invited = user?.invited;
  return `<section class="chapter buyer-perks" aria-labelledby="buyer-perks-title"><div class="chapter-inner buyer-perks-layout">
    <div><p class="overline">회원 혜택</p><h2 id="buyer-perks-title">초대받은 이웃은<br>더 가볍게 장봐요.</h2><p>${invited ? "초대 회원가가 이미 적용되고 있어요. 단골 픽업점의 쿠폰과 라이브 특가도 챙겨 보세요." : "단골 픽업점에서 받은 초대 코드를 등록하면 회원 공구가로 장볼 수 있어요."}</p>
      <div class="actions"><a class="btn primary" href="#${invited ? "shop" : user ? "my" : "login"}">${invited ? "회원가로 장보기" : user ? "초대 코드 등록" : "로그인하고 혜택 받기"}</a><a class="btn" href="#inbox">알림함</a></div></div>
    <ul>${buyerPerks.map(([t, d]) => `<li><strong>${esc(t)}</strong><span>${esc(d)}</span></li>`).join("")}</ul>
  </div></section>
  <section class="chapter buyer-faq" aria-labelledby="buyer-faq-title"><div class="chapter-inner buyer-perks-layout">
    <div><p class="overline">처음이신가요?</p><h2 id="buyer-faq-title">자주 묻는 질문</h2><p>주문 변경, 수령과 환불이 더 궁금하면 고객센터의 전체 질문을 확인하세요.</p><div class="actions"><a class="btn" href="#help">전체 질문 보기</a></div></div>
    <div class="appeal-faq">${buyerFaq
      .map(([q, a], i) => `<details${i === 0 ? " open" : ""}><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`)
      .join("")}</div>
  </div></section>`;
}
