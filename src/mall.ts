import { existsSync } from "node:fs";
import { day, one, rows, run, type Row } from "./db.ts";
import { ensure, integer, scoped, str } from "./model.ts";
import { appFonts, defaultFont, findFont } from "./fonts.ts";

const buildingStyles = [
  { id: "classic", name: "햇살 마켓", detail: "아이보리 석재와 초록 차양" },
  { id: "garden", name: "온실 정원", detail: "덩굴 식물과 세이지색 철제 창" },
  { id: "brick", name: "벽돌 골목", detail: "붉은 벽돌과 황동 조명" },
  { id: "timber", name: "나무 마루", detail: "한옥 처마와 따뜻한 목재" },
  { id: "evening", name: "저녁 상점", detail: "짙은 녹색 타일과 저녁 불빛" },
  { id: "limestone", name: "햇살 석조 마켓", detail: "아이보리 석재와 올리브색 창틀", type: "실사풍" },
  { id: "terracotta", name: "붉은 벽돌 상회", detail: "테라코타 벽돌과 황동 조명", type: "실사풍" },
  { id: "glasshouse", name: "유리 온실 마켓", detail: "통유리와 밝은 오크 진열대", type: "실사풍" },
  { id: "storybook", name: "동화 속 장보기", detail: "꽃 화분과 손그림 이웃들", type: "동화풍" },
  { id: "clay", name: "클레이 마을", detail: "민트색 가게와 말랑한 점토 캐릭터", type: "클레이풍" },
  { id: "seongsu", name: "성수 벽돌 마켓", detail: "오후 햇살이 드는 적벽돌 상회와 옥상 테라스", type: "실사 · 층별 인물 움직임" },
  { id: "hannam", name: "한남 스톤 아틀리에", detail: "곡선 석재와 통창 너머로 보이는 상담실과 마켓", type: "실사 · 층별 인물 움직임" },
  { id: "yeonnam", name: "연남 나이트 마켓", detail: "푸른 저녁의 청록 타일과 따뜻하게 불을 밝힌 매장", type: "실사 · 층별 인물 움직임" },
];
const marginStyles = [
  { id: "market", name: "아침 청과점", type: "실사" },
  { id: "grocery", name: "가족과 동네 마트", type: "실사" },
  { id: "night", name: "등불 아래 저녁 장터", type: "야간 실사" },
  { id: "anime", name: "벚꽃 골목 식료품점", type: "애니메이션" },
  { id: "clay", name: "말랑한 과일 수레", type: "클레이" },
  { id: "paper", name: "종이로 접은 과수원", type: "페이퍼 아트" },
  { id: "watercolor", name: "제주 감귤밭", type: "수채화" },
  { id: "pixel", name: "골목 빵집", type: "픽셀 아트" },
  { id: "risograph", name: "배와 장바구니", type: "리소그래프" },
  { id: "felt", name: "포근한 채소 가게", type: "펠트 미니어처" },
];
const copyFields: Record<string, Record<string,number>> = {
  entrance: { slogan:90 },
  franchise: { franchiseHeadline:95, franchiseIntro:270 },
  buyer: { buyerHeadline:90, buyerIntro:200 },
};
function gallery(kind: "flyer") {
  return Array.from({length:10},(_,i)=>`/media/${kind}-${i+1}.webp`)
    .filter(path=>existsSync(new URL("../public"+path,import.meta.url)));
}
export function siteAppearance() {
  const saved = JSON.parse(one("SELECT config FROM siteAppearance WHERE id=1")?.config || "{}");
  const result: Record<string,string> = {
    buildingStyle: buildingStyles.find(style => style.id === saved.buildingStyle)?.id || "classic",
    marginStyle: marginStyles.find(style => style.id === saved.marginStyle)?.id || "market",
    font: (findFont(saved.font) || defaultFont).id,
  };
  for (const panel of Object.values(copyFields)) {
    for (const key of Object.keys(panel)) result[key] = typeof saved[key] === "string" ? saved[key] : "";
  }
  return result;
}

export function publicMall(storeId: unknown) {
  if (typeof storeId !== "string" || !storeId) return null;
  return (
    one("SELECT * FROM malls WHERE storeId=? AND enabled=1", storeId) || null
  );
}

export function ownerMallPreview(
  user: Row | undefined,
  storeId: string | undefined,
) {
  if (!storeId || user?.role !== "owner" || user.storeId !== storeId)
    return null;
  const store = one("SELECT name FROM stores WHERE id=?", storeId);
  if (!store) return null;
  return (
    one("SELECT * FROM malls WHERE storeId=?", storeId) || {
      storeId,
      title: store.name + " 콘브리오몰",
      description: "우리 동네에서 만나는 오늘의 공동구매",
      banner: "/media/hero.webp",
      theme: "market",
      enabled: 0,
    }
  );
}

export function mallAccess(storeId: string, rawCode: unknown) {
  if (typeof rawCode !== "string") return false;
  const code = rawCode.trim().toUpperCase();
  if (!/^[A-Z0-9-]{3,32}$/.test(code)) return false;
  return !!(
    one(
      "SELECT 1 FROM coupons WHERE code=? AND enabled=1 AND kind IN ('invite','discount') AND (storeId='' OR storeId IS NULL OR storeId=?) AND (expires='' OR expires IS NULL OR expires>=?)",
      code,
      storeId,
      day(),
    ) ||
    one(
      "SELECT 1 FROM users WHERE referral=? AND disabled=0 AND favoriteStore=?",
      code,
      storeId,
    )
  );
}

export function shareRate(storeId: string) {
  return (
    one("SELECT rate FROM storeShares WHERE storeId=?", storeId)?.rate ??
    one("SELECT shareRate FROM settings WHERE id=1")?.shareRate ??
    0
  );
}

export function mallOperations(user: Row) {
  const admin = user.role === "admin";
  return {
    malls: admin
      ? rows("SELECT * FROM malls")
      : rows("SELECT * FROM malls WHERE storeId=?", user.storeId),
    banners: gallery("flyer"),
    shareRates: admin ? rows("SELECT * FROM storeShares") : [],
    buildingStyles: admin ? buildingStyles : [],
    marginStyles: admin ? marginStyles : [],
    fonts: admin ? appFonts : [],
  };
}

export function saveMall(user: Row, input: Row) {
  const sid = str(input.storeId);
  scoped(user, sid);
  ensure(
    one("SELECT id FROM stores WHERE id=?", sid),
    "점포를 확인해 주세요.",
    404,
  );
  const banner = input.banner || "/media/hero.webp";
  ensure(
    ["/media/hero.webp", ...gallery("flyer")].includes(banner),
    "배너 이미지를 선택해 주세요.",
  );
  ensure(
    ["market", "sunny", "berry"].includes(input.theme),
    "전단 테마를 확인해 주세요.",
  );
  run(
    "INSERT INTO malls(storeId,title,description,banner,theme,enabled) VALUES(?,?,?,?,?,?) ON CONFLICT(storeId) DO UPDATE SET title=excluded.title,description=excluded.description,banner=excluded.banner,theme=excluded.theme,enabled=excluded.enabled",
    sid,
    str(input.title, 60),
    str(input.description, 240),
    banner,
    input.theme,
    +(input.enabled === true),
  );
  return {};
}

export function saveAppearance(input: Row) {
  const scope = input.scope || "entrance";
  const config = siteAppearance();
  if (scope === "building") {
    const selected = buildingStyles.find(style => style.id === input.buildingStyle);
    ensure(selected, "등록된 건물 스타일을 선택해 주세요.");
    config.buildingStyle = selected.id;
  } else if (scope === "margins") {
    const selected = marginStyles.find(style => style.id === input.marginStyle);
    ensure(selected, "등록된 여백 이미지를 선택해 주세요.");
    config.marginStyle = selected.id;
  } else if (scope === "font") {
    const font = findFont(input.font);
    ensure(font, "등록된 글꼴을 선택해 주세요.");
    config.font = font.id;
  } else {
    ensure(typeof scope === "string" && Object.hasOwn(copyFields,scope), "사이트 영역을 확인해 주세요.");
    const fields = Object.entries(copyFields[scope]).filter(([key]) => Object.hasOwn(input,key));
    ensure(fields.length, "저장할 문구를 입력해 주세요.");
    for (const [key,max] of fields) config[key] = input[key] ? str(input[key],max) : "";
  }
  run(
    "INSERT INTO siteAppearance(id,config) VALUES(1,?) ON CONFLICT(id) DO UPDATE SET config=excluded.config",
    JSON.stringify(config),
  );
  return {};
}

export function saveShare(input: Row) {
  if (!input.storeId) {
    run(
      "UPDATE settings SET shareRate=? WHERE id=1",
      integer(input.rate, 0, 10000),
    );
    return {};
  }
  const sid = str(input.storeId);
  ensure(
    one("SELECT id FROM stores WHERE id=?", sid),
    "점포를 확인해 주세요.",
    404,
  );
  if (input.rate === null) run("DELETE FROM storeShares WHERE storeId=?", sid);
  else
    run(
      "INSERT INTO storeShares(storeId,rate) VALUES(?,?) ON CONFLICT(storeId) DO UPDATE SET rate=excluded.rate",
      sid,
      integer(input.rate, 0, 10000),
    );
  return {};
}
