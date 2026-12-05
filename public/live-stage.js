// 라이브 시청 화면: 모바일에서 ‘상품’과 ‘채팅’ 탭을 바꿔 보여준다(PC에서는 둘 다 보인다).
if (typeof document !== "undefined" && !window.__liveStage) {
  window.__liveStage = true;
  document.addEventListener("click", (event) => {
    const tab = event.target.closest?.("[data-live-tab]");
    if (!tab) return;
    const stage = document.querySelector("[data-live-stage]");
    if (!stage) return;
    stage.dataset.liveView = tab.dataset.liveTab;
    for (const t of document.querySelectorAll("[data-live-tab]"))
      t.setAttribute("aria-pressed", String(t === tab));
    stage.scrollIntoView({ block: "start", behavior: "smooth" });
  });
}