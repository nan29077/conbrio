// 라이브 영상 잠금 화면: 카카오·네이버 간편로그인을 한 회원만 영상을 본다.
// 서버는 자격이 없으면 재생 주소를 보내지 않는다(b.watch === false). 이 화면은 로그인으로 안내만 한다.
// attr: 라이브 화면에서는 "data-shop", 미니 플레이어(#app 밖)에서는 "data-ld".
export function watchGate(b, { esc, imageUrl, user }, attr = "data-shop") {
  const poster = imageUrl(b.image, "/media/live.webp");
  const signedIn = !!user;
  return `<div class="watch-gate"><img src="${poster}" alt="${esc(b.title)} 방송 화면" loading="lazy"><div class="watch-gate-box">
    <strong>간편로그인 후 라이브를 볼 수 있어요</strong>
    <p>${signedIn ? "콘브리오 라이브는 카카오·네이버 간편로그인 회원만 시청할 수 있어요. 아이디로 로그인했다면 간편로그인으로 계속해 주세요." : "콘브리오 라이브는 카카오·네이버 간편로그인 회원만 시청할 수 있어요."}</p>
    <div class="watch-gate-actions"><button type="button" class="social-login kakao" ${attr}="social-login" data-provider="kakao"><b aria-hidden="true">●</b> 카카오로 계속하기</button><button type="button" class="social-login naver" ${attr}="social-login" data-provider="naver"><b aria-hidden="true">N</b> 네이버로 계속하기</button></div>
  </div></div>`;
}
