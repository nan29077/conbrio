import assert from "node:assert/strict";
import { fixture } from "./fixture.mjs";

export async function verifyReviewFlows(browser) {
  const server = await fixture();
  const contexts = [];
  const errors = [];
  async function login(role) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    contexts.push(context);
    const page = await context.newPage();
    page.on("pageerror", (err) => errors.push(err.message));
    await page.goto(server.base + "/?store=unjeong#login");
    await page.locator(`[data-role="${role}"]`).click();
    await page.getByRole("heading", {
      name: { customer: "마이페이지", owner: "점포 대시보드", admin: "본사 대시보드" }[role],
      exact: true,
    }).waitFor();
    return page;
  }
  try {
    const buyer = server.client(), admin = server.client(), owner = server.client();
    for (const [client, role] of [[buyer, "customer"], [admin, "admin"], [owner, "owner"]])
      await client.act("login", { role });
    async function buy(storeId, productId, dateIndex, key) {
      const product = (await buyer.state(storeId)).products.find((p) => p.id === productId);
      const items = [{ productId, date: product.dates[dateIndex], quantity: 1, price: product.price }];
      return (await buyer.act("checkout", { storeId, key, items })).orders[0];
    }
    const next = await buy("unjeong", "3", 0, "next-pickup");
    const other = await buy("garam", "2", 1, "other-store");
    const page = await login("customer");
    const pickup = page.getByRole("heading", { name: "다음 픽업" }).locator("..");
    assert((await pickup.innerText()).includes(next.code));
    assert(!(await pickup.innerText()).includes(other.code));
    await page.goto(server.base + "/?store=unjeong#orders");
    await page.locator('[data-shop="extra"][data-store="garam"]').click();
    await page.getByRole("heading", { name: "이번 픽업에 더 담기" }).waitFor();
    assert.match(page.url(), new RegExp(`store=garam#extra/${other.date}/garam$`));
    await page.reload();
    await page.locator(".gb-card").first().getByRole("heading").click();
    await page.locator('form[data-shop-form="add"] [name="date"]').waitFor();
    assert.equal(await page.locator('form[data-shop-form="add"] [name="date"]').inputValue(), other.date);

    const cartUrl = server.base + "/?store=unjeong#cart";
    for (const id of ["1", "2"]) {
      await page.goto(server.base + "/?store=unjeong#product/" + id);
      await page.locator('form[data-shop-form="add"] .btn.primary').click();
      await page.getByRole("link", { name: "장바구니 보기" }).click();
      await page.locator(".item-row h3").filter({ hasText: id === "1" ? "딸기" : "감귤" }).waitFor();
    }
    await page.getByRole("button", { name: "결제 금액 확인" }).click();
    await page.locator('[data-shop="checkout"]').waitFor();
    const second = await page.context().newPage();
    await second.goto(cartUrl);
    await second.locator(".item-row").filter({ hasText: "딸기" }).getByRole("button", { name: "삭제" }).click();
    await page.locator(".item-row").filter({ hasText: "딸기" }).waitFor({ state: "detached" });
    await page.locator('[data-shop="checkout"]').waitFor({ state: "detached" });
    await page.getByRole("button", { name: /감귤.*수량 늘리기/ }).click();
    assert.equal(await page.locator(".item-row .stepper span").textContent(), "2");
    await second.close();

    const { demand } = await admin.act("procurePreview", { storeId: "unjeong" });
    assert(demand.every((r) => r.storeId === "unjeong"));
    await admin.act("procure", { storeId: "unjeong", close: true });
    const all = (await owner.state()).ops.procurements;
    for (const po of all) await owner.act("receive", { id: po.id, received: 0, damaged: po.ordered });
    const damaged = all.reduce((total, po) => total + po.ordered, 0);
    await buyer.state("unjeong");
    await buyer.act("refundRequest", { orderId: next.id, productId: "3", quantity: 1 });
    for (const role of ["owner", "admin"]) {
      const ops = await login(role);
      await ops.locator(".op-hamb").click();
      const side = ops.locator(".op-side");
      assert.equal(await side.getAttribute("aria-modal"), "true");
      await side.getByRole("button", { name: "로그아웃" }).focus();
      await ops.keyboard.press("Tab");
      assert(await side.getByRole("link", { name: "콘브리오 홈" }).evaluate((el) => el === document.activeElement));
      await ops.keyboard.press("Shift+Tab");
      assert(await side.getByRole("button", { name: "로그아웃" }).evaluate((el) => el === document.activeElement));
      await ops.keyboard.press("Escape");
      assert(await ops.locator(".op-hamb").evaluate((el) => el === document.activeElement));
      if (role === "owner") {
        assert.match(await ops.locator(".op-kpi").filter({ hasText: "미검수 수량" }).innerText(), /0개/);
        assert.match(await ops.locator(".op-kpi").filter({ hasText: "파손 · 누락 수량" }).innerText(), new RegExp(`${damaged}개`));
      }
      await ops.getByRole("link", { name: "환불 요청 1건 보기" }).click();
      await ops.getByRole("heading", { name: "환불 대기" }).waitFor();
      assert.equal(await ops.locator(".op-table tbody tr").count(), 1);
      await ops.locator(`.op-table tbody [title="${next.id}"]`).getByText(next.id.slice(6, 14).toUpperCase(), { exact: true }).waitFor();
      if (role === "owner") {
        await ops.goto(server.base + "/#ops/products");
        const row = ops.locator('[data-do="allocation"][data-id^="6|unjeong|"]').first();
        await row.click();
        const form = ops.locator('form[data-form="allocation"]');
        const pickupDate = form.getByLabel("픽업일");
        const previous = await pickupDate.inputValue();
        const moved = new Date(Date.parse(previous) + 5 * 86400000).toISOString().slice(0, 10);
        await pickupDate.fill(moved);
        assert.match(await form.locator("[data-allocation-summary]").innerText(), /배정을 새 날짜로 옮깁니다/);
        await form.getByRole("button", { name: "점포 배정 저장" }).click();
        await ops.locator(`[data-do="allocation"][data-id="6|unjeong|${moved}"]`).waitFor();
        assert.equal(await ops.locator(`[data-do="allocation"][data-id="6|unjeong|${previous}"]`).count(), 0);
      } else {
        await ops.goto(server.base + "/#ops/procurements");
        const form = ops.locator('form[data-form="procureConfirm"]');
        await form.locator("select").selectOption("garam");
        await form.getByRole("button").click();
        const preview = ops.getByRole("dialog");
        await preview.getByText("신규 발주 수량").waitFor();
        assert.match(await preview.innerText(), /운정 가람점/);
        assert.doesNotMatch(await preview.innerText(), /운정 산내점/);
      }
    }
    assert.deepEqual(errors, []);
    console.log("교차 점포 픽업·다중 탭 장바구니·모바일 운영 메뉴·환불 및 발주 화면 검증 통과");
  } finally {
    await Promise.all(contexts.map((context) => context.close()));
    await server.close();
  }
}
