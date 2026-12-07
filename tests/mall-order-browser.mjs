import assert from "node:assert/strict";

// 구매자·점주·본사의 브라우저 쿠키를 분리해 실제 폼으로 한 주문을 끝까지 처리한다.
export async function verifyMallOrder(base, browser, buyer, owner) {
  const admin = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const form = (page, action) => page.locator(`form[data-form="${action}"]`);
  const details = (page, action, id) => page.locator(`[data-do="${action}"][data-id="${id}"]`).first();
  const state = async page => (await page.request.get(base + "/api/state")).json();
  async function submit(page, action) {
    const submitted = await form(page, action).elementHandle();
    const [response] = await Promise.all([
      page.waitForResponse(r => r.url() === base + "/api/action" && r.request().postDataJSON().action === action),
      form(page, action).locator('button[type="submit"]').click(),
    ]);
    assert.equal(response.status(), 200, action + " " + await response.text());
    await page.waitForFunction(el => !el.isConnected, submitted);
    await submitted.dispose();
  }
  try {
    await admin.goto(base + "/#login");
    await admin.locator("[data-role=admin]").click();
    await admin.locator(".op-kpis").first().waitFor();
    await buyer.goto(base + "/?mall=unjeong&coupon=SANNAE1000#product/1");
    await buyer.locator("form[data-shop-form=add] button.btn.primary").click();
    await buyer.getByRole("link", { name: "장바구니 보기" }).click();
    await buyer.getByRole("button", {name:"결제 금액 확인"}).click();
    assert.equal(await buyer.locator("input[name=coupon]").count(), 0);
    const [payment] = await Promise.all([
      buyer.waitForResponse(r => r.url() === base + "/api/action" && r.request().postDataJSON().action === "checkout"),
      buyer.locator("[data-shop=checkout]").click(),
    ]);
    assert.equal(payment.status(), 200);
    const [order] = (await payment.json()).orders;
    await buyer.getByRole("button", {name:"전체 취소 요청"}).waitFor();

    await admin.goto(base + "/#ops/procurements");
    await form(admin, "procureConfirm").locator("select").selectOption("unjeong");
    await form(admin, "procureConfirm").getByRole("button").click();
    await submit(admin, "procure");
    const po = (await state(owner)).ops.procurements.find(p => p.productId === "1" && p.date === order.date);
    await owner.goto(base + "/#ops/procurements");
    await details(owner, "receive", po.id).click();
    await form(owner, "receive").locator("[name=received]").fill(String(po.ordered));
    await submit(owner, "receive");
    await buyer.reload();
    await buyer.getByRole("button", {name:"수령 QR"}).waitFor();
    assert.equal(await buyer.getByRole("button", {name:"전체 취소 요청"}).count(), 0);

    await owner.goto(base + "/#ops/orders");
    await owner.getByLabel("주문 검색").fill(order.id);
    assert.equal(await owner.locator("#op-orders tbody tr").count(), 1);
    const csv = await owner.request.get(base + await owner.locator("#op-orders-csv").getAttribute("href"));
    const csvRows = (await csv.text()).trim().split("\r\n");
    assert.equal(csvRows.length, 2);
    assert.ok(csvRows[1].includes(order.id));
    await details(owner, "order", order.id).click();
    await owner.getByRole("button", {name:"묶음 준비 완료"}).click();
    await submit(owner, "prepare");
    await form(owner, "pickup").locator("[name=code]").fill(order.code);
    await submit(owner, "pickup");
    const settlement = (await state(admin)).ops.settlements.find(s => s.groupId === order.groupId);
    await admin.goto(base + "/#ops/settlements");
    for (const status of ["approved", "paid"]) {
      await details(admin, "settleDetail", settlement.id).click();
      await form(admin, "settle").locator("[name=status]").selectOption(status);
      await submit(admin, "settle");
    }
    await buyer.reload();
    await buyer.getByRole("button", {name:"환불 요청", exact:true}).first().click();
    await buyer.locator("form[data-shop-form=refund]").getByRole("button").click();
    await buyer.getByText("환불 요청을 접수했습니다.", {exact:true}).waitFor();
    const refund = (await state(admin)).ops.refunds.find(r => r.orderId === order.id);
    await admin.goto(base + "/#ops/orders");
    await details(admin, "refund", refund.id).click();
    await submit(admin, "refund");
    assert.equal((await state(buyer)).orders.find(o => o.id === order.id).status, "refunded");
  } finally {
    await admin.close();
  }
}
