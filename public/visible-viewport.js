// 모바일 키보드는 레이아웃 높이를 유지한 채 실제로 보이는 영역만 줄일 수 있다.
const viewport = window.visualViewport;
if (viewport) {
  const update = () => {
    if (Math.abs(viewport.scale - 1) > 0.01) return;
    const style = document.documentElement.style;
    style.setProperty("--visible-height", viewport.height + "px");
    style.setProperty("--visible-top", viewport.offsetTop + "px");
  };
  update();
  viewport.addEventListener("resize", update);
  viewport.addEventListener("scroll", update);
  window.addEventListener("pageshow", update);
}
