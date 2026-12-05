// 간편로그인 회원의 첫 진입: 서비스 이용 동의 → 프로필 설정(닉네임·연락처·배송지·추천인).
// 배송지와 연락처는 카카오·네이버가 알려 준 값을 기본값으로 채우고, 회원이 고쳐서 저장한다.
import { db, demo, insert, now, one, rows, run, type Row } from "./db.ts";
import { ensure } from "./model.ts";

for (const [field, definition] of [
  ["termsAt", "TEXT NOT NULL DEFAULT ''"],
  ["socialAddress", "TEXT NOT NULL DEFAULT ''"],
  ["recommender", "TEXT NOT NULL DEFAULT ''"],
  ["profileLater", "INTEGER NOT NULL DEFAULT 0"],
]) {
  if (!rows("PRAGMA table_info(users)").some((c) => c.name === field))
    db.exec("ALTER TABLE users ADD COLUMN " + field + " " + definition);
}

const social = (user: Row) => !!one("SELECT 1 FROM socialIdentities WHERE userId=?", user.id);
const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
export const cleanPhone = (v: unknown) => {
  let p = text(v, 24).replace(/[^\d+]/g, "");
  if (p.startsWith("+82")) p = "0" + p.slice(3);
  return /^01[016789]\d{7,8}$/.test(p) ? p : "";
};

/** 화면에 내려 줄 첫 진입 상태. 간편로그인 구매 회원만 해당한다. */
export function onboardView(user: Row) {
  const provider = one("SELECT provider FROM socialIdentities WHERE userId=? ORDER BY provider LIMIT 1", user.id)?.provider || "";
  const isSocial = user.role === "customer" && !!provider;
  return {
    provider,
    needsConsent: isSocial && !user.termsAt,
    needsProfile: isSocial && !user.address && !user.profileLater,
    socialAddress: user.socialAddress || "",
    recommender: user.recommender || "",
  };
}

/** 카카오·네이버가 준 연락처·배송지를 기본값으로 저장한다(회원이 이미 입력한 값은 덮어쓰지 않는다). */
export function rememberSocialContact(uid: string, contact: { phone?: unknown; address?: unknown }) {
  const phone = cleanPhone(contact.phone);
  const address = text(contact.address, 180);
  if (phone) run("UPDATE users SET phone=? WHERE id=? AND (phone='' OR phone LIKE '%*%')", phone, uid);
  if (address) run("UPDATE users SET socialAddress=? WHERE id=?", address, uid);
}

/** 시연 환경: 실제 카카오·네이버 대신 시연 연락처·배송지를 넣는다. */
export function demoSocialContact(uid: string, provider: string) {
  if (!demo) return;
  rememberSocialContact(uid, {
    phone: provider === "kakao" ? "010-5550-1234" : "010-5550-5678",
    address: provider === "kakao" ? "대전 유성구 대학로 99 (시연용 카카오 배송지)" : "대전 서구 둔산로 100 (시연용 네이버 주소)",
  });
}

export function onboardAction(user: Row | undefined, b: Row) {
  ensure(user?.role === "customer", "구매 회원 로그인이 필요합니다.", 401);
  if (b.action === "buyerConsent") {
    ensure(b.terms === true && b.privacy === true, "필수 약관에 동의해 주세요.");
    const marketing = b.marketing === true;
    run("UPDATE users SET termsAt=?,marketing=? WHERE id=?", now(), +marketing, user.id);
    for (const channel of ["terms", "privacy", "marketing"])
      insert("consentHistory", { userId: user.id, channel, enabled: channel === "marketing" ? +marketing : 1, created: now() });
    return {};
  }
  if (b.action === "buyerLater") {
    run("UPDATE users SET profileLater=1 WHERE id=?", user.id);
    return {};
  }
  // buyerSetup: 프로필 설정 저장
  const name = text(b.name, 35);
  ensure(name.length >= 2, "닉네임을 2자 이상 입력해 주세요.");
  const rawPhone = text(b.phone, 24);
  const phone = cleanPhone(rawPhone);
  ensure(!rawPhone || phone, "휴대전화 번호를 확인해 주세요.");
  const address = text(b.address, 180);
  ensure(address.length >= 5, "배송지 주소를 입력해 주세요.");
  const detail = text(b.addressDetail, 80);
  const recommender = text(b.recommender, 35);
  run(
    "UPDATE users SET name=?,address=?,recommender=?" + (phone ? ",phone=?" : "") + " WHERE id=?",
    ...[name, detail ? address + " " + detail : address, recommender, ...(phone ? [phone] : []), user.id],
  );
  return {};
}
