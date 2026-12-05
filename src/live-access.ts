// 시연 환경의 간편로그인: 카카오·네이버 앱 연결 키가 없을 때 같은 흐름을 흉내 낸다.
// 실제 키가 설정되면 /auth/<provider>/start 로 진짜 로그인을 쓰고, 이 경로는 시연 환경에서만 열린다.
import { addUser, demo, one, run } from "./db.ts";
import { ensure } from "./model.ts";
import { getUser, issueSession } from "./actions.ts";
import { demoSocialContact } from "./onboard.ts";

export function demoSocialLogin(b: { provider?: unknown }, oldToken: string, visitorStore: string) {
  ensure(demo, "간편로그인 연결 설정이 필요합니다.", 503);
  const provider = b.provider === "naver" ? "naver" : b.provider === "kakao" ? "kakao" : "";
  ensure(provider, "카카오 또는 네이버를 선택해 주세요.");
  const current = getUser(oldToken);
  let uid: string;
  if (current?.role === "customer") {
    // 이미 로그인한 회원은 그 계정에 간편로그인을 연결한다.
    uid = String(current.id);
  } else {
    const store = one("SELECT id FROM stores WHERE id=?", visitorStore)?.id || "";
    uid = addUser(provider === "kakao" ? "카카오 이웃" : "네이버 이웃", "customer", String(store), false, provider);
    run("UPDATE users SET needsPickup=1 WHERE id=?", uid);
  }
  demoSocialContact(uid, provider);
  run("INSERT OR IGNORE INTO socialIdentities VALUES(?,?,?)", provider, "demo:" + uid, uid);
  run(
    "UPDATE users SET socialPhoto=? WHERE id=? AND socialPhoto=''",
    "/media/avatar-" + (provider === "kakao" ? 12 : 24) + ".webp",
    uid,
  );
  return issueSession(uid, oldToken);
}
