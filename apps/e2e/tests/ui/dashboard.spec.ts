import { expect, test } from '@playwright/test';
import { ALICE, collectConsoleErrors } from '../helpers';

test('seller signs in, moves through the dashboard and signs out', async ({ page }) => {
  const errors = collectConsoleErrors(page);

  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/login/);

  await page.getByLabel('Email').fill(ALICE.email);
  await page.getByLabel('Password').fill('wrong-password');
  await page.getByRole('button', { name: /sign in|log in/i }).click();
  await expect(page.getByText(/invalid credentials/i)).toBeVisible();

  await page.getByLabel('Password').fill(ALICE.password);
  await page.getByRole('button', { name: /sign in|log in/i }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Recent orders' })).toBeVisible();

  for (const [link, heading] of [
    ['Orders', 'Orders'],
    ['Products', 'Products'],
    ['Reviews', 'Customer Reviews'],
    ['Shop Settings', 'Shop Settings'],
  ]) {
    await page.getByRole('link', { name: link, exact: true }).first().click();
    await expect(page.getByRole('heading', { name: heading, level: 1 })).toBeVisible();
  }

  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page).toHaveURL(/\/login/);
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/login/);

  // 401 của lần đăng nhập sai là chủ đích
  expect(errors.filter((e) => !/401|Unauthorized/.test(e))).toEqual([]);
});

test('an expired session on any dashboard request signs the seller out', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill(ALICE.email);
  await page.getByLabel('Password').fill(ALICE.password);
  await page.getByRole('button', { name: /sign in|log in/i }).click();
  await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible();

  // Token hỏng giữa phiên; shop vẫn còn trong cache nên chỉ request của trang tiếp theo nhận 401
  await page.evaluate(() => {
    const stored = JSON.parse(localStorage.getItem('auth-storage')!);
    stored.state.token = `${stored.state.token}x`;
    localStorage.setItem('auth-storage', JSON.stringify(stored));
  });
  await page.getByRole('link', { name: 'Orders', exact: true }).first().click();

  await expect(page).toHaveURL(/\/login/);
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('auth-storage')!));
  expect(stored.state.token).toBeNull();
});
