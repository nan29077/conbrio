// 공동구매몰 상품 카드와 목록(카드형·리스트형), 마감 카운트다운.
// 가격은 서버가 이 고객에게 적용한 값(p.price)만 쓴다. 할인가를 받을 수 없는 고객에게는 할인가를 보여주지 않는다.
const VIEW_KEY = "conbrio:list-view";

export function viewMode() {
  try {
    return localStorage.getItem(VIEW_KEY) === "list" ? "list" : "card";
  } catch {
    return "card";
  }
}

const pad = (n) => String(n).padStart(2, "0");
/** 마감까지 남은 시간: 하루 넘게 남으면 D-n, 그 안이면 시:분:초. */
export function countdown(deadline, now = Date.now()) {
  const left = Date.parse(deadline) - now;
  if (!Number.isFinite(left) || left <= 0) return "";
  const days = Math.floor(left / 86400000);
  if (days >= 1) return `D-${days}`;
  const s = Math.floor(left / 1000);
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}

/**
 * 상품 카드. h: { esc, money, imageUrl, icon, isOpen, dateLabel, today, wishButton, priceLabel, quick, href }
 */
export function gbCard(p, h) {
  const { esc, money, icon } = h;
  const open = h.isOpen(p);
  const href = h.href || "#product/" + encodeURIComponent(p.id);
  const soon = p.saleStart > h.today;
  const badge = !open
    ? soon
      ? ["판매 예정", "soon"]
      : ["마감", "closed"]
    : p.priceType === "live"
      ? ["LIVE 특가", "live"]
      : p.category === "regular"
        ? ["상시 판매", "regular"]
        : ["공동구매", "deal"];
  const discounted = Number(p.regular) > Number(p.price);
  const rate = discounted ? Math.round((1 - p.price / p.regular) * 100) : 0;
  const joined = Number(p.joined || 0),
    buyers = Number(p.buyers || 0),
    stock = Math.max(0, Number(p.stock || 0));
  const goal = joined + stock;
  const progress = goal ? Math.min(100, Math.round((joined / goal) * 100)) : 0;
  const timer =
    open && p.deadline && p.category !== "regular"
      ? `<span class="gb-timer" data-countdown="${esc(p.deadline)}">${icon("clock", 13)}<b>${esc(countdown(p.deadline))}</b></span>`
      : "";
  const locked =
    p.priceType === "regular" && p.category !== "regular" && !h.mall
      ? `<p class="gb-lock">쿠폰·추천 링크로 할인가</p>`
      : "";
  const people =
    p.category === "regular"
      ? `<p class="gb-meta">${icon("bag", 13)}${esc(h.dateLabel(p.date))} 픽업</p>`
      : `<div class="gb-progress" aria-label="참여 ${buyers}명, 남은 수량 ${stock}개"><span style="width:${progress}%"></span></div><p class="gb-meta"><strong>${buyers.toLocaleString("ko-KR")}명</strong> 참여 · ${open ? `남은 ${stock.toLocaleString("ko-KR")}개` : "판매 종료"}<span class="gb-pickup">${esc(h.dateLabel(p.date))} 픽업</span></p>`;
  return `<article class="product gb-card${open ? "" : " is-closed"}" data-kind="${esc(p.kind || "기타")}">
<div class="pic"><a href="${href}" aria-label="${esc(p.name)} 상세 보기"><img src="${h.imageUrl(p.image)}" alt="${esc(p.name)}" loading="lazy" width="480" height="480"></a><span class="gb-badge ${badge[1]}">${badge[0]}</span>${timer}${h.wishButton(p)}${open && h.quick ? `<button class="add" data-shop="quick" data-id="${esc(p.id)}" aria-label="${esc(p.name)} 담기">${icon("plus", 18)}</button>` : ""}</div>
<div class="content"><p class="gb-kind">${esc(p.kind || "기타")}${p.supplier ? ` · ${esc(p.supplier)}` : ""}</p><a href="${href}"><h3>${esc(p.name)}</h3></a><p class="unit">${esc(p.unit || "")}</p>
<div class="gb-price">${rate ? `<em>${rate}%</em>` : ""}<strong>${money(p.price)}</strong>${discounted ? `<del>${money(p.regular)}</del>` : ""}<small>${esc(h.priceLabel(p))}</small></div>${locked}${people}</div></article>`;
}

/** 목록 위 도구 막대: 개수와 카드형·리스트형 전환. */
export function gbToolbar(count, label = "상품") {
  const mode = viewMode();
  const b = (key, text, svg) =>
    `<button type="button" data-gb-view="${key}" aria-pressed="${mode === key}" aria-label="${text}로 보기"><svg viewBox="0 0 20 20" aria-hidden="true">${svg}</svg><span>${text}</span></button>`;
  return `<div class="gb-toolbar"><p>${label} <strong data-gb-count>${count}</strong>개</p><div class="gb-view" role="group" aria-label="보기 방식">${b("card", "카드형", '<rect x="2" y="2" width="7" height="7" rx="1.5"/><rect x="11" y="2" width="7" height="7" rx="1.5"/><rect x="2" y="11" width="7" height="7" rx="1.5"/><rect x="11" y="11" width="7" height="7" rx="1.5"/>')}${b("list", "리스트형", '<rect x="2" y="3" width="5" height="5" rx="1.2"/><path d="M9.5 4.5h8.5M9.5 7h5.5"/><rect x="2" y="12" width="5" height="5" rx="1.2"/><path d="M9.5 13.5h8.5M9.5 16h5.5"/>')}</div></div>`;
}

export const gbGridClass = () => `products gb-grid view-${viewMode()}`;

function recount(scope) {
  const out = scope?.querySelector("[data-gb-count]");
  if (!out) return;
  out.textContent = [...scope.querySelectorAll(".gb-card")].filter((c) => !c.hidden).length;
}

let bound = false;
/** 문서 전체에 한 번만 연결: 보기 전환, 카테고리 칩 뒤 개수 갱신, 카운트다운. */
export function bindGroupbuy() {
  if (bound) return;
  bound = true;
  document.addEventListener("click", (event) => {
    const toggle = event.target.closest("[data-gb-view]");
    if (toggle) {
      const mode = toggle.dataset.gbView === "list" ? "list" : "card";
      try {
        localStorage.setItem(VIEW_KEY, mode);
      } catch {}
      for (const grid of document.querySelectorAll(".gb-grid")) {
        grid.classList.toggle("view-list", mode === "list");
        grid.classList.toggle("view-card", mode === "card");
      }
      for (const b of document.querySelectorAll("[data-gb-view]"))
        b.setAttribute("aria-pressed", String(b.dataset.gbView === mode));
      return;
    }
    const chip = event.target.closest("[data-kind-chip],[data-mall-kind]");
    if (chip) requestAnimationFrame(() => recount(chip.closest("[data-kind-scope],[data-mall-deals]")));
  });
  setInterval(() => {
    const now = Date.now();
    for (const el of document.querySelectorAll("[data-countdown]")) {
      const left = countdown(el.dataset.countdown, now);
      const b = el.querySelector("b");
      if (b && b.textContent !== left) b.textContent = left || "마감";
      el.classList.toggle("urgent", Date.parse(el.dataset.countdown) - now < 3 * 3600000);
    }
  }, 1000);
}
