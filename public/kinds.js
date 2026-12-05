// 상품 카테고리 칩: 같은 화면 안에서 상품 카드를 다시 그리지 않고 걸러 보여준다.
// 사용: <div data-kind-scope data-kind-limit="8">${kindChips(items)}<div class="products">…<article data-kind="과일">…</div></div>
const esc = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );

export function kindChips(items, order = []) {
  const counts = new Map();
  for (const p of items) counts.set(p.kind || "기타", (counts.get(p.kind || "기타") || 0) + 1);
  if (counts.size < 2) return "";
  const kinds = [...counts.keys()].sort(
    (a, b) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99),
  );
  return `<div class="filter-row kind-chips" role="group" aria-label="상품 카테고리">${[
    ["", `전체 ${items.length}`],
    ...kinds.map((k) => [k, `${k} ${counts.get(k)}`]),
  ]
    .map(
      ([k, label], i) =>
        `<button type="button" class="chip${i === 0 ? " active" : ""}" aria-pressed="${i === 0}" data-kind-chip="${esc(k)}">${esc(label)}</button>`,
    )
    .join("")}</div>`;
}

export function applyKind(scope, kind = scope.dataset.kindActive || "") {
  scope.dataset.kindActive = kind;
  const limit = Number(scope.dataset.kindLimit) || Infinity;
  let shown = 0,
    matched = 0;
  for (const card of scope.querySelectorAll("[data-kind]")) {
    const match = !kind || card.dataset.kind === kind;
    if (match) matched++;
    const visible = match && shown < limit;
    if (visible) shown++;
    card.hidden = !visible;
  }
  for (const chip of scope.querySelectorAll("[data-kind-chip]")) {
    const on = chip.dataset.kindChip === kind;
    chip.classList.toggle("active", on);
    chip.setAttribute("aria-pressed", String(on));
  }
  const more = scope.querySelector("[data-kind-more]");
  if (more) {
    more.hidden = matched <= shown;
    const count = more.querySelector("[data-kind-count]");
    if (count) count.textContent = String(matched);
  }
}

if (typeof document !== "undefined" && !window.__kindChips) {
  window.__kindChips = true;
  document.addEventListener("click", (event) => {
    const chip = event.target.closest?.("[data-kind-chip]");
    const scope = chip?.closest("[data-kind-scope]");
    if (!scope) return;
    applyKind(scope, chip.dataset.kindChip);
  });
  // 화면이 새로 그려질 때 개수 제한(data-kind-limit)을 바로 적용한다.
  const prime = () => {
    for (const scope of document.querySelectorAll("[data-kind-scope]:not([data-kind-ready])")) {
      scope.dataset.kindReady = "1";
      applyKind(scope, "");
    }
  };
  new MutationObserver(prime).observe(document.documentElement, { childList: true, subtree: true });
  prime();
}
