// 간편로그인 뒤 첫 진입 시트: ① 서비스 이용 동의 → ② 프로필 설정(닉네임·연락처·배송지·추천인)
// 페이지(#app) 바깥 body에 띄워서, 뒤에 보던 콘브리오몰·라이브 화면이 흐리게 보이게 한다.
// ctx: { user, esc, storeName, linked, action(name, body), done(), logout() }

const svg = (d, size = 20) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ico = {
  shield: '<path d="M12 3 5 6v5c0 4.5 3 8.3 7 10 4-1.7 7-5.5 7-10V6l-7-3Z"/><path d="m9 12 2 2 4-4"/>',
  check: '<path d="m5 12 5 5L19 7"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3Z"/>',
  store: '<path d="M4 9 5.5 4h13L20 9M4 9h16v11H4V9Z"/><path d="M9 20v-5h6v5"/>',
  pin: '<path d="M12 21s-6-5.4-6-11a6 6 0 0 1 12 0c0 5.6-6 11-6 11Z"/><circle cx="12" cy="10" r="2.2"/>',
};

const terms = [
  ["terms", true, "서비스 이용약관 동의", "콘브리오 공동구매 주문, 픽업 예약, 라이브 시청과 채팅 이용에 관한 약속이에요. 주문은 고른 날짜에 가맹점에서 받는 픽업 방식이며, 취소·환불은 주문 내역에서 요청할 수 있어요.", "#terms"],
  ["privacy", true, "개인정보 수집 및 이용 동의", "수집 항목: 간편로그인 식별값, 닉네임, 휴대전화 번호, 배송지 주소. 목적: 회원 확인, 주문·픽업 안내, 배송지 관리. 보관: 회원 탈퇴 시까지(법령이 정한 거래 기록은 정해진 기간 동안).", "#privacy"],
  ["marketing", false, "마케팅 정보 수신 동의", "가맹점 공동구매 소식, 라이브 방송 알림, 쿠폰 혜택을 카카오톡·문자로 보내 드려요. 동의하지 않아도 장보기는 그대로 할 수 있고, 마이페이지에서 언제든 바꿀 수 있어요.", ""],
];

function consentMarkup({ esc }) {
  return `<div class="onb onb-consent" data-onb="consent"><div class="onb-dim"></div>
  <form class="onb-sheet" data-onb-form="consent" role="dialog" aria-modal="true" aria-labelledby="onb-consent-title">
    <header class="onb-head"><span class="onb-icon">${svg(ico.shield, 22)}</span><div><h2 id="onb-consent-title">서비스 이용 동의</h2><p>콘브리오에서 장보기 전에 아래 약관을 확인해 주세요</p></div></header>
    <label class="onb-all"><input type="checkbox" data-onb-all><i>${svg(ico.check, 16)}</i><strong>전체 동의</strong><small>선택 항목 포함</small></label>
    <div class="onb-terms">${terms
      .map(
        ([key, need, title, body, href]) =>
          `<details class="onb-term"><summary><label><input type="checkbox" name="${key}"${need ? " data-required" : ""}><i>${svg(ico.check, 14)}</i><span><b class="${need ? "need" : "opt"}">[${need ? "필수" : "선택"}]</b> ${title}</span></label><em>${svg(ico.down, 18)}</em></summary><p>${body}${href ? ` <a href="${href}" target="_blank" rel="noopener">전문 보기</a>` : ""}</p></details>`,
      )
      .join("")}</div>
    <p class="onb-error" data-onb-error role="alert" hidden></p>
    <footer class="onb-foot"><button class="onb-primary" data-onb-submit disabled>동의하고 시작하기</button><button type="button" class="onb-link" data-onb-logout>동의하지 않고 로그아웃</button></footer>
  </form></div>`;
}

function profileMarkup({ user, esc, storeName, linked }) {
  const u = user;
  const fromSocial = !u.address && u.socialAddress;
  const address = u.address || u.socialAddress || "";
  const provider = u.provider === "naver" ? "네이버" : u.provider === "kakao" ? "카카오" : "간편로그인";
  const nickname = /이웃$/.test(u.name || "") ? "" : u.name || "";
  return `<div class="onb onb-profile" data-onb="profile"><div class="onb-dim"></div>
  <form class="onb-card" data-onb-form="profile" role="dialog" aria-modal="true" aria-labelledby="onb-profile-title" novalidate>
    <div class="onb-scroll">
    <h2 id="onb-profile-title" tabindex="-1">프로필 설정</h2>
    ${storeName ? `<p class="onb-store">${svg(ico.store, 15)}<span><span><strong>${esc(storeName)}</strong> 소속으로 장보기를 시작해요</span>${linked ? "<small>가맹점에서 받은 링크·QR로 들어와서 따로 고르지 않아도 돼요</small>" : ""}</span></p>` : ""}
    <label class="onb-label" for="onb-name">닉네임</label>
    <div class="onb-guide"><p>${svg(ico.bulb, 15)} <strong>닉네임 작성 가이드</strong></p><p>픽업할 때 점주님이 바로 알아볼 수 있게 아래처럼 지어 주세요.</p>
      <div><span>단지·동네 이름 + 숫자 4자리</span><em>가람마을 1234</em></div>
      <div><span>기타 + 숫자 4자리</span><em>기타 1234</em></div>
      <small>아파트가 아니거나 동네 이름이 애매하면 '기타 + 숫자 4자리'로 적어 주세요. 숫자는 휴대전화 뒷자리를 쓰면 기억하기 쉬워요.</small></div>
    <input id="onb-name" name="name" maxlength="35" autocomplete="nickname" required placeholder="예: 가람마을 1234" value="${esc(nickname)}">
    <label class="onb-label" for="onb-phone">휴대전화 번호</label>
    <input id="onb-phone" name="phone" type="tel" inputmode="numeric" autocomplete="tel-national" placeholder="숫자만 입력 (01012345678)" value="${esc(u.phone || "")}">
    <ul class="onb-help"><li>픽업일 안내 알림을 보낼 때 필요해요.</li><li>번호를 저장하지 않으면 픽업일 알림을 받을 수 없어요.</li></ul>
    <label class="onb-label" for="onb-address">배송지 주소 ${fromSocial ? `<span class="onb-from">${svg(ico.pin, 12)} ${provider}에서 가져왔어요</span>` : ""}</label>
    <input id="onb-address" name="address" maxlength="180" autocomplete="street-address" required placeholder="도로명 또는 지번 주소" value="${esc(address)}">
    <input name="addressDetail" maxlength="80" autocomplete="address-line2" placeholder="상세 주소 (동·호수, 선택)" aria-label="상세 주소">
    <ul class="onb-help"><li>${fromSocial ? `${provider}에 등록된 주소를 기본으로 넣었어요. 다르면 고쳐 주세요.` : "택배 상품이나 가까운 가맹점 안내에 쓰여요."}</li></ul>
    <label class="onb-label" for="onb-ref">추천인 닉네임 <small>(선택)</small></label>
    <input id="onb-ref" name="recommender" maxlength="35" placeholder="나를 초대한 이웃의 닉네임" value="${esc(u.recommender || "")}">
    <p class="onb-error" data-onb-error role="alert" hidden></p>
    </div>
    <footer class="onb-two"><button type="button" class="onb-ghost" data-onb-later>다음에</button><button class="onb-primary">저장</button></footer>
  </form></div>`;
}

let current = null;

export function closeOnboard() {
  document.querySelector("[data-onb]")?.remove();
  document.body.classList.remove("onb-open");
  current = null;
}

export function showOnboard(step, ctx) {
  const open = document.querySelector("[data-onb]");
  if (open?.dataset.onb === step) {
    current = ctx;
    return;
  }
  open?.remove();
  current = ctx;
  document.body.insertAdjacentHTML("beforeend", step === "consent" ? consentMarkup(ctx) : profileMarkup(ctx));
  document.body.classList.add("onb-open");
  document.querySelector(step === "consent" ? "[data-onb-all]" : "#onb-profile-title")?.focus({ preventScroll: true });
}

function syncConsent(form) {
  const boxes = [...form.querySelectorAll(".onb-term input")];
  form.querySelector("[data-onb-all]").checked = boxes.every((b) => b.checked);
  form.querySelector("[data-onb-submit]").disabled = !boxes.filter((b) => b.hasAttribute("data-required")).every((b) => b.checked);
}

async function run(form, fn) {
  const error = form.querySelector("[data-onb-error]");
  error.hidden = true;
  for (const b of form.querySelectorAll("button")) b.disabled = true;
  try {
    await fn();
  } catch (e) {
    error.textContent = e?.message || "저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.";
    error.hidden = false;
    for (const b of form.querySelectorAll("button")) b.disabled = false;
    if (form.dataset.onbForm === "consent") syncConsent(form);
  }
}

if (typeof document !== "undefined" && !window.__onboard) {
  window.__onboard = true;
  document.addEventListener("change", (event) => {
    const form = event.target.closest?.('[data-onb-form="consent"]');
    if (!form) return;
    if (event.target.matches("[data-onb-all]"))
      for (const b of form.querySelectorAll(".onb-term input")) b.checked = event.target.checked;
    syncConsent(form);
  });
  document.addEventListener("click", (event) => {
    // 약관 줄의 체크박스를 누르면 펼치지 않고 체크만 한다.
    if (event.target.closest?.(".onb-term summary label")) {
      event.preventDefault();
      const box = event.target.closest("label").querySelector("input");
      box.checked = !box.checked;
      box.dispatchEvent(new Event("change", { bubbles: true }));
      return;
    }
    const form = event.target.closest?.("[data-onb-form]");
    if (!form || !current) return;
    if (event.target.closest("[data-onb-logout]")) {
      const ctx = current;
      closeOnboard();
      ctx.logout();
      return;
    }
    if (event.target.closest("[data-onb-later]")) {
      const ctx = current;
      run(form, async () => {
        await ctx.action("buyerLater", {});
        closeOnboard();
        await ctx.done();
      });
    }
  });
  document.addEventListener("submit", (event) => {
    const form = event.target.closest?.("[data-onb-form]");
    if (!form || !current) return;
    event.preventDefault();
    const ctx = current;
    const fd = new FormData(form);
    const get = (k) => String(fd.get(k) ?? "").trim();
    run(form, async () => {
      if (form.dataset.onbForm === "consent")
        await ctx.action("buyerConsent", { terms: fd.has("terms"), privacy: fd.has("privacy"), marketing: fd.has("marketing") });
      else {
        if (get("name").length < 2) throw Error("닉네임을 2자 이상 입력해 주세요.");
        if (get("address").length < 5) throw Error("배송지 주소를 입력해 주세요.");
        await ctx.action("buyerSetup", { name: get("name"), phone: get("phone"), address: get("address"), addressDetail: get("addressDetail"), recommender: get("recommender") });
      }
      closeOnboard();
      await ctx.done();
    });
  });
}
