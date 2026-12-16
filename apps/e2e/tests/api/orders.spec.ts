import { expect, test } from '@playwright/test';
import {
  ALICE,
  BEN,
  api,
  bearer,
  findInStock,
  getShop,
  getProducts,
  getVariantStock,
  placeOrder,
  sellerLogin,
} from '../helpers';

test.describe('placing an order', () => {
  test('rejects invalid items before touching stock', async ({ request }) => {
    const { shop, product, variant } = await findInStock(request, ALICE.shop);
    const line = { productId: product.id, variantId: variant.id };

    for (const quantity of [0, -1, 1.5, 1000]) {
      const res = await placeOrder(request, shop.id, [{ ...line, quantity }]);
      expect(res.status(), `quantity ${quantity}`).toBe(400);
    }

    // Biến thể của shop khác
    const ben = await findInStock(request, BEN.shop);
    const crossShop = await placeOrder(request, shop.id, [
      { productId: ben.product.id, variantId: ben.variant.id, quantity: 1 },
    ]);
    expect(crossShop.status()).toBe(400);

    // Nhiều hơn tồn kho → báo số còn lại
    const tooMany = await placeOrder(request, shop.id, [{ ...line, quantity: variant.stock + 1 }]);
    expect(tooMany.status()).toBe(400);
    expect((await tooMany.json()).message).toContain(`Only ${variant.stock} left`);

    // Trường lạ bị từ chối (whitelist)
    const extra = await request.post(api('/orders'), {
      data: { shopId: shop.id, items: [{ ...line, quantity: 1 }], totalAmount: 1 },
    });
    expect(extra.status()).toBe(400);

    expect(await getVariantStock(request, product.id, variant.id)).toBe(variant.stock);
  });

  test('takes stock, prices from the API and gives the buyer an order link', async ({
    request,
  }) => {
    const { shop, product, variant } = await findInStock(request, ALICE.shop);
    const res = await placeOrder(request, shop.id, [
      { productId: product.id, variantId: variant.id, quantity: 2 },
    ]);
    expect(res.status()).toBe(201);
    const order = await res.json();

    expect(order.orderNumber).toMatch(/^ORD-\d{6}-[2-9A-HJKMNP-Z]{6}$/);
    expect(Number(order.totalAmount)).toBe(Number(variant.price) * 2);
    expect(order.accessToken).toBeTruthy();
    expect(await getVariantStock(request, product.id, variant.id)).toBe(variant.stock - 2);

    // Link của đơn xem được đúng đơn đó, không lộ email/sđt người mua
    const view = await request.get(api(`/buyer/orders/${order.orderNumber}`), {
      headers: bearer(order.accessToken),
    });
    expect(view.status()).toBe(200);
    const publicOrder = await view.json();
    expect(publicOrder.orderNumber).toBe(order.orderNumber);
    expect(publicOrder).not.toHaveProperty('buyerEmail');
    expect(publicOrder).not.toHaveProperty('buyerPhone');
    expect(publicOrder).not.toHaveProperty('id');

    // ...nhưng không mở được danh sách đơn hay dashboard của người bán
    const list = await request.get(api(`/buyer/orders?shop=${shop.slug}`), {
      headers: bearer(order.accessToken),
    });
    expect(list.status()).toBe(401);
    const myShop = await request.get(api('/shops/my-shop'), { headers: bearer(order.accessToken) });
    expect(myShop.status()).toBe(401);
  });

  test('an order link only opens its own order', async ({ request }) => {
    const { shop, product, variant } = await findInStock(request, ALICE.shop);
    const line = [{ productId: product.id, variantId: variant.id, quantity: 1 }];
    const first = await (await placeOrder(request, shop.id, line)).json();
    const second = await (await placeOrder(request, shop.id, line)).json();

    const res = await request.get(api(`/buyer/orders/${second.orderNumber}`), {
      headers: bearer(first.accessToken),
    });
    expect(res.status()).toBe(404);
    const noToken = await request.get(api(`/buyer/orders/${first.orderNumber}`));
    expect(noToken.status()).toBe(401);
  });

  test('buyer cancels a pending order and the stock comes back', async ({ request }) => {
    const { shop, product, variant } = await findInStock(request, ALICE.shop);
    const order = await (
      await placeOrder(request, shop.id, [
        { productId: product.id, variantId: variant.id, quantity: 1 },
      ])
    ).json();
    const headers = bearer(order.accessToken);
    const url = api(`/buyer/orders/${order.orderNumber}/cancel`);

    // Lý do của người bán không dùng được ở phía người mua
    const sellerReason = await request.post(url, { headers, data: { reason: 'OUT_OF_STOCK' } });
    expect(sellerReason.status()).toBe(400);

    const res = await request.post(url, { headers, data: { reason: 'CHANGED_MIND' } });
    expect(res.status()).toBe(200);
    const cancelled = await res.json();
    expect(cancelled.status).toBe('CANCELLED');
    expect(cancelled.cancelledBy).toBe('BUYER');
    expect(await getVariantStock(request, product.id, variant.id)).toBe(variant.stock);

    const again = await request.post(url, { headers, data: { reason: 'CHANGED_MIND' } });
    expect(again.status()).toBe(400);
  });
});

test.describe('seller order management', () => {
  test('status moves step by step and cancelling needs a reason', async ({ request }) => {
    const token = await sellerLogin(request, ALICE);
    const { shop, product, variant } = await findInStock(request, ALICE.shop);
    const placed = await placeOrder(request, shop.id, [
      { productId: product.id, variantId: variant.id, quantity: 1 },
    ]);
    const { orderNumber } = await placed.json();

    const list = await request.get(api(`/orders/shop/${shop.id}?q=${orderNumber}`), {
      headers: bearer(token),
    });
    expect(list.status()).toBe(200);
    const page = await list.json();
    expect(page.items).toHaveLength(1);
    expect(page.counts.ALL).toBeGreaterThan(0);
    const orderId: string = page.items[0].id;

    const setStatus = (data: object) =>
      request.patch(api(`/orders/${orderId}/status`), { headers: bearer(token), data });

    expect((await setStatus({ status: 'DELIVERED' })).status()).toBe(400); // bỏ qua bước
    expect((await setStatus({ status: 'CONFIRMED', cancelReason: 'OTHER' })).status()).toBe(400);
    expect((await setStatus({ status: 'CONFIRMED' })).status()).toBe(200);

    // Shop đã xác nhận → người mua không tự huỷ được nữa
    expect((await setStatus({ status: 'CANCELLED' })).status()).toBe(400);
    const cancel = await setStatus({ status: 'CANCELLED', cancelReason: 'OUT_OF_STOCK' });
    expect(cancel.status()).toBe(200);
    expect((await cancel.json()).cancelledBy).toBe('SELLER');
    expect(await getVariantStock(request, product.id, variant.id)).toBe(variant.stock);
  });

  test("a seller cannot see or change another shop's orders", async ({ request }) => {
    const benToken = await sellerLogin(request, BEN);
    const alice = await getShop(request, ALICE.shop);

    const list = await request.get(api(`/orders/shop/${alice.id}`), { headers: bearer(benToken) });
    expect(list.status()).toBe(403);

    const aliceToken = await sellerLogin(request, ALICE);
    const aliceOrders = await (
      await request.get(api(`/orders/shop/${alice.id}`), { headers: bearer(aliceToken) })
    ).json();
    const orderId: string = aliceOrders.items[0].id;

    expect(
      (await request.get(api(`/orders/${orderId}`), { headers: bearer(benToken) })).status(),
    ).toBe(404);
    expect(
      (
        await request.patch(api(`/orders/${orderId}/status`), {
          headers: bearer(benToken),
          data: { status: 'CONFIRMED' },
        })
      ).status(),
    ).toBe(403);

    // Sản phẩm của shop khác cũng không sửa được
    const [aliceProduct] = await getProducts(request, alice.id);
    const edit = await request.patch(api(`/products/${aliceProduct.id}`), {
      headers: bearer(benToken),
      multipart: { name: 'Hijacked' },
    });
    expect(edit.status()).toBe(403);
  });
});
