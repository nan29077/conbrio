// 메인화면(건물) 라이브 플레이어에 띄울 본사 방송 한 편.
// 가맹점 링크 없이 들어온 방문자에게도 방송 제목·사진·상태는 보여 주고,
// 영상 주소는 로그인 회원에게만 보낸다(watchView). 상품 구매는 가맹점에 들어온 회원만 가능하다.
import { watchView } from "./access.ts";
import type { Row } from "./db.ts";

export function showcase(shows: Row[], user: Row | undefined) {
  const list = shows.filter((b) => b.state !== "rehearsal");
  const latest = (state: string, dir = -1) =>
    list.filter((b) => b.state === state).sort((a, b) => dir * (Date.parse(a.start) - Date.parse(b.start)))[0];
  const b = latest("live") || latest("paused") || latest("vod") || latest("scheduled", 1);
  return b ? watchView(b, !!user) : null;
}
