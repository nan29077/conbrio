const benefits = {
  owner: [
    [
      "우리 점포만의 콘브리오몰",
      "쿠폰과 추천 링크를 만들어 동네 단골에게 오늘의 공구를 알려보세요.",
    ],
    [
      "입고와 픽업을 한 화면에서",
      "도착한 상품을 확인하고, 고객의 수령번호나 QR로 주문을 찾아요.",
    ],
    [
      "픽업부터 정산 내역까지",
      "수령 완료 건과 점포별 정산을 운영 화면에서 확인하세요.",
    ],
  ],
  buyer: [
    [
      "제철 상품을 동네에서",
      "오늘의 공동구매와 점포별 일정을 보고 원하는 상품을 골라요.",
    ],
    [
      "본사 라이브 특가와 다시보기",
      "방송에서 상품 구성과 라이브 특가를 확인하고 지난 방송도 다시 볼 수 있어요.",
    ],
    [
      "편한 날, 가까운 점포에서 픽업",
      "받을 날짜를 고르고, 준비 알림을 받으면 수령번호나 QR을 보여주세요.",
    ],
  ],
};

export function loginGallery(owner) {
  const role = owner ? "owner" : "buyer";
  const title = owner ? "가맹점주 혜택" : "구매자 혜택";
  const slides = benefits[role];
  return `<section class="account-art" aria-label="${title}">
    <div class="login-benefit-track" id="login-benefits" tabindex="0" role="region" aria-label="${title} 사진과 안내">
      ${slides.map(([heading, description], index) => {
        const image = `/media/login-${role}-${index + 1}.webp`;
        return `<article class="login-benefit-slide" style="--benefit-image:url('${image}')"><img src="${image}" alt="" ${index ? 'loading="lazy"' : ""}><div class="login-benefit-copy"><h2>${heading}</h2><p>${description}</p></div></article>`;
      }).join("")}
    </div>
    <div class="login-benefit-controls">
      <button type="button" data-benefit-step="-1" aria-controls="login-benefits" aria-label="이전 혜택" disabled>←</button>
      <span class="login-benefit-index" role="status">1 / ${slides.length}</span>
      <button type="button" data-benefit-step="1" aria-controls="login-benefits" aria-label="다음 혜택">→</button>
    </div>
  </section>`;
}

export function bindLoginGallery(root) {
  const track = root.querySelector(".login-benefit-track");
  if (!track) return;
  const gallery = track.closest(".account-art");
  const [prev, next] = gallery.querySelectorAll("[data-benefit-step]");
  const status = gallery.querySelector(".login-benefit-index");
  const count = track.children.length;
  let slide = 0;
  const move = (step) =>
    track.scrollTo({
      left: (slide + step) * track.clientWidth,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  prev.addEventListener("click", () => move(-1));
  next.addEventListener("click", () => move(1));
  track.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    move(event.key === "ArrowLeft" ? -1 : 1);
  });
  track.addEventListener(
    "scroll",
    () => {
      const index = Math.round(track.scrollLeft / track.clientWidth);
      if (index === slide) return;
      slide = index;
      prev.disabled = slide === 0;
      next.disabled = slide === count - 1;
      status.textContent = `${slide + 1} / ${count}`;
    },
    { passive: true },
  );
}
