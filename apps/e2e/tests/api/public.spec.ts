import { expect, test } from '@playwright/test';
import { ALICE, BEN, api, bearer, getShop, readLoginCode, sellerLogin } from '../helpers';

test('API is up', async ({ request }) => {
  expect((await request.get(api('/'))).status()).toBe(200);
});

test('public shop hides internal fields and unknown shops are 404', async ({ request }) => {
  const shop = await getShop(request, ALICE.shop);
  expect(shop).not.toHaveProperty('ownerId');
  expect(shop).not.toHaveProperty('isActive');
  expect((await request.get(api('/shops/no-such-shop-e2e'))).status()).toBe(404);
});

test('public reviews never include buyer contact details', async ({ request }) => {
  const shop = await getShop(request, ALICE.shop);
  const res = await request.get(api(`/reviews/shop/${shop.id}`));
  expect(res.status()).toBe(200);
  const page = await res.json();
  expect(page.items.length).toBeGreaterThan(0);
  for (const review of page.items) {
    expect(review).not.toHaveProperty('buyerEmail');
    expect(review.buyerName).toContain('*');
  }
});

test.describe('seller sign-in', () => {
  test('wrong password is 401 and the response never has the hash', async ({ request }) => {
    const wrong = await request.post(api('/auth/login'), {
      data: { email: ALICE.email, password: 'not-the-password' },
    });
    expect(wrong.status()).toBe(401);

    const ok = await request.post(api('/auth/login'), {
      data: { email: ALICE.email, password: ALICE.password },
    });
    expect(ok.status()).toBe(201);
    const body = await ok.json();
    expect(body.user).not.toHaveProperty('passwordHash');
    expect((await request.get(api('/auth/me'), { headers: bearer(body.token) })).status()).toBe(
      200,
    );
  });

  test('a garbage token is rejected', async ({ request }) => {
    const res = await request.get(api('/shops/my-shop'), { headers: bearer('nope') });
    expect(res.status()).toBe(401);
  });

  test("another seller's token works on their own shop only", async ({ request }) => {
    const token = await sellerLogin(request, BEN);
    const mine = await request.get(api('/shops/my-shop'), { headers: bearer(token) });
    expect((await mine.json()).slug).toBe(BEN.shop);
  });
});

test.describe('buyer email sign-in', () => {
  test('same answer for any email, wrong codes are counted', async ({ request }) => {
    const email = `otp-${Date.now()}@example.com`;
    const res = await request.post(api('/buyer/auth/request-code'), {
      data: { email, shopSlug: ALICE.shop },
    });
    expect(res.status()).toBe(200);
    expect(await res.json()).toEqual({ resendInSeconds: 60 });

    // Gửi lại ngay → không gửi mã mới, chỉ báo thời gian chờ
    const again = await request.post(api('/buyer/auth/request-code'), { data: { email } });
    expect((await again.json()).resendInSeconds).toBeLessThanOrEqual(60);

    const wrong = await request.post(api('/buyer/auth/verify'), {
      data: { email, code: '000000' },
    });
    expect(wrong.status()).toBe(400);
    expect((await wrong.json()).message).toMatch(/attempts? left/);
  });

  test('the right code gives a buyer session that sellers endpoints reject', async ({
    request,
  }) => {
    test.skip(!process.env.API_LOG, 'needs API_LOG (the API log file) to read the dev login code');
    const email = `otp-ok-${Date.now()}@example.com`;
    await request.post(api('/buyer/auth/request-code'), { data: { email } });
    await expect.poll(() => readLoginCode(email)).not.toBeNull();

    const verify = await request.post(api('/buyer/auth/verify'), {
      data: { email, code: readLoginCode(email) },
    });
    expect(verify.status()).toBe(200);
    const { token } = await verify.json();

    const orders = await request.get(api(`/buyer/orders?shop=${ALICE.shop}`), {
      headers: bearer(token),
    });
    expect(orders.status()).toBe(200);
    expect((await orders.json()).items).toEqual([]);

    expect((await request.get(api('/shops/my-shop'), { headers: bearer(token) })).status()).toBe(
      401,
    );
  });
});

test('seller edits shop details; banners must be MarketUp uploads', async ({ request }) => {
  const token = await sellerLogin(request, ALICE);
  const shop = await getShop(request, ALICE.shop);
  const headers = bearer(token);
  const patch = (data: object) => request.patch(api(`/shops/${shop.id}`), { headers, data });

  const description = `Updated by e2e ${Date.now()}`;
  expect((await patch({ description })).status()).toBe(200);
  expect((await getShop(request, ALICE.shop)) as unknown).toMatchObject({ description });

  expect((await patch({ bannerUrl: 'https://example.com/banner.png' })).status()).toBe(400);
  expect((await patch({ slug: 'renamed' })).status()).toBe(400); // slug không đổi được
});
