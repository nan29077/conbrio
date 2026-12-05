import { chromium } from "playwright-core";
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
import { fixture } from "./fixture.mjs";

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
  for (const w of [1440, 390, 360, 830]) {
    const mobile = w <= 830;
    await page.setViewportSize({ width: w, height: mobile ? 844 : 1000 });
    await page.goto(f.base + "/");
    await page.getByRole("link", { name: "가맹점 바로가기" }).waitFor();
    await page.evaluate(() => document.fonts.ready);
    const layout = await page
      .locator(".entry-tile")
      .evaluateAll(async (tiles) =>
        Promise.all(
          tiles.map(async (tile) => {
            const img = tile.querySelector("img");
            await img.decode();
            const box = tile.getBoundingClientRect();
            return {
              image: img.currentSrc,
              x: box.x,
              y: box.y,
              bottom: box.bottom,
              right: box.right,
              fit: getComputedStyle(img).objectFit,
            };
          }),
        ),
      );
    for (const [i, role] of ["partner", "buyer"].entries()) {
      assert(
        layout[i].image.endsWith(
          role + (mobile ? "-mobile.webp" : "-desktop.webp"),
        ),
      );
      assert.equal(layout[i].fit, "contain");
    }
    assert(
      mobile ? layout[0].bottom <= layout[1].y : layout[0].right <= layout[1].x,
    );
    if (mobile) {
      await page.getByRole("button", { name: "메뉴 열기" }).click();
      await page.locator(".nav-drawer[open]").waitFor();
      await page.keyboard.press("Escape");
    }
    if (w === 1440 || w === 390)
      await page.screenshot({ path: "test-results/entry-" + w + ".png" });
    for (const tile of ["partner", "buyer"]) {
      await page.locator(".tile-" + tile).hover();
      await page.waitForFunction(
        ({ tile, mobile, boundary }) => {
          const photo = document.querySelector(".tile-" + tile + " img");
          const divider = document
            .querySelector(".entry-divider")
            .getBoundingClientRect();
          const displacement = new DOMMatrix(getComputedStyle(photo).transform);
          const distance = mobile ? displacement.m42 : displacement.m41;
          const movement = (mobile ? divider.top : divider.left) - boundary;
          return tile === "partner"
            ? distance < -3 && movement > 15
            : distance > 3 && movement < -15;
        },
        { tile, mobile, boundary: mobile ? layout[0].bottom : layout[0].right },
      );
    }
    await page.getByRole("link", { name: "가맹점 바로가기" }).click();
    const slides = page.locator(".partner-slide");
    await slides.first().waitFor();
    assert.equal(await slides.count(), 5);
    assert(
      (await slides.first().innerText()).includes(
        "본사가 상품을 고르고 직접 생방송",
      ),
    );
    if (w === 1440 || w === 390)
      await page.screenshot({ path: "test-results/franchise-" + w + ".png" });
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
      if (mobile) await page.getByRole("button", { name: "메뉴 열기" }).click();
      await page
        .locator(
          (mobile ? ".nav-drawer" : ".partner-head nav") +
            ' a[href="#franchise/' +
            id +
            '"]',
        )
        .click();
      await page.waitForFunction(
        (id) =>
          Math.abs(
            document.querySelector("#partner-" + id).getBoundingClientRect()
              .top -
              document.querySelector(".partner-scroll").getBoundingClientRect()
                .top,
          ) < 3,
        id,
      );
    }
    await page.getByRole("link", { name: "본사에 가맹 상담하기" }).click();
    await page.getByRole("button", { name: "본사에 상담 신청" }).waitFor();
    if (w === 1440) {
      // 비회원도 가맹 상담을 접수할 수 있다.
      await page.locator('.partner-inquiry input[name="name"]').fill("시연 예비점주");
      await page.locator('.partner-inquiry input[name="phone"]').fill("010-2222-3333");
      await page.getByLabel("희망 지역").fill("파주 운정");
      await page.getByLabel("매장 상황과 궁금한 점").fill("저녁 픽업 운영 문의");
      await page.locator('input[name="agree"]').check();
      await page.getByRole("button", { name: "본사에 상담 신청" }).click();
      await page.getByText("가맹 상담이 접수됐어요.").waitFor();
      await page.keyboard.press("Escape");
    }
    await page.goto(f.base + "/");
    await page.getByRole("link", { name: "구매자 바로가기" }).click();
    await page.locator(".buyer-shortcuts").waitFor();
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
  const franchiseLink = touch.getByRole("link", { name: "가맹점 바로가기" });
  await franchiseLink.tap();
  await touch.locator(".tile-partner.is-chosen").waitFor();
  await touch.locator(".slide-live").waitFor();
  await touch.close();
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
      const live = document
        .querySelector(".live-shortcut")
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
      };
    });
    assert(
      positions.stacked && positions.header > 0 && positions.clear,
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
        (font) => font.family === "Pretendard" && font.status === "loaded",
      ),
    ),
  );
  for (const [route, title] of [
    ["shop", "오늘의 공구"],
    ["stores", "픽업점 찾기"],
    ["regular", "상시 상품"],
    ["story", "콘브리오 소개"],
  ]) {
    await page.getByRole("button", { name: "메뉴 열기" }).click();
    await page.locator('.nav-drawer a[href="#' + route + '"]').click();
    await page
      .getByRole("heading", { name: title, exact: true, level: 1 })
      .waitFor();
  }
  await page.goto(f.base + "/#shop");
  await page.getByRole("link", { name: "지난 공구", exact: true }).click();
  await page.getByRole("heading", { name: "제주 감귤 가족 상자" }).waitFor();
  assert.equal(
    await page.locator(".archive-group [data-shop=quick]").count(),
    0,
  );
  await page.getByRole("link", { name: "날짜별 공구", exact: true }).click();
  await page.getByLabel("공구 판매일 직접 선택").fill("2020-01-02");
  await page
    .getByRole("heading", { name: "이 날짜에 등록된 공구가 없습니다." })
    .waitFor();
  await page.locator(".live-shortcut").click();
  await page.locator("video").waitFor();
  await page.goto(f.base + "/#login");
  await page.locator("[data-role=customer]").click();
  await page.locator("form[data-shop-form=invite] input").fill("UNJEONG");
  await page.locator("form[data-shop-form=invite] button").click();
  await page.waitForFunction(
    () => !document.querySelector("form[data-shop-form=invite]"),
  );
  await page.goto(f.base + "/#partner-inquiry");
  await page.getByLabel("희망 지역").fill("파주");
  await page
    .getByLabel("매장 상황과 궁금한 점")
    .fill("주말 픽업 가능 시간을 알고 싶습니다.");
  await page.locator('.partner-inquiry input[name="phone"]').fill("01044445555");
  await page.locator('input[name="agree"]').check();
  await page.getByRole("button", { name: "본사에 상담 신청" }).click();
  await page.getByText("가맹 상담이 접수됐어요.").waitFor();
  await page.goto(f.base + "/#inbox");
  await page.getByText("가맹 상담 접수", { exact: true }).waitFor();
  await page.locator('.head-acts a[href="#inbox"] .qty-badge').waitFor({ state: "detached" });
  await page.goto(f.base + "/#product/1");
  await page.locator("form[data-shop-form=add] button.btn.primary").click();
  await page.goto(f.base + "/#cart");
  await page.locator("[data-shop-form=quote] button").click();
  await page.locator("[data-shop=checkout]").click();
  await page.locator("[data-shop=qr]").click();
  await page.locator("dialog img").evaluate((img) => img.decode());
  await page.locator("[data-close-dialog]").click();
  await page.goto(f.base + "/#live/citrus");
  await page.locator("video").waitFor();
  await page.locator("video").evaluate((v) => v.play());
  await page.waitForFunction(
    () => document.querySelector("video")?.currentTime > 0,
  );
  // 라이브 채팅을 보내면 목록에 내 채팅으로 표시된다.
  await page.locator(".chat-line").first().waitFor();
  await page.getByLabel("채팅 입력").fill("브라우저 테스트 채팅");
  await page.getByLabel("채팅 입력").press("Enter");
  await page.locator(".chat-line.mine", { hasText: "브라우저 테스트 채팅" }).waitFor();
  // 찜하기는 찜한 상품 페이지에 모인다.
  await page.locator('.product [data-shop="wish"]').first().click();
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
    for (const w of [360, 430, 1440]) {
      await p.setViewportSize({ width: w, height: 900 });
      for (const route of [
        "members",
        "products",
        "orders",
        "procurements",
        "settlements",
        "messages",
        "settings",
        ...(role === "admin" ? ["broadcasts"] : []),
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
    await ctx.close();
  }
  assert.deepEqual(errors, []);
  console.log("구매·시연 영상·QR 및 역할별 반응형 화면 검증 통과");
} finally {
  if (browser) await browser.close();
  await f.close();
}
