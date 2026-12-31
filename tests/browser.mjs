import { chromium } from "playwright-core";
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
import { fixture } from "./fixture.mjs";
import { verifyMallOrder } from "./mall-order-browser.mjs";
import { verifyReviewFlows } from "./review-browser.mjs";

const executablePath = [
  process.env.CHROME_PATH,
  process.env.ProgramFiles + "/Google/Chrome/Application/chrome.exe",
  process.env["ProgramFiles(x86)"] + "/Microsoft/Edge/Application/msedge.exe",
  "/usr/bin/chromium",
  "/usr/bin/google-chrome",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
].find((p) => p && existsSync(p));
assert(executablePath, "Chrome 또는 Edge 경로를 CHROME_PATH로 지정해 주세요.");
const f = await fixture();
let browser;
try {
  browser = await chromium.launch({ executablePath, headless: true });
  await mkdir("test-results", { recursive: true });
  const errors = [];
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    locale: "ko-KR",
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  for (const w of [2560, 1440, 390, 360, 830]) {
    const mobile = w <= 830;
    await page.setViewportSize({ width: w, height: mobile ? 844 : 1000 });
    await page.goto(f.base + "/");
    await page.locator(".brio-levels a").first().waitFor();
    assert.equal(await page.locator(".brio-levels a").count(),5);
    assert(await page.locator(".brio-art img").evaluate(async img => {
      await img.decode();
      return img.currentSrc.endsWith(innerWidth<=830 ? "house-mobile.webp":"house.webp") && document.documentElement.scrollWidth<=innerWidth;
    }));
    assert(await page.evaluate(() => document.scrollingElement.scrollHeight === innerHeight));
    if (w === 1440 || w === 390 || w === 830) {
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({path:"test-results/building-"+w+".png"});
    }
    const menuButton = page.getByRole("button", { name: "메뉴 열기" });
    await menuButton.click();
    const drawer = page.locator(".brio-drawer[open]");
    const bounds = await drawer.boundingBox();
    assert.equal(bounds.x, 0);
    assert(Math.abs(bounds.width - w * 0.52) < 1);
    assert(await drawer.locator(".dialog-body").evaluate(el => el.scrollWidth <= el.clientWidth));
    assert(await drawer.locator(".brio-drawer-links strong").first().evaluate(el => el.scrollWidth <= el.clientWidth));
    assert.equal(await drawer.locator(".brio-drawer-links a").count(), 5);
    await drawer.getByRole("link", { name: "회원가입", exact: true }).waitFor();
    if (w === 390) await page.screenshot({path:"test-results/building-menu.png"});
    await drawer.getByRole("button", { name: "닫기", exact: true }).click();
    await drawer.waitFor({ state: "hidden" });
    await menuButton.click();
    if (mobile) await drawer.getByRole("link", { name: /4F/ }).click();
    else {
      await page.mouse.click(w - 12, 100);
      await drawer.waitFor({ state: "hidden" });
      await page.locator('[data-room="partner"]').click();
    }
    await page.getByRole("heading",{name:"가맹 안내·상담",exact:true}).waitFor();
    assert.equal(await page.locator(".brio-mast").getByText("건물 전체").count(), 0);
    await menuButton.click();
    await drawer.getByRole("link",{name:"메인으로",exact:true}).click();
    await drawer.waitFor({state:"hidden"});
    await page.locator(".brio-levels").waitFor();
    await page.locator('[data-room="partner"]').click();
    await page.getByRole("link",{name:/가맹 운영 자세히/}).click();
    const slides = page.locator(".partner-slide");
    await slides.first().waitFor();
    for (const chapter of ["live", "buying", "supply", "pickup", "join"])
      assert.equal(await page.locator("#partner-" + chapter).count(), 1);
    assert(
      await page
        .locator(".slide-photo")
        .evaluateAll((photos) =>
          photos.every(
            (photo) => getComputedStyle(photo).objectFit === "contain",
          ),
        ),
    );
    assert(
      (await slides.first().innerText()).includes(
        "본사가 상품을 고르고 직접 생방송",
      ),
    );
    if (w === 1440 || w === 390)
      await page.screenshot({ path: "test-results/franchise-" + w + ".png" });
    assert.equal(await page.locator(".partner-details").count(), 0);
    assert(
      await page.locator(".partner-float").evaluate((dock) => {
        const buttons = [dock.querySelector(".bl-fab"), dock.querySelector(".float-action.contact")].filter(Boolean);
        const [live, contact] = buttons.map((button) =>
          button.getBoundingClientRect(),
        );
        return (
          buttons.length === 2 &&
          live.width === contact.width &&
          live.bottom < contact.top &&
          innerWidth - contact.right >= 20
        );
      }),
    );
    if (w === 1440) {
      await page
        .locator(".partner-float")
        .getByRole("button", { name: "문의하기" })
        .click();
      await page
        .getByRole("dialog")
        .getByRole("link", { name: /창업·가맹 상담/ })
        .waitFor();
      await page
        .getByRole("dialog")
        .getByRole("link", { name: /콘브리오 이용 문의/ })
        .waitFor();
      await page.keyboard.press("Escape");
      await page
        .getByRole("link", { name: "가맹점 로그인", exact: true })
        .click();
      await page.getByRole("heading", { name: "가맹점 로그인" }).waitFor();
      assert.equal(await page.locator(".login-benefit-slide").count(), 3);
      await page.getByRole("button", { name: "다음 혜택" }).click();
      await page.locator(".login-benefit-index").getByText("2 / 3").waitFor();
      await page.locator(".site-head .brand").click();
      await page.locator(".brio-map").waitFor();
      await page.goto(f.base + "/#franchise");
      await slides.first().waitFor();
    }
    await page.locator(".partner-scroll").hover();
    const wheelFinished = page.locator(".partner-scroll").evaluate(
      (scroller) =>
        new Promise((resolve) =>
          scroller.addEventListener("scrollend", () => resolve(true), {
            once: true,
          }),
        ),
    );
    await page.mouse.wheel(0, 640);
    await wheelFinished;
    await page.waitForFunction(
      () => document.querySelector(".partner-scroll").scrollTop > 100,
    );
    for (const id of ["buying", "supply", "pickup", "join"]) {
      if (mobile) await page.goto(f.base + "/#franchise/" + id);
      else await page.locator(`.partner-head nav a[href="#franchise/${id}"]`).click();
      await page.waitForFunction(
        (id) => {
          const slide = document.querySelector("#partner-" + id);
          const scroller = document.querySelector(".partner-scroll");
          return location.hash === "#franchise/" + id && slide && scroller &&
            Math.abs(slide.getBoundingClientRect().top - scroller.getBoundingClientRect().top) < 3;
        },
        id,
        {timeout:7000},
      ).catch(async error => {
        const position = await page.evaluate(id => ({
          hash:location.hash,
          slide:document.querySelector("#partner-"+id)?.getBoundingClientRect().top,
          scroller:document.querySelector(".partner-scroll")?.getBoundingClientRect().top,
        }),id);
        throw Error(`가맹 안내 ${w}px ${id} ${JSON.stringify(position)}`,{cause:error});
      });
    }
    const joinPhoto = page.locator(
      '#partner-join img[src="/media/franchise-join.webp"]',
    );
    await joinPhoto.evaluate((img) => img.decode());
    assert.equal(
      await joinPhoto.evaluate((img) => getComputedStyle(img).objectFit),
      "contain",
    );
    if (w === 1440 || w === 390)
      await page.screenshot({
        path: "test-results/franchise-join-" + w + ".png",
      });
    await page.getByRole("link", { name: "본사에 가맹 상담하기" }).click();
    await page.getByRole("button", { name: "본사에 상담 신청" }).waitFor();
    if (w === 1440) {
      // 비회원도 가맹 상담을 접수할 수 있다.
      await page
        .locator('.partner-inquiry input[name="name"]')
        .fill("시연 예비점주");
      await page
        .locator('.partner-inquiry input[name="phone"]')
        .fill("010-2222-3333");
      await page.getByLabel("희망 지역").fill("파주 운정");
      await page
        .getByLabel("매장 상황과 궁금한 점")
        .fill("저녁 픽업 운영 문의");
      await page.locator('input[name="agree"]').check();
      await page.getByRole("button", { name: "본사에 상담 신청" }).click();
      await page.getByText("가맹 상담이 접수됐어요.").waitFor();
      await page.keyboard.press("Escape");
    }
    // 가맹점 링크로 한 번 들어오면 그 가맹점의 장보기가 열린다(서버 규칙은 flow 테스트에서 확인).
    await page.goto(f.base + "/?store=unjeong&source=storeqr");
    await page.goto(f.base + "/");
    await page.locator('[data-room="pickup"]').click();
    await page.getByRole("link",{name:/구매자 홈/}).click();
    await page.locator(".buyer-shortcuts").waitFor();
    assert.equal(
      await page
        .getByRole("navigation", { name: "날짜별 공동구매" })
        .getByRole("link")
        .count(),
      4,
    );
    await page
      .getByRole("navigation", { name: "장보기 관리" })
      .getByRole("link", { name: /찜한 상품/ })
      .waitFor();
    await page.locator(".hero-photo img").evaluate((image) => image.decode());
    assert(
      await page.locator(".market-hero").evaluate((hero) => {
        const photo = hero.querySelector("img").getBoundingClientRect();
        const copy = hero
          .querySelector(".chapter-inner")
          .getBoundingClientRect();
        return (
          photo.bottom <= hero.getBoundingClientRect().bottom &&
          (innerWidth <= 830
            ? photo.bottom <= copy.top
            : copy.right <= photo.left)
        );
      }),
      "대표 사진이 구매자 홈 첫 섹션에 들어가고 문구와 겹치지 않음 " + w,
    );
  }
  const touch = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  await touch.goto(f.base + "/");
  await touch.locator('[data-room="partner"]').tap();
  await touch.getByRole("heading",{name:"가맹 안내·상담",exact:true}).waitFor();
  await touch.getByRole("button",{name:"메뉴 열기"}).tap();
  await touch.getByRole("dialog").getByRole("link",{name:"회원가입",exact:true}).tap();
  const signup=touch.locator('form[data-shop-form="signup"]');
  await touch.getByRole("button",{name:/카카오로 계속하기/}).waitFor();
  await touch.getByRole("button",{name:/네이버로 계속하기/}).waitFor();
  await signup.locator('[name="name"]').fill("동네 이웃");
  await signup.locator('[name="username"]').fill("neighborhood-buyer");
  await signup.locator('[name="password"]').fill("local-password123");
  await signup.getByRole("button",{name:"계정 만들기"}).tap();
  await touch.getByRole("heading",{name:"내 동네 가맹점 선택"}).waitFor();
  // 가맹점 링크 없이 가입하면 점포를 직접 고를 수 없고, 초대 코드나 매장 링크·QR로 들어와야 한다.
  assert.equal(await touch.getByRole("button",{name:"내 위치에서 가까운 순"}).isVisible(),false);
  await touch.getByLabel("가맹점 초대 코드").fill("SANNAE-VIP");
  await touch.getByRole("button",{name:"입장하기"}).tap();
  await touch.getByRole("button",{name:"운정 산내점 선택"}).waitFor();
  assert.equal(await touch.getByRole("button",{name:"운정 가람점 선택"}).count(),0);
  await touch.context().grantPermissions(["geolocation"]);
  await touch.context().setGeolocation({latitude:37.735,longitude:126.754});
  await touch.getByRole("button",{name:"내 위치에서 가까운 순"}).tap();
  await touch.getByText("시연 매장 좌표를 기준으로 가까운 순서입니다.",{exact:true}).waitFor();
  await touch.getByRole("button",{name:"운정 산내점 선택"}).tap();
  await touch.locator(".brio-kinds").waitFor();
  assert.match(touch.url(),/store=unjeong/);
  await touch.getByRole("button",{name:"메뉴 열기"}).tap();
  await touch.getByRole("dialog").getByRole("link",{name:"마이페이지"}).waitFor();
  await touch.getByRole("dialog").getByRole("button",{name:"로그아웃"}).waitFor();
  await touch.close();
  const newBuyer = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await newBuyer.goto(f.base + "/?store=unjeong#login");
  await newBuyer.locator('[data-shop="social-login"][data-provider="kakao"]').click();
  await newBuyer.locator('[data-shop="social-demo"]').click();
  const consent = newBuyer.locator('[data-onb-form="consent"]');
  for (const [route, title] of [["terms","이용약관"], ["privacy","개인정보처리방침"]]) {
    const row = consent.locator("details").filter({has: newBuyer.locator(`input[name="${route}"]`)});
    await row.locator("summary em").click();
    const [documentPage] = await Promise.all([
      newBuyer.waitForEvent("popup"), row.getByRole("link", {name:"전문 보기"}).click(),
    ]);
    await documentPage.getByRole("heading", {name:title, exact:true, level:1}).waitFor();
    assert.equal(await documentPage.locator("[data-onb]").count(), 0);
    await documentPage.close();
  }
  assert(await consent.isVisible());
  assert(await consent.getByRole("button", {name:"동의하고 시작하기"}).isDisabled());
  await consent.locator(".onb-all").click();
  await consent.getByRole("button", {name:"동의하고 시작하기"}).click();
  const profileCard = newBuyer.locator('[data-onb-form="profile"]');
  await profileCard.waitFor();
  await newBuyer.setViewportSize({width:390,height:400});
  await profileCard.getByLabel("추천인 닉네임", {exact:false}).fill("이웃");
  for (const name of ["다음에","저장"]) {
    const button = profileCard.getByRole("button", {name,exact:true});
    await newBuyer.waitForFunction(el => {
      const rect = el.getBoundingClientRect();
      return rect.bottom <= visualViewport.height && rect.top >= 0 &&
        el.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2));
    }, await button.elementHandle());
  }
  await profileCard.getByRole("button", {name:"다음에"}).click();
  await profileCard.waitFor({state:"detached"});
  await newBuyer.close();
  await page.goto(f.base + "/?store=unjeong&source=storeqr&invite=UNJEONG");
  await page.locator(".hero-photo img").waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.locator(".hero-photo img").evaluate((img) => img.decode());
  for (const w of [1440, 360, 390, 430]) {
    await page.setViewportSize({ width: w, height: w === 1440 ? 1000 : 850 });
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "홈 가로 넘침 " + w,
    );
    if (w === 1440 || w === 390)
      await page.screenshot({ path: "test-results/home-" + w + ".png" });
    const positions = await page.evaluate(() => {
      // LIVE 버튼은 층 화면과 같은 미니 플레이어 버튼(.bl-fab)으로 문의하기 위에 붙는다.
      const live = document
        .querySelector(".bl-dock .float-actions .bl-fab")
        .getBoundingClientRect();
      const contact = document
        .querySelector(".contact")
        .getBoundingClientRect();
      const header = document
        .querySelector(innerWidth <= 830 ? ".menu-toggle" : ".desk-nav")
        .getBoundingClientRect();
      const bar = document.querySelector(".bottom-nav").getBoundingClientRect();
      return {
        stacked: live.bottom <= contact.top,
        header: header.height,
        clear: innerWidth > 830 || contact.bottom + 8 <= bar.top,
        inset: innerWidth - contact.right,
        sameSize:
          live.width === contact.width && live.height === contact.height,
      };
    });
    assert(
      positions.stacked &&
        positions.header > 0 &&
        positions.clear &&
        positions.inset >= 20 &&
        positions.sameSize,
      "상단 메뉴 또는 플로팅 버튼 배치 " + w,
    );
    for (const img of await page.locator(".home-sections img").all()) {
      await img.scrollIntoViewIfNeeded();
      assert(
        await img.evaluate(async (image) => {
          await image.decode();
          const box = image.getBoundingClientRect();
          const sameRatio =
            Math.abs(
              box.height -
                (box.width * image.naturalHeight) / image.naturalWidth,
            ) <= 1.5;
          return sameRatio || getComputedStyle(image).objectFit === "contain";
        }),
        "구매자 홈 이미지 전체 노출 " + w,
      );
    }
    await page.evaluate(() => scrollTo(0, 0));
  }
  await page.evaluate(() => document.fonts.ready);
  assert(
    await page.evaluate(() =>
      [...document.fonts].some(
        (font) => font.family === "Gowun Batang" && font.status === "loaded",
      ),
    ),
  );
  for (const [route, title] of [
    ["shop", "오늘의 공구"],
    ["floor/pickup", "주문·픽업 안내"],
    ["floor/studio", "라이브 방송"],
    ["floor/roof", "콘브리오 소개"],
    ["floor/partner", "가맹 안내·상담"],
  ]) {
    await page.getByRole("button", { name: "메뉴 열기" }).click();
    await page.locator('.nav-drawer a[href="#' + route + '"]').click();
    await page
      .getByRole("heading", { name: title, exact: true, level: 1 })
      .waitFor();
    const floorButton = page.locator(".bl-floor-fab");
    await floorButton.click();
    const preview = page.locator(".bl-floor-pop .bl-screen");
    await preview.waitFor();
    const bounds = await preview.boundingBox();
    assert(Math.abs(bounds.width / bounds.height - 5 / 6) < .02);
    assert.equal(await page.locator(".live-dock").isVisible(), false);
    await page.locator(".bl-floor-pop").getByRole("button", {name:"미니 플레이어 닫기"}).click();
  }
  await page.goto(f.base + "/#shop");
  const dayCells = page.locator(".brio-calendar .date-bar a");
  await dayCells.first().waitFor();
  await page.screenshot({path:"test-results/building-market.png"});
  assert.equal(await dayCells.count(),7);
  assert.equal(await dayCells.nth(3).locator("small").innerText(),"오늘");
  await page.locator(".brio-kinds a").filter({hasText:"과일"}).click();
  await page.waitForFunction(()=>document.querySelector(".brio-kinds a[aria-current]")?.firstChild?.textContent.trim() === "과일");
  assert(await page.locator(".products .product").evaluateAll(items=>items.length>0 && items.every(x=>x.dataset.kind==="과일")));
  await page.getByRole("link", { name: /지난 공구 모아보기/ }).click();
  await page.getByRole("heading", { name: "제주 감귤 가족 상자" }).waitFor();
  assert.equal(
    await page.locator(".archive-group [data-shop=quick]").count(),
    0,
  );
  await page.getByRole("link", { name: "날짜별 공구", exact: true }).click();
  await page.getByLabel("공구 판매일 직접 선택").fill("2020-01-02");
  await page
    .getByRole("heading", { name: "이 조건의 공구가 없습니다." })
    .waitFor();
  await page.locator('.brio-floornav a[href="#floor/studio"]').click();
  await page.getByRole("link",{name:/방송 상세/}).click();
  await page.locator(".lb-watch").click();
  await page.getByRole("dialog", {name:"로그인하고 라이브 보기"}).waitFor();
  const floorGuest = await browser.newPage({viewport:{width:390,height:780}});
  await floorGuest.goto(f.base + "/#floor/partner");
  await floorGuest.locator(".bl-floor-fab").click();
  await floorGuest.locator(".bl-floor-pop").getByRole("button",{name:"지금 시청하기"}).click();
  await floorGuest.getByRole("button",{name:"일반 로그인",exact:true}).click();
  await floorGuest.locator("[data-role=customer]").click();
  await floorGuest.locator(".bl-floor-pop .bl-mute").waitFor();
  assert.equal(new URL(floorGuest.url()).hash, "#floor/partner");
  await floorGuest.close();
  await page.goto(f.base + "/#login");
  await page.locator(".login-benefit-slide").first().waitFor();
  assert.equal(await page.locator(".login-benefit-slide").count(), 3);
  assert.equal(await page.locator(".brio-context").count(),0);
  assert(await page.locator(".account-art").evaluate(async gallery=>{
    const first=gallery.querySelector("img");
    await first.decode();
    const box=first.getBoundingClientRect();
    const copy=gallery.querySelector(".login-benefit-copy").getBoundingClientRect();
    return gallery.getBoundingClientRect().bottom <= document.querySelector(".account-card").getBoundingClientRect().top+1 &&
      box.height<=244 && getComputedStyle(first).objectFit==="contain" &&
      copy.top>=box.top && copy.bottom<=box.bottom;
  }),"모바일 로그인 양식 위의 사진에 혜택 문구가 겹쳐 표시됨");
  await page.screenshot({path:"test-results/login-mobile-top.png"});
  await page.getByRole("button",{name:"로그인 양식 ↓"}).click();
  assert.equal(await page.locator("#login-title").evaluate(el=>el===document.activeElement),true);
  await page.locator(".login-benefit-track").press("ArrowRight");
  await page.locator(".login-benefit-index").getByText("2 / 3").waitFor();
  await page.getByRole("button", { name: "카카오로 계속하기" }).click();
  await page.getByRole("dialog", { name: "카카오 간편로그인" }).waitFor();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "네이버로 계속하기" }).waitFor();
  await page.screenshot({ path: "test-results/login-430.png" });
  await page.locator("[data-role=customer]").click();
  await page.waitForURL("**/#my");
  assert.equal((await (await page.request.get(f.base+"/api/state")).json()).user.role,"customer");
  await page.locator("form[data-shop-form=invite] input").fill("UNJEONG");
  await page.locator("form[data-shop-form=invite] button").click();
  // 초대 코드 칸은 다른 가맹점 코드를 더 등록할 수 있도록 계속 보인다.
  await page.waitForFunction(
    () => document.querySelector("#toast")?.textContent.includes("초대 회원 자격을 등록했습니다"),
  );
  assert.equal((await (await page.request.get(f.base+"/api/state")).json()).user.invited,true);
  await page.goto(f.base + "/#partner-inquiry");
  await page.getByLabel("희망 지역").fill("파주");
  await page
    .getByLabel("매장 상황과 궁금한 점")
    .fill("주말 픽업 가능 시간을 알고 싶습니다.");
  await page
    .locator('.partner-inquiry input[name="phone"]')
    .fill("01044445555");
  await page.locator('input[name="agree"]').check();
  await page.getByRole("button", { name: "본사에 상담 신청" }).click();
  await page.getByText("가맹 상담이 접수됐어요.").waitFor();
  await page.goto(f.base + "/#inbox");
  await page.getByText("가맹 상담 접수", { exact: true }).waitFor();
  await page
    .locator('.head-acts a[href="#inbox"] .qty-badge')
    .waitFor({ state: "detached" });
  await page.goto(f.base + "/#product/1");
  await page.locator("form[data-shop-form=add] button.btn.primary").click();
  await page.goto(f.base + "/#entry");
  const entryHeader = page.locator(".brio-head-account");
  await entryHeader.getByRole("button", {name:"라이브 보기"}).click();
  assert.equal(await page.locator(".bl-panel video").count(), 0);
  await page.locator(".bl-panel").getByRole("button", {name:"지금 시청하기"}).click();
  await page.locator(".bl-panel video").waitFor();
  await page.locator(".bl-panel-close").click();
  await entryHeader.getByRole("link", {name:"장바구니 1개"}).click();
  await page.locator("[data-shop-form=quote] button").click();
  await page.locator("[data-shop=checkout]").click();
  await page.locator("[data-shop=qr]").click();
  await page.locator("dialog[open] img").evaluate((img) => img.decode());
  await page.locator("[data-close-dialog]").click();
  await page.goto(f.base + "/#live/citrus");
  await page.locator(".lb-watch").click();
  const liveVideo = page.locator(".watch video");
  await liveVideo.waitFor();
  await liveVideo.evaluate(v => v.play());
  await page.waitForFunction(
    () => document.querySelector(".watch video")?.currentTime > 0,
  );
  // 라이브 채팅을 보내면 목록에 내 채팅으로 표시된다.
  const originalSize = page.viewportSize();
  for (const width of [320,390,430]) {
    await page.setViewportSize({width,height:740});
    await page.waitForFunction(() => document.querySelector(".watch").getBoundingClientRect().height === 740);
    const [products,input,send] = await Promise.all([
      page.locator(".w-products-btn").boundingBox(),
      page.getByLabel("채팅 입력").boundingBox(),
      page.getByRole("button",{name:"채팅 보내기"}).boundingBox()
    ]);
    assert(products.x + products.width < input.x && input.x + input.width < send.x);
    assert(send.x + send.width <= width && send.y + send.height <= 740);
    assert(Math.abs(products.y - input.y) < 1 && Math.abs(send.y - input.y) < 1);
  }
  await page.locator(".w-products-btn").click();
  await page.locator(".w-pane-products .w-row").first().waitFor();
  await page.locator(".w-sheet-head").getByRole("button",{name:"닫기"}).click();
  await page.getByLabel("채팅 입력").fill("브라우저 테스트 채팅");
  await page.getByRole("button",{name:"채팅 보내기"}).click();
  await page
    .locator(".chat-line.mine", { hasText: "브라우저 테스트 채팅" })
    .waitFor();
  // 시청 중에 알림을 켜거나 상품 정보가 바뀌어도 영상과 쓰던 채팅은 그대로 둔다.
  await liveVideo.evaluate((v) => { v.dataset.kept = "1"; });
  await page.getByLabel("채팅 입력").fill("쓰던 채팅");
  await page.locator(".w-top .w-alarm").click();
  await page.locator('.w-top .w-alarm[aria-pressed="true"]').waitFor();
  assert.equal(await liveVideo.getAttribute("data-kept"), "1");
  assert.equal(await page.getByLabel("채팅 입력").inputValue(), "쓰던 채팅");
  await page.setViewportSize(originalSize);
  const studio = f.client();
  await studio.act("login", { role: "admin" });
  const playbackUrl =
    "https://abcd.ap-northeast-2.playback.live-video.net/demo.m3u8";
  await studio.act("broadcastStream", {
    broadcastId: "today",
    provider: "ivs",
    playbackUrl,
  });
  await studio.act("broadcastState", { broadcastId: "today", state: "live" });
  await page.route("https://player.live-video.net/**", (route) =>
    route.fulfill({
      contentType: "text/javascript",
      body: `window.IVSPlayer = { isPlayerSupported: true, PlayerEventType: {ERROR: "Error"}, create: () => ({
      attachHTMLVideoElement(video) { this.video = video },
      setMuted(value) { this.video.muted = value },
      setAutoplay(value) { this.video.autoplay = value },
      addEventListener() {}, delete() {},
      load(url) { this.video.dataset.loadedSource = url }
    }) };`,
    }),
  );
  await page.goto(f.base + "/#live/today");
  await page.locator(".lb-watch").click();
  await page.locator(`.watch video[data-loaded-source="${playbackUrl}"]`).waitFor();
  await studio.act("broadcastState", { broadcastId: "today", state: "ended" });
  await page.goto(f.base + "/#live/citrus");
  // 찜하기는 찜한 상품 페이지에 모인다.
  await page.goto(f.base + "/#product/2");
  await page.locator('.subpage [data-shop="wish"]').first().click();
  await page.goto(f.base + "/#wish");
  await page.locator(".products .product").first().waitFor();
  for (const role of ["owner", "admin"]) {
    const ctx = await browser.newContext({
        viewport: { width: 360, height: 800 },
      }),
      p = await ctx.newPage();
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(f.base + "/#login");
    await p.locator("[data-role=" + role + "]").click();
    await p.locator(".op-kpis").first().waitFor();
    assert.equal((await (await p.request.get(f.base+"/api/state")).json()).user.role,role);
    await p.goto(f.base + "/#my");
    const dashboardLink = p.getByRole("link", {name:"운영 대시보드", exact:true});
    await dashboardLink.waitFor();
    for (const width of [360,1440]) {
      await p.setViewportSize({width,height:800});
      assert.equal(await p.locator(".main-area > :first-child .page-title").innerText(), "마이페이지");
      assert.equal(await p.locator(".brio-context").count(), 0);
    }
    const background = el => getComputedStyle(el).backgroundColor;
    assert.equal(await dashboardLink.evaluate(background), await p.getByRole("button", {name:"프로필 변경"}).evaluate(background));
    await dashboardLink.click();
    await p.locator(".op-kpis").first().waitFor();
    assert.equal(await p.locator(".op-brand").getAttribute("href"), "/");
    const account = p.locator(".op-side .op-sidebar-account");
    for (const width of [360,1440]) {
      await p.setViewportSize({width,height:800});
      if (width===360) await p.locator(".op-hamb").click();
      await account.waitFor({state:"visible"});
      assert.equal(await account.locator(".op-account-role").innerText(),role==="admin" ? "최고관리자" : "가맹점주");
      assert.equal(await account.locator(".op-account-id").innerText(),"계정 ID · demo-"+role);
      await account.locator("img").evaluate(img=>img.decode());
      assert.equal(await p.locator(".op-top .op-avatar").count(),0);
      const brandBox = await p.locator(".op-brand").boundingBox();
      assert(brandBox.width <= 136);
      const closeMenu = p.getByRole("button", {name:"운영 메뉴 닫기"});
      if (width===360) {
        await closeMenu.click();
        assert.equal(await p.locator(".op-hamb").getAttribute("aria-expanded"), "false");
        assert(await p.locator(".op-hamb").evaluate(el => el === document.activeElement));
      } else assert.equal(await closeMenu.isVisible(), false);
    }
    await p.setViewportSize({width:360,height:800});
    if (role === "owner") {
      const shortcut = p.getByRole("link", { name: "내 콘브리오몰 미리보기" });
      const [preview] = await Promise.all([
        p.waitForEvent("popup"),
        shortcut.click(),
      ]);
      await preview
        .getByRole("heading", { name: "점주 전용 미리보기" })
        .waitFor();
      await preview.locator(".mall-products").first().waitFor();
      assert.equal(
        await preview.locator(".mall-flyer [data-shop=quick]").count(),
        0,
      );
      await preview.close();
    }
    for (const w of [360, 430, 1440]) {
      await p.setViewportSize({ width: w, height: 900 });
      for (const route of [
        "members",
        "products",
        "orders",
        "procurements",
        "settlements",
        "messages",
        "talk",
        "malls",
        "settings",
        "promos",
        ...(role === "admin" ? ["broadcasts", "leads", "site"] : []),
      ]) {
        await p.goto(f.base + "/#ops/" + route);
        await p.waitForFunction(
          (r) =>
            document
              .querySelector('.op-nav [aria-current="page"]')
              ?.getAttribute("data-id") === r,
          route,
        );
        await p.locator(".op-card").first().waitFor();
        assert(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          role + " " + route + " " + w + " 가로 넘침",
        );
      }
    }
    await p.goto(f.base + "/#ops/promos");
    await p.locator('[data-do="coupon"][data-kind="discount"]').click();
    const couponForm = p.locator('form[data-form="coupon"]');
    const code = role.toUpperCase() + "-BROWSER";
    await couponForm.getByLabel("쿠폰 코드").fill(code);
    if (role === "owner") await couponForm.getByLabel("할인액").fill("500");
    await couponForm.getByRole("button", {name:"쿠폰 발급"}).click();
    await p.getByText(code, {exact:true}).waitFor();
    if (role === "owner") {
      await p.goto(f.base + "/#ops/malls");
      const shortcut = p.getByRole("link", { name: "내 콘브리오몰 미리보기" });
      assert.match(
        await shortcut.getAttribute("href"),
        /mall=unjeong&preview=1/,
      );
      const mall = p.locator('form[data-form="mallSave"]');
      await mall
        .locator('select[name="banner"]')
        .selectOption("/media/flyer-3.webp");
      await mall.locator('select[name="enabled"]').selectOption("yes");
      await mall.getByRole("button", { name: "콘브리오몰 만들기" }).click();
      await p
        .locator('a[href="/?mall=unjeong"]')
        .filter({ hasText: "내 콘브리오몰 바로가기" })
        .waitFor();
      assert.equal(await p.locator(".op-photo-library img").count(), 10);
      const shopper = await browser.newPage({
        viewport: { width: 390, height: 850 },
      });
      await shopper.goto(f.base + "/?mall=unjeong");
      await shopper.getByText("링크 없이 들어오면 정가로 보여요.",{exact:true}).waitFor();
      const liveButton = shopper.locator(".mall-float .bl-fab");
      await liveButton.waitFor();
      const liveBounds = await liveButton.boundingBox();
      const navBounds = await shopper.locator(".bottom-nav").boundingBox();
      const lastTab = await shopper.locator(".bottom-nav a").last().boundingBox();
      assert(liveBounds.y >= navBounds.y && lastTab.x + lastTab.width <= liveBounds.x);
      await shopper.locator(".mall-hero-main img").evaluate((img) => img.decode());
      assert.equal(await shopper.locator('[data-shop="stores"],a[href="#stores"]').count(),0);
      const directory = await browser.newPage({viewport:{width:390,height:850}});
      await directory.goto(f.base+"/?source=kakao&catalog=mall-stores");
      await directory.getByRole("heading",{name:"공동구매 지점 선택"}).waitFor();
      await directory.locator(".mall-directory-image img").evaluate(img=>img.decode());
      await directory.screenshot({path:"test-results/mall-directory-390.png"});
      await directory.locator("[data-store-query]").fill("산내");
      await directory.getByRole("link",{name:"공구 보기"}).click();
      await directory.locator(".mall-hero").waitFor();
      assert.equal(new URL(directory.url()).searchParams.get("mall"),"unjeong");
      await directory.close();
      await shopper.screenshot({ path: "test-results/mall-390.png" });
      await shopper.getByLabel("쿠폰·추천 코드").fill("SANNAE1000");
      await shopper.getByRole("button", { name: "할인가 적용" }).click();
      await shopper.getByText("할인가 적용 중",{exact:true}).waitFor();
      await shopper.locator('.mall-hero a[href="#live/citrus"]').click();
      await shopper.locator(".lb-watch").click();
      await shopper.getByRole("dialog", {name:"로그인하고 라이브 보기"}).waitFor();
      await shopper.goto(f.base+"/?mall=unjeong&source=kakao#login/register");
      const signup=shopper.locator('form[data-shop-form="signup"]');
      await signup.locator("[name=name]").fill("산내 이웃");
      await signup.locator("[name=username]").fill("branch.signup");
      await signup.locator("[name=password]").fill("local-pass-1234");
      await signup.getByRole("button").click();
      await shopper.locator(".mall-hero").waitFor();
      assert.equal((await (await shopper.request.get(f.base+"/api/state")).json()).user.needsPickup,false);
      await shopper.goto(f.base+"/?mall=unjeong#buyer-profile");
      const profile=shopper.locator('form[data-shop-form="buyer-profile"]');
      await profile.getByLabel("휴대전화").fill("01012345678");
      await profile.getByLabel("주소").fill("파주 산내마을로");
      await profile.getByRole("button",{name:"저장"}).click();
      await shopper.locator(".mall-hero").waitFor();
      await p.goto(f.base + "/#ops/promos");
      await p.locator(`[data-do=inviteLink][data-id="${code}"]`).click();
      assert.match(await p.locator("textarea[name=shareText]").inputValue(), /몰 할인가가 자동 적용/);
      await p.keyboard.press("Escape");
      await verifyMallOrder(f.base, browser, shopper, p);
      await p.goto(f.base+"/#ops/talk");
      await p.getByRole("button",{name:"충전 요청",exact:true}).click();
      await p.getByText("승인 대기",{exact:true}).waitFor();
      await p.getByRole("button",{name:"지점 발송 대상 확인"}).click();
      await p.getByRole("dialog").getByText("발송 확인",{exact:true}).waitFor();
      await shopper.close();
    } else {
      await p.goto(f.base + "/#ops/broadcasts");
      await p.getByRole("button", { name: "새 라이브" }).click();
      await p.getByRole("dialog").getByLabel("AWS IVS 재생 URL").waitFor();
      await p.keyboard.press("Escape");
      await p.goto(f.base + "/#ops/site");
      const fontMenu = p.getByLabel("앱 전체 글꼴");
      await fontMenu.waitFor();
      assert.equal(await fontMenu.locator("option").count(), 10);
      await fontMenu.selectOption("hahmlet");
      assert.match(
        await p
          .locator(".op-font-sample")
          .evaluate((el) => getComputedStyle(el).fontFamily),
        /Hahmlet/,
      );
      await p.getByRole("button", { name: "앱 전체 글꼴 저장" }).click();
      await p
        .getByText("앱 전체 글꼴을 바꿨습니다.", { exact: true })
        .waitFor();
      assert.equal(
        await p.locator("html").getAttribute("data-app-font"),
        "hahmlet",
      );
      assert.equal(await p.locator("input[name=buildingStyle]").count(),13);
      for (const style of ["seongsu", "hannam", "yeonnam"]) {
        await p.locator(`input[name=buildingStyle][value=${style}]`).check();
        await p.getByRole("button", {name:"건물 디자인 적용"}).click();
        await p.getByText("빌딩 디자인을 적용했습니다.", {exact:true}).waitFor();
        await p.goto(f.base + "/");
        for (const width of [1440, 390]) {
          await p.setViewportSize({width, height:width === 390 ? 844 : 900});
          const photo = p.locator(".brio-art img");
          const expectedSource = `/${style}/house${width === 390 ? "-mobile" : ""}.webp`;
          await p.waitForFunction(path => document.querySelector(".brio-art img")?.currentSrc.endsWith(path), expectedSource);
          await photo.evaluate(img => img.decode());
          const panes = p.locator(".brio-pane");
          assert.equal(await panes.count(), 5);
          // A click through each occupied window must reach the matching floor link.
          for (const [index, room] of ["roof","partner","studio","market","pickup"].entries()) {
            assert.equal(await panes.nth(index).evaluate(el => {
              const r = el.getBoundingClientRect();
              return document.elementFromPoint(r.x+r.width/2, r.y+r.height/2)?.closest("a")?.dataset.room;
            }), room);
          }
          await p.screenshot({path:`test-results/building-${style}-${width}.png`});
        }
        const walker = p.locator(".brio-walk").first();
        for (const figure of await p.locator(".brio-walk").all()) {
          const poses = await figure.evaluate(el => {
            const animations = el.getAnimations({subtree:true});
            const sample = fraction => {
              for (const animation of animations) {
                const {duration,delay} = animation.effect.getTiming();
                animation.pause();
                animation.currentTime = delay + (1 + fraction) * duration;
              }
              const sprite = getComputedStyle(el,"::after");
              return {x:el.getBoundingClientRect().x, foot:sprite.backgroundPositionX,
                facing:Math.sign(new DOMMatrixReadOnly(sprite.transform).a)};
            };
            const samples = [.28,.39,.55,.85].map(sample);
            animations.forEach(animation=>animation.play());
            return samples;
          });
          assert.equal(poses[0].x, poses[1].x);
          assert.equal(poses[0].foot, poses[1].foot);
          assert(Math.abs(poses[2].x - poses[1].x) > 1);
          assert.equal(poses[2].facing, -poses[3].facing);
        }
        await p.locator(".brio-person").evaluateAll(people => Promise.all(people.map(async person => {
          const sprite = person.classList.contains("brio-walk") ? getComputedStyle(person, "::after") : getComputedStyle(person);
          const image = new Image();
          image.src = sprite.backgroundImage.match(/url\("([^"]+)"\)/)[1];
          await image.decode();
        })));
        const position = await walker.evaluate(el => el.getBoundingClientRect().x);
        await p.waitForFunction(x => Math.abs(document.querySelector(".brio-walk").getBoundingClientRect().x-x) > 1, position);
        // 메인화면의 인물 멈춤 체크박스는 숨긴다(사용자 요청). 움직임 줄이기 설정에서는 멈춘다.
        assert.equal(await p.locator(".brio-motion-control").count(), 0);
        await p.emulateMedia({reducedMotion:"reduce"});
        assert.equal(await p.locator(".brio-art").evaluate(el => el.getAnimations({subtree:true}).length), 0);
        await p.emulateMedia({reducedMotion:"no-preference"});
        await p.locator('[data-room="studio"]').click();
        await p.locator(`.brio-window img[src="/media/building/${style}/studio.webp"]`).evaluate(img => img.decode());
        await p.goto(f.base + "/#ops/site");
      }
      assert.equal(await p.locator("select[name=partnerDesktop]").count(),0);
      await p.locator('input[name=buildingStyle][value=clay]').check();
      await p.getByRole("button",{name:"건물 디자인 적용"}).click();
      await p.getByText("빌딩 디자인을 적용했습니다.",{exact:true}).waitFor();
      await p.goto(f.base + "/");
      await p.setViewportSize({width:390,height:844});
      const artwork = p.locator(".brio-art img");
      await artwork.evaluate(img => img.decode());
      assert.match(await artwork.evaluate(img => img.currentSrc), /clay\/house-mobile\.webp$/);
      assert.equal(await p.locator(".brio-house").evaluate(el => el.getAnimations({subtree:true}).length), 0);
      await p.setViewportSize({width:360,height:500});
      assert(await p.evaluate(() => document.scrollingElement.scrollHeight === innerHeight));
      await p.screenshot({path:"test-results/building-clay-360-short.png"});
      await p.locator('[data-room="studio"]').click();
      const roomArt = p.locator('.brio-window img[src="/media/building/clay/studio.webp"]');
      await roomArt.waitFor();
      await roomArt.evaluate(img => img.decode());
      await p.setViewportSize({width:1440,height:900});
      await p.goto(f.base + "/#ops/site");
      await p.locator('input[name=buildingStyle][value=brick]').check();
      await p.getByRole("button",{name:"건물 디자인 적용"}).click();
      await p.getByText("빌딩 디자인을 적용했습니다.",{exact:true}).waitFor();
      await p.getByLabel("대표 제목").fill("이번 주 콘브리오 장보기");
      await p.getByRole("button", { name: "구매자 홈 저장" }).click();
      await p.getByText("구매자 홈을 저장했습니다.", { exact: true }).waitFor();
      await p.goto(f.base + "/");
      await p.locator('.brio-art img[src="/media/building/brick/house.webp"]').waitFor();
      await p.locator('[data-room="partner"]').click();
      await p.locator('.brio-window img[src="/media/building/brick/partner.webp"]').waitFor();
      for(const [route,room] of [["product/1","market"],["orders","pickup"],["partner-inquiry","partner"]]) {
        await p.goto(f.base+"/#"+route);
        assert.equal(await p.locator(".brio-context").count(),0);
        await p.locator(room === "partner" ? ".partner-inquiry h1" : ".bl-dock").waitFor({state:"attached"});
        assert.equal(await p.locator("html").getAttribute("data-building-style"),"brick");
      }
      await p.goto(f.base+"/#login/register");
      await p.waitForFunction(()=>{const el=document.querySelector(".account-card");return el && getComputedStyle(el).backgroundColor==="rgb(255, 246, 236)";},null,{timeout:5000});
      await p.goto(f.base + "/#home");
      await p
        .getByRole("heading", { name: "이번 주 콘브리오 장보기" })
        .waitFor();
      assert.equal(
        await p.locator("html").getAttribute("data-app-font"),
        "hahmlet",
      );
    }
    await p.goto(f.base + "/#ops/home");
    if (role === "owner") {
      await p.setViewportSize({ width: 360, height: 800 });
      await p.locator(".op-hamb").click();
    }
    await p.locator(".op-sidefoot").getByRole("link", { name: "메인으로", exact: true }).click();
    await p.getByRole("navigation", { name: "건물 층별 안내" }).waitFor();
    assert.equal(p.url(), f.base + "/");
    await p.setViewportSize({width:1440,height:900});
    await p.goto(f.base + "/#ops/home");
    const logout = p.locator("[data-do=logout]");
    await p.route("**/api/action", route => route.fulfill({
      status:503, contentType:"application/json", body:JSON.stringify({error:"시연 통신 실패"}),
    }), {times:1});
    await logout.click();
    await p.getByText("로그아웃을 확인하지 못했습니다. 다시 시도해 주세요.", {exact:true}).first().waitFor();
    assert.equal((await (await p.request.get(f.base+"/api/state")).json()).user.role,role);
    assert.match(p.url(), /#ops\/home$/);
    await logout.click();
    await p.waitForURL("**/#entry");
    assert.equal((await (await p.request.get(f.base+"/api/state")).json()).user,null);
    await ctx.close();
  }
  assert.deepEqual(errors, []);
  await verifyReviewFlows(browser);
  console.log("구매·시연 영상·QR 및 역할별 반응형 화면 검증 통과");
} finally {
  if (browser) await browser.close();
  await f.close();
}
