import { expect, test } from '@playwright/test';
import { ALICE, collectConsoleErrors, findInStock, getVariantStock } from '../helpers';

test('shop home is server-rendered with products and real 404s', async ({ page, request }) => {
  const errors = collectConsoleErrors(page);
  const res = await page.goto(`/shop/${ALICE.shop}`);
  expect(res?.status()).toBe(200);
  const shop = await findInStock(request, ALICE.shop, 0);
  await expect(page.getByRole('heading', { name: shop.shop.name, level: 1 })).toBeVisible();
  await expect(page.locator(`a[href^="/shop/${ALICE.shop}/products/"]`).first()).toBeVisible();

  // Thẻ OG cho link chia sẻ nằm sẵn trong HTML
  const html = await (await request.get(`/shop/${ALICE.shop}`)).text();
  expect(html).toContain('property="og:title"');

  const missing = await page.goto('/shop/no-such-shop-e2e');
  expect(missing?.status()).toBe(404);
  expect(errors.filter((e) => !e.includes('404'))).toEqual([]);
});

test('buyer adds to cart, checks out and opens the order', async ({ page, request }) => {
  const errors = collectConsoleErrors(page);
  const { product, variant } = await findInStock(request, ALICE.shop, 2);

  await page.goto(`/shop/${ALICE.shop}/products/${product.id}`);
  await expect(page.getByRole('heading', { name: product.name, level: 1 })).toBeVisible();

  // Chọn đúng biến thể theo nhãn "Size: M / Color: Red" → bấm từng lựa chọn theo thứ tự
  if (variant.label !== 'Default') {
    for (const option of variant.label.split(' / ').map((part) => part.split(': ').at(-1)!)) {
      await page.getByRole('button', { name: option, exact: true }).click();
    }
  }
  await page.getByRole('button', { name: 'Add to Cart' }).click();
  await expect(page.getByRole('link', { name: /View cart \(1 items?\)/ })).toBeVisible();

  await page.getByRole('link', { name: /View cart/ }).click();
  await expect(page).toHaveURL(new RegExp(`/shop/${ALICE.shop}/checkout`));
  await page.getByLabel('Full Name').fill('E2E Buyer');
  await page.getByLabel('Email').fill(`ui-${Date.now()}@example.com`);
  await page.getByLabel('Phone Number').fill('0987654321');
  await page.getByLabel('Home Address').fill('1 Test Street');
  await page.getByLabel('City').fill('Ho Chi Minh City');
  await page.getByRole('button', { name: /Place Order/ }).click();

  await expect(page.getByRole('heading', { name: 'Order Received!' })).toBeVisible();
  const orderNumber = await page.locator('span.font-mono').innerText();
  expect(orderNumber).toMatch(/^ORD-/);
  expect(await getVariantStock(request, product.id, variant.id)).toBe(variant.stock - 1);

  // Giỏ đã trống, link theo dõi đơn mở được đơn mà không cần đăng nhập
  await expect(page.getByRole('link', { name: 'View cart', exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Track your order' }).click();
  await expect(page.getByText(orderNumber).first()).toBeVisible();
  await expect(page.getByRole('button', { name: /Cancel order/i })).toBeVisible();
  expect(errors).toEqual([]);
});
