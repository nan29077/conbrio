# 콘브리오 브랜드와 미디어

고객몰과 운영 화면은 자체 호스팅한 Pretendard Variable 1.3.9를 사용한다. 배포본과 SIL Open Font License는 `public/fonts`에 있다. 홈의 픽업 소개 사진 `neighborhood-pickup.webp`는 내장 이미지 생성 도구로 제작했다. 제작 지시는 “한국 동네 매장의 나무 카운터에서 세이지색 앞치마를 입은 점주가 크림색 코트의 고객에게 식재료가 담긴 진녹색 가방을 건네는 자연광 편집 사진, 가로 3:2, 문구·로고 없음”이다. 모바일에서는 대표·방송·픽업·상품 사진을 원본 비율로 표시한다.

콘브리오의 슬로건은 **함께 담고, 동네에서 만나요.** 엠블럼 안에 음표와 재생 삼각형을 결합하고 바깥쪽에는 황토빛 C 곡선을 두었다. 영문 워드마크는 **CON BRIO**로 표기한다. 포레스트 그린 `#18422A`와 올리브 `#556A36`, 황토 `#C59343`을 사용한다.

## 웹 자산

| 공개 경로 | 용도 |
| --- | --- |
| `/media/wordmark.webp` | 밝은 화면용 가로 로고. 투명 배경, 음표 엠블럼과 숲색 CON·올리브 BRIO 조합. 1050×320픽셀. |
| `/media/wordmark-light.webp` | 어두운 운영 화면용 가로 로고. 동일한 비율에 크림색 CON·밝은 올리브 BRIO·밝은 황토빛 곡선을 적용했다. |
| `/media/mark.svg` | 공간이 좁을 때 쓰는 음표 단독 심볼. 생성 원본에서 C 곡선과 음표 외곽, 재생 모양의 내부 여백을 추출한 벡터. |
| `/media/favicon.ico` | 같은 심볼의 16·24·32·48·64·128·256픽셀 아이콘 |
| `/media/share.jpg` | 카카오톡 등에서 URL을 공유할 때 사용할 1200×630 JPEG. 생성형 장보기 사진 위에 심볼, 상호, 슬로건을 별도 조판했다. |
| `/media/hero.webp` | 오늘의 대표 상품인 딸기 바구니 |
| `/media/live.webp` | 매장에서 귤을 포장하는 장면. 방송 대기 화면이나 기획전용 사진 |
| `/media/product-1.webp` ~ `product-6.webp` | 딸기, 귤, 모둠버섯, 고구마, 달걀, 토마토 순서의 시연 상품 사진 |
| `/media/avatar-1.webp` ~ `avatar-30.webp` | 224×224 프로필 자산. 캐릭터 선택값은 파일 번호와 연결한다. |
| `/media/sample.mp4` | 생성한 매장 포장·딸기 장면으로 만든 무음 시연 영상. 9초, 960×540, 20fps, VP9. 화면에 시연임을 표시한다. |

프로필은 차례로 토끼·곰·고양이·개·여우·병아리, 딸기·귤·토마토·블루베리·복숭아·배, 당근·브로콜리·버섯·양배추·옥수수·호박, 바구니·물뿌리개·빵·찻잔·우유팩·에코백, 너구리·오리·개구리·펭귄·생쥐·양이다.

상호·슬로건을 변경하면 사이트 설정과 함께 글자가 들어간 `share.jpg`·`sample.mp4`도 갱신한다. 공유 카드에는 생성한 가로 로고를 배치하고 큰 제목은 Noto Serif KR, 작은 글자는 Noto Sans KR로 조판했다. 외부 메신저에서 카드가 보이려면 공개 주소의 HTML에 절대 주소 `og:image`를 넣고 로그인 없이 JPEG에 접근할 수 있어야 한다. 로컬 주소는 본인 PC에서만 확인할 수 있다.

## 생성형 원본 프롬프트

Codex 내장 ImageGen으로 영문 로고와 아래 다섯 미디어 원본을 만들었다. 로고 원본의 투명 여백은 잘라냈고, 상품과 프로필 원본은 격자별로 분리하고 WebP로 압축했다. 가격, 날짜와 구매 버튼은 웹 화면에서 관리한다.

### 오늘의 대표 사진

> Luxury Korean farmers market magazine landscape photograph. Rustic pale sage tabletop in warm sunlight, shallow wicker basket piled with immaculate bright red Korean strawberries, rumpled ivory linen, a few berries scattered and strawberry leaves, softly lit natural shadows, tightly styled appetizing still life, warm editorial film look, eye-level oblique closeup. Centered basket, horizontal composition. No text, lettering, badges or graphics.

### 상품 사진

> Photorealistic premium Korean grocery catalogue contact sheet precisely 3 columns and 2 rows with six distinct edge to edge rectangular photos, equally sized, no gutters, each centered subject. Top row left red Korean strawberries in a pulp punnet on pink, middle Jeju tangerines with leaves on sand, right mixed mushrooms on warm grey. Bottom row left sweet potatoes on linen, middle brown eggs in cardboard tray on sage, right ripe vine tomatoes on pale pink. Consistent natural side light, realistic editorial photography. Landscape 3:2 canvas, exact grid, no text anywhere.

### 공유 카드 배경

> Wide editorial photograph for a warm Korean neighborhood group-buy grocery brand social sharing card, soft ivory plaster wall and table, LEFT HALF empty calm cream wall for overlay type, RIGHT half small open forest green canvas grocery tote holding leeks carrots citrus fruit, morning sun and organic shadows, chic lifestyle magazine analogue photography, restricted olive ivory terracotta palette, no text or logos, landscape.

### 방송·기획전 사진

> Landscape editorial food photograph, overhead artisan's hands in beige apron placing fresh tangerines into a small kraft produce box on a dark green worktop, candid Korean neighborhood farm shop, warm window light, natural magazine photography, no letters or graphics.

### 프로필

> A perfectly aligned uniform sprite sheet of THIRTY different cute Korean grocery club mascot portraits. EXACT six columns, five rows; equally sized cells with each character centered in its cell, no gaps or lines, full bleed pastel ivory backgrounds. Broad flat gouache with forest green ink outlines, tiny dot eyes, round cheeks. Row 1 rabbit, bear, cat, dog, fox, chick. Row 2 strawberry, orange, tomato, blueberry, peach, pear. Row 3 carrot, broccoli, mushroom, cabbage, corn, pumpkin. Row 4 basket, watering can, loaf, teacup, milk carton, tote bag. Row 5 raccoon, duck, frog, penguin, mouse, lamb. Every character distinct full face easily legible when small. No text, borders or numbers. Landscape canvas 6:5.

## 가맹점과 구매자 첫 화면

PC 가맹점 사진은 동네 가게 문을 여는 점주(`partner-desktop.webp`), 구매자 사진은 과일을 고르는 고객(`buyer-desktop.webp`)이다. 모바일에서는 픽업 상품을 준비하는 점주(`partner-mobile.webp`)와 부엌에서 장바구니를 푸는 손(`buyer-mobile.webp`)으로 장면을 바꾼다. 네 장 모두 따로 생성한 사진이다. 작은 화면에서는 원본 비율로 전체 장면을 보여준다.

가맹 안내의 본사 방송에는 카메라 앞에서 딸기 단면을 보여주는 진행자(`hq-studio.webp`), 발주·입고에는 상품을 나누어 포장하는 장면(`order-packing.webp`)을 생성해 사용했다. 실제 인물이나 가맹점의 기록 사진으로 소개하지 않는다.
