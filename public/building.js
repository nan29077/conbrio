import { menuButton } from "./portal.js";

const floors = [
  { id: "roof", code: "RF", title: "콘브리오 소개", short: "콘브리오 소개", room: "옥상 정원", note: "함께 장보는 이야기", lead: "좋은 먹거리를 발견하는 순간부터 동네 매장에서 장바구니를 건네받는 순간까지." },
  { id: "partner", code: "4F", title: "가맹 안내·상담", short: "가맹 상담", room: "파트너 라운지", note: "개설과 매장 운영", lead: "본사의 방송과 공동구매를 우리 동네 픽업 매장에서 어떻게 이어가는지 살펴보세요." },
  { id: "studio", code: "3F", title: "라이브 방송", short: "라이브 방송", room: "라이브 스튜디오", note: "방송과 편성 안내", lead: "카메라 앞에서 보여드리는 크기와 구성, 진행자가 직접 들려주는 오늘의 먹거리 이야기." },
  { id: "market", code: "2F", title: "오늘의 공구", short: "오늘의 공구", room: "공동구매 마켓", note: "날짜별 공동구매", lead: "우리 동네에서 함께 주문하는 먹거리를 판매 날짜와 카테고리별로 만나보세요." },
  { id: "pickup", code: "1F", title: "주문·픽업 안내", short: "주문·픽업", room: "동네 픽업 데스크", note: "주문 확인과 수령", lead: "주문한 상품의 준비 상태부터 찾아갈 매장과 수령번호까지, 방문 전 이곳에서 확인하세요." },
];
const href = (f) => f.id === "market" ? "#shop" : "#floor/" + f.id;
const picture = (style, name, alt, lazy = false) => {
  const path = "/media/building/" + (style && style !== "classic" ? encodeURIComponent(style) + "/" : "");
  return `<picture><source media="(max-width:830px)" srcset="${path}${name}-mobile.webp"><img src="${path}${name}.webp" alt="${alt}" ${lazy ? 'loading="lazy" decoding="async"' : 'fetchpriority="high"'}></picture>`;
}
function floorLinks(active = "") {
  return floors.map(f => `<a href="${href(f)}" ${f.id === active ? 'aria-current="page"' : ""}>${f.code} · ${f.short}</a>`).join("");
}
export function buildingNav() {
  return floors.map(f=>`<a href="${href(f)}"><strong>${f.code === "RF" ? "ROOFTOP" : f.code}</strong><span>${f.title} · ${f.note}</span></a>`).join("");
}
const wordmark = '<a class="brio-word" href="#entry" aria-label="콘브리오 홈"><img src="/media/wordmark.webp?v=building" alt="CON BRIO"></a>';
// The tracks follow the floor dividers in each building image.
const portraitTracks = {
  limestone: "17% 18% 18% 17% 30%",
  terracotta: "17% 16% 17% 17% 33%",
  glasshouse: "20% 17% 18% 18% 27%",
  storybook: "17% 15% 16% 16% 36%",
  clay: "18% 18% 18% 17% 29%",
  seongsu: "21% 18% 18% 16% 27%",
  hannam: "22% 18% 18% 17% 25%",
  yeonnam: "23% 18% 16% 17% 26%",
};

// Each rectangle follows a clear pane or terrace in the corresponding photograph.
// Coordinates are percentages of the whole photo: left, top, width, figure height.
const occupiedWindows = {
  seongsu: [
    ["walk", 52, 11.9, 25, 6.6], ["consultant", 56, 31.3, 8, 6.4],
    ["host", 44, 48.7, 8, 6.8], ["grocer", 58, 64.4, 8, 7.4], ["walk", 45, 80.1, 22, 8.5],
  ],
  hannam: [
    ["walk", 34, 12.0, 20, 6.9], ["consultant", 49, 31.3, 8, 6.7],
    ["host", 42, 48.6, 8, 7.2], ["grocer", 40, 65.3, 8, 6.7], ["walk", 62, 82.4, 15, 8.7],
  ],
  yeonnam: [
    ["walk", 39, 14.1, 20, 6.7], ["consultant", 51, 32.1, 8, 6.5],
    ["host", 62, 49.0, 8, 6.7], ["grocer", 38, 64.4, 8, 7.2], ["walk", 49, 80.2, 13, 8.8],
  ],
};
function residents(windows) {
  if (!windows) return "";
  return `<div class="brio-residents" aria-hidden="true">${windows.map(([role, x, y, width, height], i) =>
    `<span class="brio-pane" style="left:${x}%;top:${y}%;width:${width}%;height:${height}%;--phase:-${i * 1.43 + 2}s"><span class="brio-person brio-${role}"></span></span>`
  ).join("")}</div>`;
}

export function buildingHome(style, slogan, signedIn, marginStyle = "market", cartLink = "") {
  const classic = !style || style === "classic";
  const tracks = portraitTracks[style];
  const imageRatio = classic ? "962 / 941" : tracks ? "2 / 3" : "3 / 4";
  const mobileRatio = classic ? "893 / 1340" : imageRatio;
  const panorama = "/media/margins/" + encodeURIComponent(marginStyle) + ".webp";
  const sceneStyle = `--desktop-ratio:${imageRatio};--mobile-ratio:${mobileRatio};--margin-panorama:url('${panorama}')${tracks ? ";--room-tracks:"+tracks : ""}`;
  const artwork = picture(style,"house","정원, 상담실, 방송 스튜디오, 공동구매 마켓과 픽업 매장이 있는 콘브리오 빌딩");
  return `<div class="brio-house ${classic ? "brio-classic" : ""}" style="${sceneStyle}"><header class="brio-mast">${menuButton()}${wordmark}<div class="brio-head-account"><a href="${signedIn ? "#my" : "#login"}">${signedIn ? "마이페이지" : "로그인"}</a>${signedIn ? "" : '<a href="#login/register">회원가입</a>'}${cartLink}</div></header>
    <section class="brio-lobby"><div class="brio-lobby-layout"><div class="brio-intro"><div class="brio-intro-copy"><h1>${slogan || "함께 담고,<br>동네에서 만나요."}</h1><p>우리 동네가 함께 모이면,<br>좋은 식재료를 더 좋은 가격으로.</p></div></div>
    <div class="brio-scene"><div class="brio-map"><div class="brio-art">${artwork}${residents(occupiedWindows[style])}</div>
    <nav class="brio-levels" aria-label="건물 층별 안내">${floors.map(f => `<a href="${href(f)}" data-room="${f.id}" aria-label="${f.code} ${f.title}"><span class="brio-sign"><em>${f.code}</em><span><strong>${f.short}</strong><small>${f.note}</small></span></span></a>`).join("")}</nav>
    </div></div></div></section></div>`;
}

const articles = {
  roof: [
    ["한 동네가 함께 담는 장바구니","제철 과일 한 상자도, 저녁 식탁에 올릴 채소도 같은 동네의 주문이 모여 한 번의 공구가 됩니다. 상품마다 구성과 단위, 주문 마감 시각을 확인할 수 있어요."],
    ["화면에서 먼저 만나는 먹거리","방송에서는 진행자가 상품 속살과 포장 구성을 보여드립니다. 궁금한 점은 생방송 채팅에서 물어보고, 소개한 상품을 내 픽업점에서 받을 수 있는지 확인하세요."],
    ["마지막은 동네 가게에서","주문이 모이면 매장에서 상품을 검수하고 준비합니다. 픽업 안내가 도착하면 정해진 수령 시간에 방문해 주세요."],
  ],
  partner: [
    ["개설 상담 전 준비할 것","희망 지역과 매장 보유 여부, 냉장·상온 보관 공간, 고객을 맞을 수 있는 시간을 정리해 주세요. 기존 매장과 함께 운영하려면 현재 업종과 영업시간도 알려주세요."],
    ["본사와 점주가 나누는 일","본사는 방송과 공구 구성을 기획하고 회차별 주문을 모읍니다. 점주는 점포에 배정된 상품을 확인하고 고객에게 전용 링크나 QR을 안내합니다."],
    ["입고부터 정산까지","입고한 상품의 수량과 상태를 검수하고 준비 완료를 안내합니다. 수령번호로 상품을 건넨 뒤 점주 화면에서 수령·미수령 건과 정산 근거를 확인하세요."],
  ],
  studio: [
    ["방송을 보기 전","내 가맹점에 편성된 회차와 시작 시간을 확인하세요. 예정된 방송은 상세 화면에서 소개 상품을 먼저 살펴볼 수 있어요."],
    ["방송을 보면서","진행자가 보여주는 구성과 단위를 확인하고 궁금한 점은 채팅에 남겨 주세요. 주문할 때는 픽업 매장, 수령 날짜, 적용 가격을 다시 확인할 수 있어요."],
    ["방송을 놓쳤다면","다시보기가 준비된 회차는 편성 목록에서 열 수 있습니다. 방송이 끝난 상품의 구매 가능 여부와 가격은 상품 상세의 현재 조건을 따릅니다."],
  ],
  market: [
    ["판매일 고르기","달력은 공구가 판매되는 날짜를 보여줘요. 원하는 날짜를 고른 뒤 상품 상세에서 주문 마감과 남은 수량을 확인하세요."],
    ["구성과 가격 확인하기","같은 식재료라도 중량과 포장 단위가 다를 수 있어요. 상품 상세에 표시되는 구성과 계정에 적용된 가격을 확인한 뒤 담아 주세요."],
    ["수령 일정 정하기","상품마다 수령 가능한 날짜가 달라요. 주문할 때 픽업점과 날짜를 확인하고, 준비 알림이 오면 방문해 주세요."],
  ],
  pickup: [
    ["주문할 때","상품 구성과 수량을 고른 뒤 픽업 매장과 수령 날짜를 확인하세요. 매장별 배정 수량에 따라 같은 상품도 가능한 날짜가 달라질 수 있어요."],
    ["방문하기 전","내 주문에서 ‘픽업 준비 완료’ 상태와 매장 운영 시간을 확인하세요. 입고 대기 중인 주문은 매장의 준비 안내를 기다려 주세요."],
    ["매장에 도착하면","직원에게 주문 내역의 수령번호나 QR을 보여주세요. 같은 매장과 날짜에 추가로 주문했다면 수령 묶음 안의 상품을 함께 확인하세요."],
  ],
};
const actions = {
  roof: [["2층 공구 둘러보기","shop"],["내 주변 픽업점","stores"]],
  partner: [["가맹 상담 신청","partner-inquiry"],["가맹 운영 자세히","franchise"],["점주 로그인","login/owner"]],
  studio: [["방송 목록 보기",null],["오늘의 공구 보기","shop"]],
  market: [["공구 일정 보기",null],["지난 공구 보기","shop/past"]],
  pickup: [["내 주문·수령번호","orders"],["픽업점 찾기","stores"],["구매자 홈","home"]],
};
const guideTitle = {
  roof:"동네에서 장을 보는 세 가지 순간",
  partner:"매장 개설부터 픽업 운영까지",
  studio:"첫 방송을 보기 전에",
  market:"공구 주문 가이드",
  pickup:"주문부터 수령까지",
};
const questions = {
  roof:[
    ["콘브리오는 택배 쇼핑몰인가요?","아니요. 콘브리오는 동네 가맹점에서 찾아가는 공동구매예요. 주문할 때 고른 픽업 매장과 날짜에 맞춰 상품이 준비되고, 준비 알림이 오면 매장에서 받아요."],
    ["처음인데 어디서부터 보면 되나요?","2층 오늘의 공구에서 판매 날짜별 상품을 둘러보고, 3층 라이브 스튜디오에서 방송 편성을 확인해 보세요. 받을 매장은 1층 픽업 데스크에서 찾을 수 있어요."],
    ["가맹점 링크가 꼭 필요한가요?","둘러보기는 누구나 할 수 있지만, 상품을 담으려면 가맹점에서 받은 링크나 QR, 초대 코드로 들어와야 해요. 주문은 그 가맹점으로 모여요."],
  ],
  studio:[
    ["라이브는 로그인해야 볼 수 있나요?","네. 콘브리오 회원이면 누구나 볼 수 있어요. 카카오·네이버 간편로그인이나 회원가입, 일반 로그인 뒤에 영상이 재생되고, 로그인 전에는 미리보기만 보여요."],
    ["방송 중에 바로 주문할 수 있나요?","플레이어 아래의 방송 상품에서 바로 담을 수 있어요. 담을 때 픽업 매장과 수령 날짜, 적용 가격을 한 번 더 확인해 주세요."],
    ["방송 알림을 받고 싶어요.","방송 안내 화면에서 회차 알림을 신청하면 방송 시작과 다시보기 공개를 알림함으로 알려드려요."],
  ],
  market:[
    ["주문 마감은 언제인가요?","상품마다 마감 시간이 달라요. 상품 상세의 주문 마감과 남은 수량을 확인하고, 마감 전에 결제를 마쳐 주세요."],
    ["회원 공구가는 어떻게 받나요?","가맹점에서 받은 초대 코드로 가입하거나 마이페이지에서 코드를 등록하면 회원 공구가가 적용돼요."],
    ["지난 공구 상품도 다시 살 수 있나요?","지난 공구에서 판매가 끝난 상품을 확인할 수 있어요. 같은 상품이 다시 열리면 날짜별 공구 달력에 표시돼요."],
  ],
  partner:[
    ["이미 운영 중인 매장도 상담할 수 있나요?","가맹 상담 신청에 현재 업종, 매장 규모, 영업시간을 적어 주세요. 기존 운영과 픽업을 함께 진행할 수 있는지 상담에서 확인합니다."],
    ["점주 화면에서는 무엇을 하나요?","회차별로 배정된 상품과 수량을 확인하고, 입고 검수와 픽업 준비 완료 안내, 수령·미수령 처리와 정산 내역 확인을 한 화면에서 진행해요."],
    ["상담할 때 어떤 정보를 준비하면 되나요?","희망 지역, 매장 보유 여부, 냉장·상온 보관 공간과 고객이 방문할 수 있는 시간을 알려주시면 필요한 운영 조건을 함께 살펴볼 수 있어요."],
  ],
  pickup:[
    ["준비 알림은 어디에서 확인하나요?","알림함과 주문 내역에서 준비 상태를 확인할 수 있습니다. 수령 준비가 완료된 주문은 주문 내역에서 수령번호나 QR을 열 수 있어요."],
    ["같은 날에 여러 번 주문했어요.","같은 매장과 날짜의 주문은 한 수령 묶음으로 준비될 수 있어요. 주문 내역에서 묶음에 포함된 상품과 수령번호를 확인해 주세요."],
    ["수령일에 방문하기 어려우면 어떻게 하나요?","방문 전에 픽업점 운영 시간과 주문 상태를 확인하고, 주문 일정에 관해 픽업점 또는 고객센터에 문의해 주세요."],
  ],
};

export function buildingFloor(id, content="", style="classic") {
  const f=floors.find(item=>item.id===id);
  if(!f)return "";
  const links=actions[id].map(([name,to]) => to
    ? `<a href="#${to}">${name}<span aria-hidden="true">↗</span></a>`
    : `<button type="button" data-brio-jump>${name}<span aria-hidden="true">↓</span></button>`).join("");
  const illustrated = id === "roof" || id === "partner";
  const steps = id === "pickup" || id === "partner";
  const Tag = steps ? "ol" : "div";
  const Item = steps ? "li" : "article";
  const guide = `<section class="brio-floor-guide" aria-labelledby="brio-guide-title">
    <h2 id="brio-guide-title" data-floor-reveal>${guideTitle[id]}</h2>
    <${Tag} class="brio-stories${steps ? " brio-steps" : ""}">${articles[id].map(([name,copy], i) =>
      `<${Item} data-floor-reveal style="--floor-delay:${i * 85}ms"><h3>${name}</h3><p>${copy}</p></${Item}>`).join("")}</${Tag}>
  </section>`;
  const faq = questions[id] ? `<section class="brio-floor-faq" data-floor-reveal><h2>자주 묻는 질문</h2>
    ${questions[id].map(([question, answer]) => `<details><summary>${question}</summary><p>${answer}</p></details>`).join("")}
  </section>` : "";
  return `<div class="shop brio-floor room-${id}"><header class="brio-mast">${menuButton()}${wordmark}<a class="brio-bag" href="#cart">장바구니</a></header>
    <div class="brio-floor-inner">
      <section class="brio-opening">
        <div class="brio-heading"><span>${f.code} · ${f.room}</span><h1>${f.title}</h1><p>${f.lead}</p><div class="brio-actions">${links}</div></div>
        <div class="brio-window">${picture(style,id,f.room+" 내부")}</div>
      </section>
      ${content ? `<div class="brio-floor-content" data-brio-content tabindex="-1">${content}</div>` : ""}
      ${illustrated ? `<div class="brio-floor-editorial"><div class="brio-floor-sidephoto" data-floor-reveal>${picture(style,id === "roof" ? "market" : "pickup",id === "roof" ? "동네 공동구매 마켓" : "동네 매장 픽업 데스크",true)}</div>${guide}</div>` : guide}
      ${faq}
      <nav class="brio-floornav" aria-label="건물 층 둘러보기">${floorLinks(id)}</nav>
    </div></div>`;
}

export function bindFloorMotion(floor) {
  if (!floor) return;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  floor.querySelector("[data-brio-jump]")?.addEventListener("click", () => {
    const target = floor.querySelector("[data-brio-content]");
    target?.focus({preventScroll:true});
    target?.scrollIntoView({behavior:reduced.matches ? "instant" : "smooth"});
  });
  if (reduced.matches || !("IntersectionObserver" in window)) return;
  const observer = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (!isIntersecting) continue;
      target.classList.add("floor-revealed");
      observer.unobserve(target);
    }
  }, {threshold:.1});
  floor.querySelectorAll("[data-floor-reveal]").forEach(element => observer.observe(element));
  return () => observer.disconnect();
}
