import { menuButton } from "./portal.js";

const floors = [
  { id: "roof", code: "RF", title: "콘브리오 소개", short: "콘브리오 소개", room: "옥상 정원", note: "함께 장보는 이야기", lead: "좋은 먹거리를 발견하는 순간부터 동네 매장에서 장바구니를 건네받는 순간까지." },
  { id: "partner", code: "4F", title: "가맹 안내·상담", short: "가맹 상담", room: "파트너 라운지", note: "개설과 매장 운영", lead: "본사의 방송과 공동구매를 우리 동네 픽업 매장에서 어떻게 이어가는지 살펴보세요." },
  { id: "studio", code: "3F", title: "라이브 방송", short: "라이브 방송", room: "라이브 스튜디오", note: "방송과 편성 안내", lead: "카메라 앞에서 보여드리는 크기와 구성, 진행자가 직접 들려주는 오늘의 먹거리 이야기." },
  { id: "market", code: "2F", title: "오늘의 공구", short: "오늘의 공구", room: "공동구매 마켓", note: "날짜별 공동구매", lead: "우리 동네에서 함께 주문하는 먹거리를 판매 날짜와 카테고리별로 만나보세요." },
  { id: "pickup", code: "1F", title: "주문·픽업 안내", short: "주문·픽업", room: "동네 픽업 데스크", note: "주문 확인과 수령", lead: "주문한 상품의 준비 상태부터 찾아갈 매장과 수령번호까지, 방문 전 이곳에서 확인하세요." },
];
const href = (f) => f.id === "market" ? "#shop" : "#floor/" + f.id;
const picture = (style, name, alt) => {
  const path = "/media/building/" + (style && style !== "classic" ? encodeURIComponent(style) + "/" : "");
  return `<picture><source media="(max-width:830px)" srcset="${path}${name}-mobile.webp"><img src="${path}${name}.webp" alt="${alt}" fetchpriority="high"></picture>`;
}
function floorLinks(active = "") {
  return floors.map(f => `<a href="${href(f)}" ${f.id === active ? 'aria-current="page"' : ""}>${f.code} · ${f.short}</a>`).join("");
}
export function buildingNav() {
  return floors.map(f=>`<a href="${href(f)}"><strong>${f.code === "RF" ? "ROOFTOP" : f.code}</strong><span>${f.title} · ${f.note}</span></a>`).join("");
}
export function floorContext(id,style) {
  const floor=floors.find(f=>f.id===id);
  return `<a class="brio-context" href="${href(floor)}">${picture(style,id,"")}<span>${floor.code} · ${floor.room}</span>층으로 가기 ↗</a>`;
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
  pickup: [
    ["주문할 때","상품 구성과 수량을 고른 뒤 픽업 매장과 수령 날짜를 확인하세요. 매장별 배정 수량에 따라 같은 상품도 가능한 날짜가 달라질 수 있어요."],
    ["방문하기 전","내 주문에서 ‘픽업 준비 완료’ 상태와 매장 운영 시간을 확인하세요. 입고 대기 중인 주문은 매장의 준비 안내를 기다려 주세요."],
    ["매장에 도착하면","직원에게 주문 내역의 수령번호나 QR을 보여주세요. 같은 매장과 날짜에 추가로 주문했다면 수령 묶음 안의 상품을 함께 확인하세요."],
  ],
};
const actions = {
  roof: [["2층 공구 둘러보기","shop"],["내 주변 픽업점","stores"]],
  partner: [["가맹 상담 신청","partner-inquiry"],["가맹 운영 자세히","franchise"],["점주 로그인","login/owner"]],
  studio: [],
  pickup: [["내 주문·수령번호","orders"],["픽업점 찾기","stores"],["구매자 홈","home"]],
};
export function buildingFloor(id, content="", style="classic") {
  const f=floors.find(item=>item.id===id);
  if(!f)return "";
  const links=actions[id] || [];
  return `<div class="shop brio-floor room-${id}"><header class="brio-mast">${menuButton()}${wordmark}<a class="brio-bag" href="#cart">장바구니</a></header>
  <div class="brio-floor-inner"><section class="brio-opening"><div class="brio-heading"><span>${f.code} &nbsp; / &nbsp; ${f.room}</span><h1>${f.title}</h1><p>${f.lead}</p></div><div class="brio-window">${picture(style,id,f.room+" 내부")}</div></section>
  ${links.length?`<div class="brio-actions">${links.map(([name,to])=>`<a href="#${to}">${name} <span aria-hidden="true">↗</span></a>`).join("")}</div>`:""}
  ${content}
  ${articles[id]?`<section class="brio-stories" aria-label="${f.title} 이용 안내">${articles[id].map(([name,copy])=>`<article><h2>${name}</h2><p>${copy}</p></article>`).join("")}</section>`:""}
  <nav class="brio-floornav" aria-label="다른 층으로 이동">${floorLinks(id)}</nav></div></div>`;
}
