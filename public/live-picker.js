// 라이브 편성: 상품관리에 등록한 상품을 검색·카테고리로 골라 방송에 연동한다.
// 하루 한 방송에 상품 20~30개를 소개하는 운영을 기준으로, 많은 상품 중에서 빠르게 고를 수 있게 한다.
const esc = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );

export function pickerTools(kinds) {
  return `<div class="op-pick-tools">
    <input type="search" data-pick-search placeholder="상품명·구성·공급사 검색" aria-label="방송 상품 검색">
    <select data-pick-filter aria-label="카테고리"><option value="">전체 카테고리</option>${kinds
      .map((k) => `<option>${esc(k)}</option>`)
      .join("")}</select>
    <button type="button" class="op-btn" data-pick-all>보이는 상품 모두 선택</button>
    <button type="button" class="op-btn" data-pick-none>선택 해제</button>
    <strong class="op-pick-count" data-pick-count aria-live="polite">선택 0개</strong>
  </div>`;
}

export function livePickerNote() {
  return '<p class="op-note op-wide">이 방송은 <strong>모든 가맹점 콘브리오몰</strong>에 송출됩니다. 고객이 들어온 가맹점몰에서 산 라이브 상품과 일반 상품은 그 가맹점 주문·매출로 집계됩니다.</p>';
}

function refresh(box) {
  const q = (box.querySelector("[data-pick-search]")?.value || "").trim().toLowerCase();
  const kind = box.querySelector("[data-pick-filter]")?.value || "";
  for (const row of box.querySelectorAll("[data-pick-name]")) {
    const checked = row.querySelector('input[name="productIds"]')?.checked;
    const match = (!q || row.dataset.pickName.includes(q)) && (!kind || row.dataset.pickKind === kind);
    row.hidden = !match && !checked;
  }
  const n = box.querySelectorAll('input[name="productIds"]:checked').length;
  const count = box.querySelector("[data-pick-count]");
  if (count) {
    count.textContent = `선택 ${n}개 · 한 방송 20~30개`;
    count.classList.toggle("is-over", n > 30);
  }
}

function setAll(box, on) {
  for (const row of box.querySelectorAll("[data-pick-name]")) {
    if (on && row.hidden) continue;
    const input = row.querySelector('input[name="productIds"]');
    if (!input || input.disabled || input.checked === on) continue;
    input.checked = on;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }
  refresh(box);
}

if (typeof document !== "undefined" && !window.__livePicker) {
  window.__livePicker = true;
  document.addEventListener("input", (e) => {
    const box = e.target.closest?.("[data-live-picker]");
    if (box && e.target.matches("[data-pick-search]")) refresh(box);
  });
  document.addEventListener("change", (e) => {
    const box = e.target.closest?.("[data-live-picker]");
    if (box && (e.target.matches("[data-pick-filter]") || e.target.name === "productIds")) refresh(box);
  });
  document.addEventListener("click", (e) => {
    const box = e.target.closest?.("[data-live-picker]");
    if (!box) return;
    if (e.target.closest("[data-pick-all]")) setAll(box, true);
    if (e.target.closest("[data-pick-none]")) setAll(box, false);
  });
  // 대화상자가 열리면 선택 개수를 바로 표시한다.
  new MutationObserver(() => {
    for (const box of document.querySelectorAll("[data-live-picker]:not([data-pick-ready])")) {
      box.dataset.pickReady = "1";
      refresh(box);
    }
  }).observe(document.documentElement, { childList: true, subtree: true });
}
