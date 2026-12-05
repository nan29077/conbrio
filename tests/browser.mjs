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
        .querySelector(".desk-nav")
        .getBoundingClientRect();
      return { stacked: live.bottom <= contact.top, header: header.height };
    });
    assert(
      positions.stacked && positions.header > 0,
      "상단 메뉴 또는 플로팅 버튼 배치 " + w,
    );
    if (w <= 430) {
      for (const img of await page.locator(".home-sections img").all()) {
        await img.scrollIntoViewIfNeeded();
        assert(
          await img.evaluate(async (image) => {
            await image.decode();
            const box = image.getBoundingClientRect();
            return (
              Math.abs(
                box.height -
                  (box.width * image.naturalHeight) / image.naturalWidth,
              ) <= 1.5
            );
          }),
          "모바일 홈 이미지 원본 비율 " + w,
        );
      }
      await page.evaluate(() => scrollTo(0, 0));
    }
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
    await page.locator('.desk-nav a[href="#' + route + '"]').click();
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
