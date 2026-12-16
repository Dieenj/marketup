import { readFileSync } from 'node:fs';
import { expect, type APIRequestContext, type Page } from '@playwright/test';

const API_URL = (process.env.API_URL ?? 'http://localhost:3001/api').replace(/\/+$/, '');

// Tài khoản demo trong packages/database/prisma/seed.ts
export const ALICE = { email: 'alice@lumiere.store', password: 'password123', shop: 'lumiere' };
export const BEN = { email: 'ben@volttech.shop', password: 'password123', shop: 'volttech' };

export const api = (path: string) => `${API_URL}${path}`;
export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

interface Variant {
  id: string;
  label: string;
  price: string;
  stock: number;
}
interface Product {
  id: string;
  name: string;
  shopId: string;
  variants: Variant[];
}
interface Shop {
  id: string;
  slug: string;
  name: string;
}

export async function getShop(request: APIRequestContext, slug: string): Promise<Shop> {
  const res = await request.get(api(`/shops/${slug}`));
  expect(res.status()).toBe(200);
  return res.json();
}

export async function getProducts(request: APIRequestContext, shopId: string): Promise<Product[]> {
  const res = await request.get(api(`/products/shop/${shopId}`));
  expect(res.status()).toBe(200);
  return res.json();
}

// Một biến thể còn ít nhất `minStock` sản phẩm
export async function findInStock(request: APIRequestContext, slug: string, minStock = 3) {
  const shop = await getShop(request, slug);
  for (const product of await getProducts(request, shop.id)) {
    const variant = product.variants.find((v) => v.stock >= minStock);
    if (variant) return { shop, product, variant };
  }
  throw new Error(`No variant with stock >= ${minStock} in ${slug} — reseed the database`);
}

export async function getVariantStock(
  request: APIRequestContext,
  productId: string,
  variantId: string,
) {
  const res = await request.get(api(`/products/${productId}`));
  expect(res.status()).toBe(200);
  const product: Product = await res.json();
  return product.variants.find((v) => v.id === variantId)!.stock;
}

export async function sellerLogin(
  request: APIRequestContext,
  { email, password }: { email: string; password: string },
) {
  const res = await request.post(api('/auth/login'), { data: { email, password } });
  expect(res.status()).toBe(201);
  return (await res.json()).token as string;
}

const buyer = (email = `buyer-${Date.now()}@example.com`) => ({
  buyerName: 'Test Buyer',
  buyerEmail: email,
  buyerPhone: '0987654321',
  shippingAddress: '1 Test Street',
  shippingCity: 'Ho Chi Minh City',
});

export async function placeOrder(
  request: APIRequestContext,
  shopId: string,
  items: { productId: string; variantId: string; quantity: number }[],
  email?: string,
) {
  return request.post(api('/orders'), { data: { shopId, items, ...buyer(email) } });
}

// API ở máy dev in mã đăng nhập ra log (không có cách gửi email) → test đọc lại từ file log
export function readLoginCode(email: string): string | null {
  const logFile = process.env.API_LOG;
  if (!logFile) return null;
  const pattern = new RegExp(`Login code for ${email.replace(/[.+]/g, '\\$&')}: (\\d{6})`, 'g');
  const matches = [...readFileSync(logFile, 'utf8').matchAll(pattern)];
  return matches.at(-1)?.[1] ?? null;
}

// Lỗi trên console trình duyệt (bỏ qua lỗi mạng của request bị huỷ khi chuyển trang)
export function collectConsoleErrors(page: Page) {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));
  return errors;
}
