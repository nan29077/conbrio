# 콘브리오 브랜드와 미디어

## 현재 빌딩 대문과 층별 디자인

현재 대문은 `public/building.js`와 `public/building.css`에서 구성한다. 최고관리자 사이트 관리에서 빌딩 디자인 13종을 고른다. 전경과 실내 이미지, 표면색, 본문·버튼·메뉴 색은 저장된 `buildingStyle`을 따른다. PC와 모바일 전경은 각각 화면 안에 맞춰 고정 표시된다. 앞서 제작한 역할 선택 대문과 개별 배경 사진 목록은 제작 이력이다.

햇살 석조 마켓, 붉은 벽돌 상회, 유리 온실 마켓, 동화 속 장보기, 클레이 마을을 ImageGen으로 만들었다. 옥상 정원, 가맹 상담, 라이브 진행, 식재료 구입, 주문 포장이 보이는 건물 단면을 만들고 건물 안의 인물 크기를 줄였다. 적용된 WebP는 `public/media/building`에, 초기 디자인 시안은 [시안 모음](building-concepts/index.html)에 있다.

실사 건물 세 종의 ImageGen 제작 지시는 거리에서 정면으로 촬영한 4층 상가와 열린 옥상, 상담실·방송 주방·청과 매장·픽업 매장이 보이는 통창이다. 성수는 오후의 적벽돌, 한남은 흐린 아침의 곡면 석재, 연남은 해 질 녘의 청록 타일로 구분했다. 각 전경에서 층별 사진을 추출했다. 인물은 투명 배경의 시장 종사자와 오른쪽으로 걷는 여덟 자세를 별도로 만들어 창 안에서 재생한다.

빌딩 자산은 `public/media/building`에 있다. 기본안은 승인된 PC 전경을 추출하고 모바일 시안을 참고해 수채화 건물을 별도로 제작했다. 추가 네 스타일은 ImageGen으로 같은 건물의 입체 모형과 수채화 정면도를 한 쌍씩 생성했다. 공통 제작 지시는 옥상 정원, 4층 상담실, 3층 방송 주방, 2층 과일 마켓, 1층 픽업 카운터를 같은 순서로 배치하고 층 경계를 수평으로 맞추는 것이다. 스타일별 소재는 세이지 철제 온실, 붉은 벽돌, 한옥 목재, 저녁 조명의 녹색 타일을 사용했다. 각 전경에서 층별 실내를 추출해 WebP로 제공한다.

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

## 대문·점포 전단 이미지

Codex 기본 ImageGen 도구로 대문 10장과 점포 전단 배너 10장을 각각 생성했다. `public/media`에 WebP로 저장한다. 대문 사진은 선명한 한 장으로 각 영역을 채우고 문구는 사진 위에 직접 배치한다. 기본 대문에서는 모바일용 정방형 사진과 PC용 세로 사진을 사용하며, 와이드 화면은 가로 구도의 사진을 표시한다. 운영 화면에서 설정을 저장하기 전에는 기본 이미지가 표시된다.

공통 프롬프트는 “Original photorealistic Korean neighborhood grocery editorial photography for Con Brio website. Scene: [아래 장면]. Premium rich natural light, forest green and cream, authentic materials, fresh produce, no text, no lettering, no watermarks, no logos.”이다. 대문에는 “Portrait 4:5, composed for whole-image display, all important subjects comfortably inside center 70%, warm honest everyday life.”를, 배너에는 “Wide 3:2 supermarket weekly flyer photographic banner, main subject grouped centrally and slightly right, visually calm useful space on the left.”를 붙였다.

- `entrance-1.webp` · Korean neighborhood grocer standing by a dark green shop door with baskets of citrus
- `entrance-2.webp` · small produce shop owner setting up a timber pickup shelf with paper packages
- `entrance-3.webp` · Korean shopkeeper with apron outside a neighborhood store in morning rain
- `entrance-4.webp` · Korean independent grocer checking fresh produce in a sunlit shop
- `entrance-5.webp` · neighborhood market owner handing a paper produce bag across a counter
- `entrance-6.webp` · Korean shopper choosing tangerines near a sunlit open market display
- `entrance-7.webp` · young Korean couple unpacking a fresh grocery basket in a warm home kitchen
- `entrance-8.webp` · hands holding Korean strawberries over a market basket
- `entrance-9.webp` · Korean customer carrying a canvas grocery tote along a residential lane
- `entrance-10.webp` · Korean family washing colorful seasonal produce around a kitchen island
- `flyer-1.webp` · Korean strawberries and cream linen on a cream kitchen counter
- `flyer-2.webp` · fresh Jeju mandarins with leaves and green reusable shopping bag
- `flyer-3.webp` · bundles of Korean leafy greens and spring onions on a wood counter
- `flyer-4.webp` · Korean pears and apples in a low woven basket
- `flyer-5.webp` · fresh artisan bread and a linen-wrapped breakfast basket
- `flyer-6.webp` · Korean family meal ingredients with tofu and scallions arranged on pale wood
- `flyer-7.webp` · fresh local vegetables in open pickup crates
- `flyer-8.webp` · seasonal fruits neatly laid out on a forest green grocery counter
- `flyer-9.webp` · colorful tomatoes and leafy herbs in a market basket
- `flyer-10.webp` · Korean neighborhood grocer handing a fresh produce parcel to a customer

### 반응형 기본 대문과 가맹 안내 마지막 장

Codex 기본 ImageGen 도구에서 아래 프롬프트를 각각 사용했다. 원본은 별도로 보관하고 프로젝트에는 `public/media`의 WebP를 적용한다.

- `partner-gateway-wide.webp` · Editorial photorealistic photography, portrait 4:5, image for Con Brio Korean grocery role-selection landing. owner with sage apron carrying a low basket of citrus just outside an inviting independent Korean grocery, lush shop façade in background. Camera pulled back, the entire key action contained in the central 57 percent of width and height; let the sides and corners contain only continuous ambient scene texture and darker evergreen or warm wood elements, and frame ample soft dark copy space in the bottom 28%. Warm natural daylight, forest green and oat tones, quietly lively, cohesive contemporary Korean market. Edge to edge full photograph, no mat, no frames, no logos, no text.
- `buyer-gateway-wide.webp` · Editorial photorealistic photography, portrait 4:5, image for Con Brio Korean grocery role-selection landing. Korean woman selecting fresh seasonal citrus at a small Korean grocery counter, canvas tote, warm market background. Camera pulled back, the entire key action contained in the central 57 percent of width and height; let the sides and corners contain only continuous ambient scene texture and darker evergreen or warm wood elements, and frame ample soft dark copy space in the bottom 28%. Warm natural daylight, forest green and oat tones, quietly lively, cohesive contemporary Korean market. Edge to edge full photograph, no mat, no frames, no logos, no text.
- `partner-gateway-mobile.webp` · Editorial photorealistic photography, square 1:1, image for Con Brio Korean grocery role-selection landing. Korean shopkeeper neatly preparing produce boxes at a neighborhood pickup store, hands and face clearly visible. Camera pulled back, the entire key action contained in the central 57 percent of width and height; let the sides and corners contain only continuous ambient scene texture and darker evergreen or warm wood elements, and frame ample soft dark copy space in the bottom 28%. Warm natural daylight, forest green and oat tones, quietly lively, cohesive contemporary Korean market. Edge to edge full photograph, no mat, no frames, no logos, no text.
- `buyer-gateway-mobile.webp` · Editorial photorealistic photography, square 1:1, image for Con Brio Korean grocery role-selection landing. Korean shopper's two hands unpacking a whole basket of citrus and strawberries in a warm kitchen; orange bag and full produce basket centered. Camera pulled back, the entire key action contained in the central 57 percent of width and height; let the sides and corners contain only continuous ambient scene texture and darker evergreen or warm wood elements, and frame ample soft dark copy space in the bottom 28%. Warm natural daylight, forest green and oat tones, quietly lively, cohesive contemporary Korean market. Edge to edge full photograph, no mat, no frames, no logos, no text.
- `franchise-join.webp` · Con Brio editorial photograph for the right-hand image of a franchise information website. Wide landscape 3:2 frame. An independent Korean neighborhood grocery owner in a forest-green apron holds the door open beside neat crates of produce. Show the whole entrance and visible clean brick or stone foreground down to the bottom edge, captured in reasonably deep, natural focus front to back, crisp natural detail on the floor, shoes and produce crates, no bokeh, no foreground blur, no overlays, no dark fade, no text or logos, authentic late afternoon Korean neighborhood light.

### 사이트 관리의 가맹·구매자 이미지

기본 ImageGen 도구에서 다음 장면을 개별 생성하고 WebP로 저장했다. 최고관리자는 가맹 안내와 구매자 홈 설정에서 각각 해당 목록을 선택한다.

공통 프롬프트는 “Photorealistic editorial photography for the Korean Con Brio grocery site, wide landscape 3:2 composition for a [franchise guide chapter / customer storefront photo]. [아래 장면]. Important main subject in the central area with useful peripheral breathing room, deep natural focus with the whole main scene sharp, natural warm light, shades of forest green, oat linen and wood, rich but realistic Korean everyday details. Edge-to-edge image, no logos, letters, watermarks, gradients or overlays.”이다.

- `franchise-site-1.webp` · Korean produce shop owner posing beside wooden fruit crates and green signage without letters
- `franchise-site-2.webp` · two Korean shop staff checking a list beside organized paper pickup parcels in a bright store
- `franchise-site-3.webp` · Korean presenter holding freshly cut Korean strawberry with a camera and lit studio table visible
- `franchise-site-4.webp` · Korean shop manager checking boxes of greens delivered to a storefront
- `franchise-site-5.webp` · organizing fresh citrus in numbered-looking parcels without any written numbers at a pickup store
- `franchise-site-6.webp` · a welcoming Korean grocery exterior with stone pavement and ample open doorway space
- `franchise-site-7.webp` · Korean pickup desk with friendly shopkeeper handing a warm paper grocery parcel to a shopper
- `franchise-site-8.webp` · inventory inspection of fresh strawberries and pears on a clean pickup counter
- `franchise-site-9.webp` · two Korean small shop owners discussing a shop opening at a light wood table
- `franchise-site-10.webp` · small grocery community shop in Korea at late afternoon, shopkeeper holding a basket on the doorstep
- `customer-site-1.webp` · heaping basket of glossy Korean strawberries with whole fruit in focus
- `customer-site-2.webp` · juicy mandarins and leaves on a warm pale kitchen worktop
- `customer-site-3.webp` · fresh seasonal vegetables neatly arranged in reusable grocery tote
- `customer-site-4.webp` · Korean home cook unpacking fresh produce at a bright kitchen counter
- `customer-site-5.webp` · breakfast of Korean seasonal pears and fresh artisan bread
- `customer-site-6.webp` · a Korean customer receives a small market parcel at a neighborhood shop
- `customer-site-7.webp` · crates of tomatoes and herbs with cinematic natural sunlight at a neighborhood market
- `customer-site-8.webp` · ginger, spring onions, Korean leafy greens and tofu on a stone counter
- `customer-site-9.webp` · fresh assorted seasonal fruit on a cream linen-covered dining table
- `customer-site-10.webp` · fresh market groceries ready to collect with green tote and paper handles

### 대문 구매자 사진과 로그인 혜택 사진

아래 기본 ImageGen 프롬프트로 사진을 개별 생성해 `public/media`에 WebP로 저장했다. 구매자 대문은 표준 PC와 와이드 화면에 각각 다른 구도를 쓰고, 문구를 사진 위에 직접 표시한다. 로그인 사진은 구매자용·점주용 세 장씩 같은 화면 틀에 들어간다.

- `login-owner-1.webp` · Original photorealistic editorial for Con Brio, an independent Korean local grocery market. friendly Korean independent grocer opening her bright market storefront with neatly stocked harvest baskets, small neighborhood business. Portrait orientation 4:5, eye level, main subject within the central 75 percent, clean even visual detail, strong composition for portrait login feature panel. Soft natural daylight, pale sage green, warm oat and wood, realistic anatomy and food, crisp natural tones, no typography, printed text, logos, graphic overlays or watermarks.
- `login-owner-2.webp` · Original photorealistic editorial for Con Brio, an independent Korean local grocery market. Korean pickup-point operator calmly checking a tablet next to labeled-by-color grocery parcels in a well organized shop, no legible text. Portrait orientation 4:5, eye level, main subject within the central 75 percent, clean even visual detail, strong composition for portrait login feature panel. Soft natural daylight, pale sage green, warm oat and wood, realistic anatomy and food, crisp natural tones, no typography, printed text, logos, graphic overlays or watermarks.
- `login-owner-3.webp` · Original photorealistic editorial for Con Brio, an independent Korean local grocery market. Korean grocer handing a neat basket of seasonal produce to a customer across a small neighborhood pickup counter. Portrait orientation 4:5, eye level, main subject within the central 75 percent, clean even visual detail, strong composition for portrait login feature panel. Soft natural daylight, pale sage green, warm oat and wood, realistic anatomy and food, crisp natural tones, no typography, printed text, logos, graphic overlays or watermarks.
- `login-buyer-1.webp` · Original photorealistic editorial for Con Brio, an independent Korean local grocery market. Korean adult choosing fresh strawberries and citrus at an airy neighborhood grocery. Portrait orientation 4:5, eye level, main subject within the central 75 percent, clean even visual detail, strong composition for portrait login feature panel. Soft natural daylight, pale sage green, warm oat and wood, realistic anatomy and food, crisp natural tones, no typography, printed text, logos, graphic overlays or watermarks.
- `login-buyer-2.webp` · Original photorealistic editorial for Con Brio, an independent Korean local grocery market. Korean shopper pleasantly watching a cooking shopping stream on a smartphone beside a basket of produce on a bright kitchen table, no letters on phone. Portrait orientation 4:5, eye level, main subject within the central 75 percent, clean even visual detail, strong composition for portrait login feature panel. Soft natural daylight, pale sage green, warm oat and wood, realistic anatomy and food, crisp natural tones, no typography, printed text, logos, graphic overlays or watermarks.
- `login-buyer-3.webp` · Original photorealistic editorial for Con Brio, an independent Korean local grocery market. Korean customer with a canvas tote receiving fresh food from a welcoming storekeeper. Portrait orientation 4:5, eye level, main subject within the central 75 percent, clean even visual detail, strong composition for portrait login feature panel. Soft natural daylight, pale sage green, warm oat and wood, realistic anatomy and food, crisp natural tones, no typography, printed text, logos, graphic overlays or watermarks.
- `buyer-gateway-full.webp` · Original photorealistic editorial for Con Brio, an independent Korean local grocery market. full-body Korean woman wearing cream trousers, dark sage cardigan and shoes, carrying a cloth shopping tote and selecting orange fruit in a lush Korean grocery, frontal three quarter view, full body clearly visible in the middle of the frame from hair through both legs and shoes. Portrait 4:5. Wide environmental shot from well back. The woman's entire body and shoes fit inside the middle 57 percent of the height, between 15 percent and 70 percent from the top. Ample shop architecture above and continuous rustic ground below both shoes. Reserve a naturally shaded, open patch of floor in the lower left corner so light words can be overlaid later. The woman is slightly right of center. Do not crop any limb or shoe. Soft natural daylight, pale sage green, warm oat and wood, realistic anatomy and food, crisp natural tones, no typography, printed text, logos, graphic overlays or watermarks.
- `buyer-gateway-panoramic.webp` · Original photorealistic editorial for Con Brio, an independent Korean local grocery market. full-body Korean woman wearing cream trousers, sage cardigan and shoes, carrying a shopping tote by a bright Korean grocery counter picking citrus, medium-wide scene showing head, legs and shoes completely. Landscape 3:2. Wide environmental shot from well back. The woman's entire body and shoes fit inside the middle 57 percent of the height, between 15 percent and 70 percent from the top. Ample shop architecture above and continuous rustic ground below both shoes. Reserve a naturally shaded, open patch of floor in the lower left corner so light words can be overlaid later. The woman is slightly right of center. Do not crop any limb or shoe. Soft natural daylight, pale sage green, warm oat and wood, realistic anatomy and food, crisp natural tones, no typography, printed text, logos, graphic overlays or watermarks.

## 한글 웹폰트

기본 글꼴은 고운바탕이다. 기존 프리텐다드와 Google Fonts 공식 저장소의 공개 한글 글꼴 9종을 함께 제공한다. 원본 글꼴을 WOFF2 배포용으로 압축했고, 폰트별 라이선스 원문은 `public/fonts/licenses`에 있다. 프리텐다드 라이선스는 `public/fonts/OFL.txt`에 있다.

### 모바일 대문 상하 사진

기본 ImageGen 도구로 운영 공간의 픽업 준비와 집에서 식재료를 푸는 장면을 각각 생성했다. `public/media`에 저장한 아래 WebP 두 장을 모바일 기본 이미지로 사용한다.

- `partner-gateway-mobile-v2.webp` · Square 1:1 full-frame Korean lifestyle editorial photograph for the mobile homepage of Con Brio. a documentary-style wide view inside a spacious Korean grocery pickup room, an attentive small business owner in an oatmeal apron organizing kraft-paper pickup parcels against an airy pale sage wall, oak and metal counter, and a functional stock shelf at the right. Put the person and parcels predominantly in the upper center-right. The background transitions naturally to a quiet dark moss-green counter front across the lower left third, without software shading or artificial fade. Cool morning window sunlight; clean architectural lines; legible visual story of operating a neighborhood pickup station. Keep all main details comfortably inside the central 72% of the frame, especially the main subjects toward the upper half, for alternate narrow screen crops. Crisp natural photographic textures and rich but clean color. Do not add text, logos, watermarks, graphic cards, vignettes, or gradients.
- `buyer-gateway-mobile-v2.webp` · Square 1:1 full-frame Korean lifestyle editorial photograph for the mobile homepage of Con Brio. a top-down editorial flat lay in a Korean home kitchen, on a warm coral-and-oat linen table: a reusable pale cream tote opened to tangerines, strawberries and leafy vegetables, cropped hands sorting ripe citrus into a white ceramic bowl near the upper right. Sunlit peach and pale marigold accents and warm roasted terracotta table in the lower left, naturally darker than the subject, spare lower left for a website heading overlay. A tactile overhead composition, no shop, no shelves, no apron or face, nothing boxed like a grocery store. Keep all main details comfortably inside the central 72% of the frame, especially the main subjects toward the upper half, for alternate narrow screen crops. Crisp natural photographic textures and rich but clean color. Do not add text, logos, watermarks, graphic cards, vignettes, or gradients.
